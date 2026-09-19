import { GoogleGenAI } from "@google/genai";
import { geminiConfig } from "../config/geminiConfig.js";
import { ollamaConfig } from "../config/ollamaConfig.js";
import { generateContentOllama } from "./ollamaProvider.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const generateContent = async (prompt) => {
  const modelsToTry = Array.from(
    new Set([geminiConfig.primaryModel, ...geminiConfig.fallbackModels])
  );

  let lastError = null;

  if (process.env.GEMINI_API_KEY) {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    for (const model of modelsToTry) {
      const maxRetriesPerModel = 2;

      for (let attempt = 1; attempt <= maxRetriesPerModel; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
          });

          if (response && response.text) {
            return response.text;
          }
        } catch (error) {
          lastError = error;
          const status = error.status || error.code || 500;

          // If the model does not exist (404), skip immediately without further retries
          if (status === 404) {
            console.warn(`⚠️ Gemini model "${model}" returned 404 (Not Found). Skipping...`);
            break;
          }

          console.warn(
            `⚠️ Gemini model "${model}" (attempt ${attempt}/${maxRetriesPerModel}) failed [${status}: ${error.message}].`
          );

          if (attempt < maxRetriesPerModel) {
            await sleep(500 * attempt);
          } else {
            console.warn(`⚠️ Exhausted retries for "${model}". Switching to next model...`);
          }
        }
      }
    }
    console.error("❌ All Gemini models exhausted:", lastError?.message || lastError);
  } else {
    console.warn("⚠️ GEMINI_API_KEY is not set. Skipping Gemini models...");
  }

  // Fallback to local Ollama instance if enabled
  if (ollamaConfig.enabled) {
    try {
      console.warn("🔄 Switching to local Ollama fallback engine...");
      return await generateContentOllama(prompt);
    } catch (ollamaError) {
      console.error("❌ Ollama fallback failed:", ollamaError.message);
    }
  }

  throw new Error(
    `AI generation failed across all Gemini models and local Ollama fallback: ${lastError?.message || "All providers unreachable"}`
  );
};