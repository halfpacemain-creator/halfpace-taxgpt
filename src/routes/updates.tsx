import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, Newspaper } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { AskButton } from "@/components/ask-button";
import { PublicFooter } from "@/components/public-footer";
import { UPCOMING, UPDATES, UPDATES_REVIEWED } from "@/lib/tax-updates";

export const Route = createFileRoute("/updates")({
  head: () => ({
    meta: [
      { title: "Latest Tax Updates — HalfPace® TaxGPT" },
      {
        name: "description",
        content:
          "Recent income tax, TDS and GST changes in India: Income-tax Act 2025, Budget 2026, GST 2.0 rates, ITR deadlines and upcoming due dates.",
      },
    ],
  }),
  component: Updates,
});

function Updates() {
  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <section className="mx-auto max-w-3xl px-4 py-12">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl brand-gradient-bg text-white">
              <Newspaper className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Latest Tax Updates
              </h1>
              <p className="text-sm text-muted-foreground">Last reviewed {UPDATES_REVIEWED}</p>
            </div>
          </div>

          <div className="mt-8 rounded-xl border border-border bg-card p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <CalendarClock className="h-5 w-5 text-primary" />
              Coming up
            </h2>
            <ul className="mt-3 divide-y divide-border">
              {UPCOMING.map((u) => (
                <li key={u.date + u.title} className="flex gap-4 py-2.5 text-sm">
                  <span className="w-24 shrink-0 font-medium tabular-nums">{u.date}</span>
                  <span className="flex-1">{u.title}</span>
                  <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{u.tag}</span>
                </li>
              ))}
            </ul>
          </div>

          <h2 className="mt-10 text-lg font-semibold">Recent changes</h2>
          <div className="mt-4 space-y-4">
            {UPDATES.map((u) => (
              <article key={u.title} className="rounded-xl border border-border bg-card p-5">
                <p className="text-xs text-muted-foreground">
                  {u.date} · {u.tag}
                </p>
                <h3 className="mt-1 text-base font-semibold">{u.title}</h3>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                  {u.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <AskButton question={u.ask} className="mt-4">
                  Ask: {u.ask}
                </AskButton>
              </article>
            ))}
          </div>

          <p className="mt-8 text-xs text-muted-foreground">
            Summaries for general guidance. Confirm anything important on the official
            portals (incometax.gov.in, gst.gov.in) or with the HalfPace team.
          </p>
        </section>
        <PublicFooter />
      </div>
    </AppShell>
  );
}
