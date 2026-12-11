import { createFileRoute } from "@tanstack/react-router";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  type UIMessage,
  type UIMessageChunk,
  type UIMessageStreamWriter,
} from "ai";

import { AI_CONFIG } from "@/lib/ai-config";
import { buildCandidates, type SimpleMessage } from "@/lib/ai-providers.server";
import { classifyProviderError, sentinelFor, type ErrorKind } from "@/lib/error-messages";
import { buildSystemPrompt } from "@/lib/system-prompt";
import { countUsage } from "@/lib/usage.server";

type ChatRequestBody = { messages?: unknown };

function logServerError(context: string, err: unknown) {
  const e = err as { status?: number; message?: string; stack?: string; code?: string };
  // Full technical detail stays on the server for debugging. Never returned to the client.
  console.error(`[chat-api] ${context}`, {
    status: e?.status,
    code: e?.code,
    message: e?.message,
    stack: e?.stack,
  });
}

function textOf(m: UIMessage): string {
  return (m.parts ?? [])
    .filter((p) => p.type === "text")
    .map((p) => (p as { text: string }).text)
    .join(" ")
    .trim();
}

function toSimpleMessages(system: string, messages: UIMessage[]): SimpleMessage[] {
  const out: SimpleMessage[] = [{ role: "system", content: system }];
  // Keep the last few turns: the free fallback services have small token limits.
  for (const m of messages.slice(-8)) {
    if (m.role !== "user" && m.role !== "assistant") continue;
    const content = textOf(m);
    if (content) out.push({ role: m.role, content });
  }
  return out;
}

/* ---------- Answer cache for first questions (suggestion chips etc.) ---------- */

type CacheLike = {
  match: (key: Request) => Promise<Response | undefined>;
  put: (key: Request, res: Response) => Promise<void>;
};

function edgeCache(): CacheLike | undefined {
  const c = (globalThis as { caches?: { default?: CacheLike } }).caches;
  return c?.default;
}

async function cacheKeyFor(messages: UIMessage[], origin: string): Promise<Request | undefined> {
  if (messages.length !== 1 || messages[0].role !== "user") return undefined;
  const parts = messages[0].parts ?? [];
  if (parts.some((p) => p.type !== "text")) return undefined; // attachments: never cache
  const q = textOf(messages[0]).toLowerCase().replace(/\s+/g, " ").replace(/[?!.。]+$/g, "").trim();
  if (!q || q.length > 500) return undefined;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(q));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return new Request(`${origin}/__answer-cache/${AI_CONFIG.knowledgeVersion}/${hex}`);
}

async function readCache(key: Request | undefined): Promise<string | undefined> {
  const cache = edgeCache();
  if (!key || !cache) return undefined;
  try {
    const hit = await cache.match(key);
    return hit ? await hit.text() : undefined;
  } catch {
    return undefined;
  }
}

async function writeCache(key: Request | undefined, text: string): Promise<string> {
  const cache = edgeCache();
  if (!key) return "cache:skip-no-key";
  if (!cache) return "cache:skip-no-caches";
  if (text.length < 40) return "cache:skip-short";
  try {
    await cache.put(
      key,
      new Response(text, {
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": `public, max-age=${AI_CONFIG.cacheTtlSeconds}`,
        },
      }),
    );
    const back = await cache.match(key);
    return back ? "cache:put-ok readback=hit" : "cache:put-ok readback=miss";
  } catch (err) {
    logServerError("cache-put", err);
    return `cache:put-error ${String((err as Error)?.message ?? err).slice(0, 150)}`;
  }
}

function errText(err: unknown): string {
  const e = err as { status?: number; statusCode?: number; message?: string };
  return `${e?.status ?? e?.statusCode ?? ""} ${String(e?.message ?? err)}`.trim().slice(0, 300);
}

function writeWholeText(writer: UIMessageStreamWriter, text: string, provider: string) {
  const id = crypto.randomUUID();
  writer.write({ type: "start", messageMetadata: { provider } });
  writer.write({ type: "start-step" });
  writer.write({ type: "text-start", id });
  writer.write({ type: "text-delta", id, delta: text });
  writer.write({ type: "text-end", id });
  writer.write({ type: "finish-step" });
  writer.write({ type: "finish" });
}

