import { createFileRoute } from "@tanstack/react-router";

import { istDay, readUsage, type UsageRow } from "@/lib/usage.server";

/**
 * Private usage page: https://taxgpt.halfpace.in/usage?key=<USAGE_KEY>
 * USAGE_KEY is a Worker secret set in the Cloudflare dashboard. Without it the
 * page does not exist (404). Shows daily totals only — no questions or visitors.
 */

const DAYS = 30;

function sameKey(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Day = {
  day: string;
  questions: number;
  cache: number;
  gemini: number;
  groq: number;
  workersAi: number;
  limit: number;
  errors: number;
  whatsapp: number;
};

const COLUMNS: [keyof Day, string, string][] = [
  ["questions", "Questions", "Answers given, including from cache"],
  ["cache", "From cache", "Repeat first questions answered without using AI quota"],
  ["gemini", "Gemini", "Answered by a Google Gemini model"],
  ["groq", "Groq", "Answered by Groq (only if a Groq key is set)"],
  ["workersAi", "Cloudflare AI", "Answered by the last free backup"],
  ["limit", "Limit reached", "Every free service was used up; visitor saw the limit card"],
  ["errors", "Errors", "Other failures, or answers cut off mid-way"],
  ["whatsapp", "WhatsApp taps", "Visitors who tapped a WhatsApp button"],
];

function summarise(rows: UsageRow[]): { days: Day[]; providers: Map<string, number>; sources: Map<string, number> } {
  const byDay = new Map<string, Day>();
  const providers = new Map<string, number>();
  const sources = new Map<string, number>();
  for (let i = 0; i < DAYS; i++) {
    const d = istDay(new Date(Date.now() - i * 86400000));
    byDay.set(d, { day: d, questions: 0, cache: 0, gemini: 0, groq: 0, workersAi: 0, limit: 0, errors: 0, whatsapp: 0 });
  }
  for (const { day, metric, n } of rows) {
    const d = byDay.get(day);
    if (!d) continue;
    if (metric === "question") d.questions += n;
    else if (metric === "answered:cache") d.cache += n;
    else if (metric.startsWith("answered:gemini")) d.gemini += n;
    else if (metric.startsWith("answered:groq")) d.groq += n;
    else if (metric.startsWith("answered:workers-ai")) d.workersAi += n;
    else if (metric === "all_failed:quota" || metric === "all_failed:rate_limit") d.limit += n;
    else if (metric.startsWith("all_failed") || metric === "cut_off") d.errors += n;
    else if (metric === "whatsapp") d.whatsapp += n;
    if (metric.startsWith("answered:")) {
      const p = metric.slice("answered:".length);
      providers.set(p, (providers.get(p) ?? 0) + n);
    }
    if (metric.startsWith("whatsapp:")) {
      const s = metric.slice("whatsapp:".length);
      sources.set(s, (sources.get(s) ?? 0) + n);
    }
  }
  return { days: [...byDay.values()], providers, sources };
}

const SOURCE_LABELS: Record<string, string> = {
  card: "“Still not sure?” card under an answer",
  error: "Limit reached / error card",
  answer: "Link inside an answer",
  floating: "Floating button",
  about: "About page",
  contact: "Contact page",
  other: "Other",
};

function render(rows: UsageRow[]): string {
  const { days, providers, sources } = summarise(rows);
  const total = (k: keyof Day, n: number) =>
    days.slice(0, n).reduce((s, d) => s + (d[k] as number), 0);
  const stat = (label: string, k: keyof Day) =>
    `<div class="stat"><span>${label}</span><b>${total(k, 7).toLocaleString("en-IN")}</b><small>${total(k, DAYS).toLocaleString("en-IN")} in 30 days</small></div>`;
  const list = (m: Map<string, number>, labels?: Record<string, string>) =>
    m.size === 0
      ? `<p class="muted">Nothing yet.</p>`
      : `<table>${[...m.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => `<tr><td>${esc(labels?.[k] ?? k)}</td><td class="num">${v.toLocaleString("en-IN")}</td></tr>`)
          .join("")}</table>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>TaxGPT usage</title>
<style>
:root{--fg:#0f172a;--mut:#64748b;--line:#e2e8f0;--bg:#f8fafc;--acc:#0e7490;--warn:#b45309}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:1000px;margin:0 auto;padding:32px 20px 60px}h1{font-size:24px;margin:0}h2{font-size:16px;margin:32px 0 10px}
.muted,small{color:var(--mut)}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:20px}
.stat{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}.stat span{display:block;font-size:13px;color:var(--mut)}
.stat b{display:block;font-size:26px;margin:2px 0}.stat small{font-size:12px}
.wrap{overflow-x:auto;background:#fff;border:1px solid var(--line);border-radius:12px}table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:8px 12px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}th{font-weight:600;font-size:12px;color:var(--mut);cursor:help}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}tr.zero td{color:#cbd5e1}td.warn{color:var(--warn);font-weight:600}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}.two>div>table{background:#fff;border:1px solid var(--line);border-radius:12px}
</style></head><body><main>
<h1>HalfPace TaxGPT — usage</h1>
<p class="muted">Last 7 days (big numbers) and last 30 days. Days are in Indian time. Only totals are stored: no questions or visitor details.</p>
<div class="stats">${stat("Questions", "questions")}${stat("From cache", "cache")}${stat("Limit reached", "limit")}${stat("WhatsApp taps", "whatsapp")}</div>
<h2>Day by day</h2>
<div class="wrap"><table><thead><tr><th>Date</th>${COLUMNS.map(([, l, t]) => `<th class="num" title="${esc(t)}">${l}</th>`).join("")}</tr></thead><tbody>
${days
  .map((d) => {
    const empty = COLUMNS.every(([k]) => !d[k]);
    return `<tr${empty ? ' class="zero"' : ""}><td>${d.day}</td>${COLUMNS.map(
      ([k]) => `<td class="num${k === "limit" && d.limit ? " warn" : ""}">${(d[k] as number) || "–"}</td>`,
    ).join("")}</tr>`;
  })
  .join("")}
</tbody></table></div>
<div class="two">
<div><h2>Which service answered (30 days)</h2>${list(providers)}</div>
<div><h2>Where WhatsApp taps came from (30 days)</h2>${list(sources, SOURCE_LABELS)}</div>
</div>
<p class="muted" style="margin-top:28px">If “Limit reached” shows up on several days, add a free Groq key (secret <code>GROQ_API_KEY</code>) or turn on Gemini billing.</p>
</main></body></html>`;
}

export const Route = createFileRoute("/usage")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env.USAGE_KEY?.trim();
        const given = new URL(request.url).searchParams.get("key") ?? "";
        const notFound = () => new Response("Not found", { status: 404 });
        if (!secret || !given || !sameKey(given, secret)) return notFound();

        let rows: UsageRow[] | null;
        try {
          rows = await readUsage(DAYS);
        } catch (err) {
          console.error("[usage] read failed", (err as Error)?.message);
          return new Response("Usage data is unavailable right now.", { status: 503 });
        }
        if (rows === null) {
          return new Response("Usage database is not connected (USAGE_DB binding missing).", { status: 503 });
        }
        return new Response(render(rows), {
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
            "x-robots-tag": "noindex, nofollow",
            "referrer-policy": "no-referrer",
          },
        });
      },
    },
  },
});
