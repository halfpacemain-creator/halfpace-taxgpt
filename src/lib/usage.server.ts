/**
 * Usage counts for the private /usage page.
 *
 * Stores only daily totals per metric in Cloudflare D1 (binding USAGE_DB):
 * no question text, IP addresses or anything that identifies a visitor.
 * Every function fails silently: counting must never break the chat.
 */

type D1Statement = {
  bind: (...values: unknown[]) => D1Statement;
  run: () => Promise<unknown>;
  all: <T = Record<string, unknown>>() => Promise<{ results?: T[] }>;
};
type D1Like = {
  prepare: (sql: string) => D1Statement;
  batch: (statements: D1Statement[]) => Promise<unknown>;
};

function db(): D1Like | undefined {
  return (globalThis as { __env__?: { USAGE_DB?: D1Like } }).__env__?.USAGE_DB;
}

let ready: Promise<unknown> | undefined;
function ensureTable(d: D1Like) {
  ready ??= d
    .prepare(
      "CREATE TABLE IF NOT EXISTS daily_counts (day TEXT NOT NULL, metric TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, metric))",
    )
    .run()
    .catch((err) => {
      ready = undefined;
      throw err;
    });
  return ready;
}

/** Today's date in India, YYYY-MM-DD. */
export function istDay(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function countUsage(...metrics: string[]): Promise<void> {
  const d = db();
  if (!d || metrics.length === 0) return;
  try {
    await ensureTable(d);
    const day = istDay();
    await d.batch(
      metrics.map((m) =>
        d
          .prepare(
            "INSERT INTO daily_counts (day, metric, n) VALUES (?1, ?2, 1) ON CONFLICT (day, metric) DO UPDATE SET n = n + 1",
          )
          .bind(day, m.slice(0, 80)),
      ),
    );
  } catch (err) {
    console.error("[usage] count failed", (err as Error)?.message);
  }
}

export type UsageRow = { day: string; metric: string; n: number };

export async function readUsage(days: number): Promise<UsageRow[] | null> {
  const d = db();
  if (!d) return null;
  await ensureTable(d);
  const from = istDay(new Date(Date.now() - (days - 1) * 86400000));
  const res = await d
    .prepare("SELECT day, metric, n FROM daily_counts WHERE day >= ?1 ORDER BY day DESC")
    .bind(from)
    .all<UsageRow>();
  return res.results ?? [];
}
