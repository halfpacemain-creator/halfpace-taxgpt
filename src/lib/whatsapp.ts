// Single source of truth for WhatsApp handoff.
// Use only a normal external wa.me URL so the browser handles WhatsApp outside the app.

export const WHATSAPP_NUMBER = "919987600927";
export const WHATSAPP_DISPLAY = "+91 99876 00927";

const MAX_QUESTION = 700;

/**
 * The WhatsApp message a visitor sends to the team. Kept short so it opens
 * reliably on phones: the visitor's own question (not the long AI answer),
 * plus name / area lines so the team can reply without asking again.
 * `aiResponse` is accepted for older callers but deliberately not included.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function buildWhatsAppMessage(userQuery: string, aiResponse = ""): string {
  let q = (userQuery || "").replace(/\s+/g, " ").trim();
  if (q.length > MAX_QUESTION) q = `${q.slice(0, MAX_QUESTION - 1)}…`;
  if (!q) {
    return `Hello HalfPace team, I found you through HalfPace TaxGPT and would like help with a tax / compliance matter.

Name:
Area / city:`;
  }
  return `Hello HalfPace team, I was using HalfPace TaxGPT and would like your help with this:

"${q}"

Name:
Area / city:`;
}

function encodedMessage(userQuery = "", aiResponse = ""): string {
  const text = buildWhatsAppMessage(userQuery, aiResponse);
  return encodeURIComponent(text);
}

export function buildWhatsAppUrl(userQuery = "", aiResponse = ""): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage(userQuery, aiResponse)}`;
}

export type WhatsAppSource = "card" | "error" | "answer" | "floating" | "about" | "contact" | "other";

/** Counts the tap for the private usage page. Sends no question text. */
function countTap(source: WhatsAppSource) {
  try {
    const body = JSON.stringify({ type: "whatsapp", source });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/event", new Blob([body], { type: "application/json" }));
    } else {
      void fetch("/api/event", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } });
    }
  } catch {
    // counting must never block WhatsApp
  }
}

export function openWhatsAppInNewTab(
  userQuery = "",
  aiResponse = "",
  source: WhatsAppSource = "other",
): void {
  if (typeof window === "undefined") return;
  countTap(source);
  const url = buildWhatsAppUrl(userQuery, aiResponse);

  const openFrom = (sourceWindow: Window): boolean => {
    const newTab = sourceWindow.open("", "_blank");
    if (!newTab) return false;
    newTab.opener = null;
    newTab.location.href = url;
    return true;
  };

  try {
    if (window.top && openFrom(window.top)) return;
  } catch {
    // Fall back to the current frame below if the preview shell blocks top-level access.
  }

  if (openFrom(window)) return;

  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