/* ---------------------------------- Route ---------------------------------- */

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: ChatRequestBody;
        try {
          body = (await request.json()) as ChatRequestBody;
        } catch (err) {
          logServerError("invalid-json", err);
          return new Response(sentinelFor("generic"), { status: 400 });
        }

        const messages = body.messages as UIMessage[] | undefined;
        if (!Array.isArray(messages) || messages.length === 0) {
          return new Response(sentinelFor("generic"), { status: 400 });
        }

        // Diagnostics: with x-taxgpt-debug: 1, x-taxgpt-only: <prefix> tests one service (e.g. "workers-ai").
        const only = request.headers.get("x-taxgpt-debug") === "1" ? request.headers.get("x-taxgpt-only") : null;
        const candidates = buildCandidates().filter((c) => !only || c.label.startsWith(only));
        if (candidates.length === 0) {
          logServerError("no-provider", new Error("No AI provider configured (GEMINI_API_KEY / GROQ_API_KEY / AI binding)"));
          return new Response(sentinelFor("generic"), { status: 500 });
        }

        const lastUser = [...messages].reverse().find((m) => m.role === "user");
        const system = buildSystemPrompt(lastUser ? textOf(lastUser) : "");
        const cacheKey = only ? undefined : await cacheKeyFor(messages, new URL(request.url).origin);
        // Diagnostics only when the caller asks for them (never shown in the app).
        const debug = request.headers.get("x-taxgpt-debug") === "1";
        const dbg: string[] = [];

        const stream = createUIMessageStream({
          originalMessages: messages,
          onError: (err) => {
            logServerError("stream-error", err);
            return sentinelFor(classifyProviderError(err));
          },
          execute: async ({ writer }) => {
            const flush = () => {
              if (debug) writer.write({ type: "message-metadata", messageMetadata: { debug: dbg } });
            };
            // Daily totals for the private /usage page (skipped for debug requests).
            const count = (...m: string[]) => (debug ? Promise.resolve() : countUsage(...m));
            const cached = await readCache(cacheKey);
            dbg.push(cached ? "cache:hit" : `cache:miss key=${cacheKey ? "yes" : "no"} caches=${edgeCache() ? "yes" : "no"}`);
            if (cached) {
              writeWholeText(writer, cached, "cache");
              await count("question", "answered:cache");
              flush();
              return;
            }

            let lastKind: ErrorKind = "generic";
            let modelMessages: Awaited<ReturnType<typeof convertToModelMessages>> | undefined;

            for (const c of candidates) {
              if (request.signal.aborted) return;

              if (c.kind === "text") {
                try {
                  const text = await c.run(toSimpleMessages(system, messages), request.signal);
                  writeWholeText(writer, text, c.label);
                  dbg.push(await writeCache(cacheKey, text));
                  await count("question", `answered:${c.label}`);
                  console.log(`[chat-api] answered by ${c.label}`);
                  flush();
                  return;
                } catch (err) {
                  dbg.push(`${c.label} failed: ${errText(err)}`);
                  lastKind = classifyProviderError(err);
                  logServerError(`provider-failed ${c.label}`, err);
                  continue;
                }
              }

              // AI SDK (Gemini): stream, but only commit once real text arrives,
              // so a quota error moves on to the next service invisibly.
              modelMessages ??= await convertToModelMessages(messages);
              let providerError: unknown;
              const result = streamText({
                model: c.model,
                system,
                messages: modelMessages,
                tools: c.tools,
                providerOptions: c.providerOptions as never,
                maxOutputTokens: AI_CONFIG.maxOutputTokens,
                maxRetries: 0,
                abortSignal: request.signal,
                onError: ({ error }) => {
                  providerError = error;
                },
              });
              const reader = result
                .toUIMessageStream({ onError: () => "__provider_error__" })
                .getReader();

              const buffered: UIMessageChunk[] = [];
              let started = false;
              let failed = false;
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value.type === "error") {
                  failed = true;
                  break;
                }
                buffered.push(value);
                if (value.type === "text-delta" && value.delta.trim()) {
                  started = true;
                  break;
                }
              }

              if (!started) {
                reader.cancel().catch(() => {});
                lastKind = providerError ? classifyProviderError(providerError) : lastKind;
                dbg.push(`${c.label} failed: ${providerError ? errText(providerError) : failed ? "stream error" : "empty answer"}`);
                logServerError(
                  `provider-failed ${c.label}`,
                  providerError ?? new Error(failed ? "stream error" : "empty answer"),
                );
                continue;
              }

              let text = "";
              let midStreamError = false;
              for (const chunk of buffered) {
                if (chunk.type === "text-delta") text += chunk.delta;
                writer.write(chunk);
              }
              writer.write({ type: "message-metadata", messageMetadata: { provider: c.label } });
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value.type === "error") {
                  midStreamError = true;
                  logServerError(`mid-stream ${c.label}`, providerError ?? new Error(value.errorText));
                  writer.write({
                    type: "error",
                    errorText: sentinelFor(providerError ? classifyProviderError(providerError) : "generic"),
                  });
                  break;
                }
                if (value.type === "text-delta") text += value.delta;
                writer.write(value);
              }
              if (!midStreamError) dbg.push(await writeCache(cacheKey, text));
              await count("question", `answered:${c.label}`, ...(midStreamError ? ["cut_off"] : []));
              console.log(`[chat-api] answered by ${c.label}`);
              flush();
              return;
            }

            // Every free service failed.
            await count("question", `all_failed:${lastKind}`);
            flush();
            writer.write({ type: "error", errorText: sentinelFor(lastKind) });
          },
        });

        return createUIMessageStreamResponse({ stream });
      },
    },
  },
});
