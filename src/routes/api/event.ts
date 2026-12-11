import { createFileRoute } from "@tanstack/react-router";

import { countUsage } from "@/lib/usage.server";

/** Where a WhatsApp tap came from. Anything else is ignored. */
const SOURCES = new Set(["card", "error", "answer", "floating", "about", "contact", "other"]);

export const Route = createFileRoute("/api/event")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { type?: string; source?: string; withQuestion?: boolean };
          if (body?.type === "whatsapp") {
            const source = SOURCES.has(String(body.source)) ? String(body.source) : "other";
            await countUsage("whatsapp", `whatsapp:${source}`);
          }
        } catch {
          // ignore malformed beacons
        }
        return new Response(null, { status: 204 });
      },
    },
  },
});
