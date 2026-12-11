import { createFileRoute } from "@tanstack/react-router";
import { Calculator, ExternalLink } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { AskButton } from "@/components/ask-button";
import { PublicFooter } from "@/components/public-footer";

export const Route = createFileRoute("/calculators")({
  head: () => ({
    meta: [
      { title: "Tax Calculators — HalfPace® TaxGPT" },
      {
        name: "description",
        content:
          "Free Indian tax calculators: income tax old vs new regime, GST, HRA, TDS, salary take-home and capital gains.",
      },
    ],
  }),
  component: Calculators,
});

/** Ready-made calculators on halfpace.in (kept up to date with the current slabs and GST rates). */
const TOOLS = [
  {
    name: "Income Tax Calculator",
    desc: "Old vs new regime for this tax year, with standard deduction, ₹12 lakh rebate and cess.",
    href: "https://halfpace.in/income-tax-calculator/",
  },
  {
    name: "GST Calculator",
    desc: "Add or remove GST at 5%, 18%, 40% or any rate, with the CGST / SGST or IGST split.",
    href: "https://halfpace.in/gst-calculator/",
  },
];

/** Worked out step by step in the chat. */
const IN_CHAT = [
  { name: "HRA Exemption", q: "Help me calculate my HRA exemption. Ask me for the figures you need." },
  { name: "TDS", q: "Help me work out the TDS on a payment and which section applies. Ask me for the details you need." },
  { name: "Salary Take-home", q: "Help me work out my monthly take-home salary under the new regime. Ask me for my CTC and salary structure." },
  { name: "Capital Gains", q: "Help me calculate capital gains tax on a sale. Ask me for the asset, dates and prices you need." },
];

function Calculators() {
  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <section className="mx-auto max-w-3xl px-4 py-12">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl brand-gradient-bg text-white">
              <Calculator className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Tax Calculators
              </h1>
              <p className="text-sm text-muted-foreground">Free, using the current rates</p>
            </div>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {TOOLS.map((t) => (
              <a
                key={t.name}
                href={t.href}
                target="_blank"
                rel="noreferrer"
                className="group rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary"
              >
                <span className="flex items-center justify-between font-semibold">
                  {t.name}
                  <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
                </span>
                <span className="mt-1.5 block text-sm text-muted-foreground">{t.desc}</span>
              </a>
            ))}
          </div>

          <h2 className="mt-10 text-lg font-semibold">Calculate in the chat</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Start a chat with the calculation already set up, then add your figures.
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {IN_CHAT.map((c) => (
              <li key={c.name} className="rounded-xl border border-border bg-card px-4 py-3">
                <span className="block text-sm font-medium">{c.name}</span>
                <AskButton question={c.q} className="mt-1">
                  Calculate in chat
                </AskButton>
              </li>
            ))}
          </ul>
        </section>
        <PublicFooter />
      </div>
    </AppShell>
  );
}
