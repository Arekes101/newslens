export const geminiConfig = {
  primaryModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  fallbackModels: process.env.GEMINI_FALLBACK_MODELS
    ? process.env.GEMINI_FALLBACK_MODELS.split(",").map((m) => m.trim()).filter(Boolean)
    : [
      "gemini-3.1-flash-lite-preview",
      "gemini-1.5-flash-latest",
      "gemini-1.5-pro-latest",
    ],
};