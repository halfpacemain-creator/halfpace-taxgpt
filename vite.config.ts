// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Hosted on Cloudflare Workers at https://taxgpt.halfpace.in (moved from Netlify, Dec 2026).
// Cloudflare Workers Builds runs `npm run build` then `npx wrangler deploy` on every push to main.
// The build writes .output/server/wrangler.json; wrangler deploy finds it automatically.
// Secret needed in Cloudflare (Worker "halfpace-taxgpt" → Settings → Variables and secrets): GEMINI_API_KEY.
const isLovableBuild = !!process.env.LOVABLE_BUILD;
const nitroPreset = process.env.NITRO_PRESET || "cloudflare_module";

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  nitro: isLovableBuild
    ? undefined
    : {
        preset: nitroPreset,
        cloudflare: {
          deployConfig: true,
          nodeCompat: true,
          wrangler: {
            name: "halfpace-taxgpt",
            // Keeps GEMINI_API_KEY and any dashboard variables across deploys.
            keep_vars: true,
            workers_dev: true,
            // Creates the DNS record and certificate for the subdomain on first deploy.
            routes: [{ pattern: "taxgpt.halfpace.in", custom_domain: true }],
            observability: { enabled: true },
            // Cloudflare Workers AI: last free fallback when Gemini (and Groq) are unavailable.
            ai: { binding: "AI" },
            // Daily usage totals for the private /usage page (no personal data).
            d1_databases: [
              {
                binding: "USAGE_DB",
                database_name: "taxgpt-usage",
                database_id: "56da30aa-7f5b-4535-8c6f-b8c68d7894dd",
              },
            ],
          },
        },
      },
});
