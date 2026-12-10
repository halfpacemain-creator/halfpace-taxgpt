/**
 * Central AI configuration.
 *
 * Every answer tries these free services in order and moves to the next one
 * when a service fails or its free daily limit is used up:
 *   1. Google Gemini models in GEMINI_MODELS (each model has its own free quota).
 *      With GEMINI_SEARCH=on (needs a paid Gemini key) the first one also uses live Google Search.
 *   2. Groq (only if the GROQ_API_KEY secret is set; free tier, no card needed).
 *   3. Cloudflare Workers AI (the AI binding on the Worker; free daily allowance).
 * All of these can be overridden with Worker variables without a code change.
 */
export const AI_CONFIG = {
  geminiModels: ["gemini-2.5-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite"],
  groqModel: "llama-3.3-70b-versatile",
  workersAiModel: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  maxOutputTokens: 2048,
  /** Bump when the knowledge base changes so cached answers are not reused. */
  knowledgeVersion: "2026-12-10",
  /** How long a first-question answer is cached (seconds). */
  cacheTtlSeconds: 12 * 60 * 60,
} as const;
