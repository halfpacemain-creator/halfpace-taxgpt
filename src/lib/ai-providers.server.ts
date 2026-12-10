/**
 * Free AI providers, tried in order by /api/chat.
 *
 * Gemini runs through the AI SDK (streaming, optional Google Search).
 * Groq and Cloudflare Workers AI are called directly (no extra packages) and
 * return the whole answer at once; they are only used when Gemini is
 * unavailable, so simplicity beats streaming there.
 */
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel, ToolSet } from "ai";

import { AI_CONFIG } from "./ai-config";

export type SimpleMessage = { role: "system" | "user" | "assistant"; content: string };

export type Candidate =
  | {
      kind: "sdk";
      label: string;
      model: LanguageModel;
      tools?: ToolSet;
      providerOptions?: Record<string, Record<string, unknown>>;
    }
  | { kind: "text"; label: string; run: (messages: SimpleMessage[], signal?: AbortSignal) => Promise<string> };

type WorkersAiBinding = {
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
};

function env(name: string): string | undefined {
  const v = typeof process !== "undefined" ? process.env?.[name] : undefined;
  return v && v.trim() ? v.trim() : undefined;
}

function workersAiBinding(): WorkersAiBinding | undefined {
  const g = globalThis as { __env__?: { AI?: WorkersAiBinding } };
  return g.__env__?.AI;
}

class ProviderError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

async function groqChat(key: string, model: string, messages: SimpleMessage[], signal?: AbortSignal) {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: AI_CONFIG.maxOutputTokens,
    }),
    signal,
  });
  if (!res.ok) {
    throw new ProviderError(`groq ${res.status}: ${(await res.text()).slice(0, 300)}`, res.status);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new ProviderError("groq: empty answer");
  return text;
}

async function workersAiChat(ai: WorkersAiBinding, model: string, messages: SimpleMessage[]) {
  const out = (await ai.run(model, {
    messages,
    max_tokens: AI_CONFIG.maxOutputTokens,
    temperature: 0.3,
  })) as { response?: unknown };
  const r = out?.response;
  const text = (typeof r === "string" ? r : r == null ? "" : JSON.stringify(r)).trim();
  if (!text) throw new ProviderError("workers-ai: empty answer");
  return text;
}

export function buildCandidates(): Candidate[] {
  const list: Candidate[] = [];

  const geminiKey = env("GEMINI_API_KEY");
  if (geminiKey) {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    const models = env("GEMINI_MODELS")?.split(",").map((s) => s.trim()).filter(Boolean) ?? [
      ...AI_CONFIG.geminiModels,
    ];
    // Google Search grounding is not in Gemini's free tier (quota 0), so it is off unless GEMINI_SEARCH=on.
    const search = env("GEMINI_SEARCH") === "on";
    models.forEach((m, i) => {
      if (i === 0 && search) {
        list.push({
          kind: "sdk",
          label: `gemini:${m}+search`,
          model: google(m),
          tools: { google_search: google.tools.googleSearch({}) } as ToolSet,
        });
      }
      // Gemini 3.x thinks for a long time by default (15s+); keep it short for a chat.
      const providerOptions = /^gemini-3/.test(m)
        ? { google: { thinkingConfig: { thinkingLevel: "low" } } }
        : undefined;
      list.push({ kind: "sdk", label: `gemini:${m}`, model: google(m), providerOptions });
    });
  }

  const groqKey = env("GROQ_API_KEY");
  if (groqKey) {
    const model = env("GROQ_MODEL") ?? AI_CONFIG.groqModel;
    list.push({
      kind: "text",
      label: `groq:${model}`,
      run: (messages, signal) => groqChat(groqKey, model, messages, signal),
    });
  }

  const ai = workersAiBinding();
  if (ai) {
    const model = env("WORKERS_AI_MODEL") ?? AI_CONFIG.workersAiModel;
    list.push({
      kind: "text",
      label: `workers-ai:${model}`,
      run: (messages) => workersAiChat(ai, model, messages),
    });
  }

  return list;
}
