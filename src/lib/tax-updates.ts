/**
 * Latest Tax Updates page content. Keep in step with src/knowledge/** and the
 * CURRENT LAW BRIEF in src/lib/system-prompt.ts. Newest first.
 */
export const UPDATES_REVIEWED = "11 December 2026";

export type TaxUpdate = {
  date: string;
  tag: "Income Tax" | "GST" | "TDS / TCS";
  title: string;
  points: string[];
  ask: string;
};

export const UPCOMING: { date: string; title: string; tag: TaxUpdate["tag"] }[] = [
  { date: "15 Dec 2026", title: "Advance tax: 3rd instalment (75% of the year's tax)", tag: "Income Tax" },
  { date: "31 Dec 2026", title: "GSTR-9 / GSTR-9C for FY 2025-26", tag: "GST" },
  { date: "31 Dec 2026", title: "Belated ITR for FY 2025-26 (AY 2026-27)", tag: "Income Tax" },
  { date: "7 Jan 2027", title: "TDS / TCS deposit for December", tag: "TDS / TCS" },
  { date: "15 Jan 2027", title: "TCS return for October–December (Form 143)", tag: "TDS / TCS" },
  { date: "31 Jan 2027", title: "TDS returns for October–December (Forms 138, 140, 144)", tag: "TDS / TCS" },
  { date: "1 Feb 2027", title: "Union Budget 2027 — changes for tax year 2027-28", tag: "Income Tax" },
];

export const UPDATES: TaxUpdate[] = [
  {
    date: "8 October 2026",
    tag: "GST",
    title: "57th GST Council meeting: no change in GST rates",
    points: [
      "The 5%, 18% and 40% structure from GST 2.0 continues.",
      "Rate changes will now be taken up at one dedicated Council meeting each year.",
      "Reported procedural decisions include removing arrest powers and raising the prosecution threshold to ₹5 crore; some need a law change before they apply.",
    ],
    ask: "What did the 57th GST Council meeting decide?",
  },
  {
    date: "2026 (CBDT extension)",
    tag: "Income Tax",
    title: "Audit-case ITR deadline for AY 2026-27 extended to 21 November",
    points: [
      "Tax audit report due date moved from 30 September to 21 October 2026.",
      "ITR due date for audit cases and companies moved from 31 October to 21 November 2026.",
      "Non-audit dates were not extended: 31 July (ITR-1/ITR-2) and 31 August (ITR-3/ITR-4).",
    ],
    ask: "I missed the ITR due date for FY 2025-26. What are my options now?",
  },
  {
    date: "1 April 2026",
    tag: "Income Tax",
    title: "Income-tax Act, 2025 comes into force",
    points: [
      "Replaces the Income-tax Act, 1961. \"Tax year\" replaces previous year and assessment year.",
      "Sections are renumbered: new regime is section 202 (earlier 115BAC), rebate section 156 (earlier 87A), TDS section 393.",
      "New form numbers: Form 130 (earlier Form 16), Form 138 (24Q), Form 140 (26Q), Form 144 (27Q), Form 143 (27EQ).",
      "Income up to 31 March 2026 is still assessed under the 1961 Act.",
    ],
    ask: "What changed with the Income-tax Act, 2025?",
  },
  {
    date: "1 February 2026",
    tag: "Income Tax",
    title: "Union Budget 2026",
    points: [
      "No change in income tax slabs or rates, in either regime.",
      "Revised returns can be filed up to 31 March after the year ends (earlier 31 December), with a fee for revisions after 31 December.",
      "Due date for non-audit business and professional returns (ITR-3 / ITR-4) is 31 August.",
      "TCS on overseas tour packages cut to a flat 2%, with other TCS rationalisation from 1 April 2026.",
    ],
    ask: "What changed for me in Budget 2026?",
  },
  {
    date: "22 September 2025",
    tag: "GST",
    title: "GST 2.0: new 5%, 18% and 40% slabs",
    points: [
      "The 12% and 28% slabs were removed; most items moved to 5% or 18%.",
      "40% applies to luxury and sin goods; 3% on gold and silver continues.",
      "Compensation cess ended for most goods (tobacco continues for now). Individual life and health insurance became exempt.",
    ],
    ask: "What is the GST rate on my product after GST 2.0?",
  },
  {
    date: "1 April 2025",
    tag: "Income Tax",
    title: "New regime: no tax up to ₹12 lakh; higher TDS thresholds",
    points: [
      "New slabs: nil up to ₹4 lakh, then 5% to 30% above ₹24 lakh. Rebate up to ₹60,000 makes income up to ₹12 lakh tax-free (₹12.75 lakh for salaried with standard deduction).",
      "TDS thresholds raised: bank interest ₹50,000 (₹1 lakh for seniors), rent ₹50,000 a month, professional fees ₹50,000 a year.",
      "These rates continue for tax year 2026-27.",
    ],
    ask: "How much tax will I pay under the new regime on my salary?",
  },
];
