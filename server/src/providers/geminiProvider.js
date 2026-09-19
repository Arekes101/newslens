import { GoogleGenAI } from "@google/genai";
import { geminiConfig } from "../config/geminiConfig.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const generateContent = async (prompt) => {
  const modelsToTry = Array.from(
    new Set([geminiConfig.primaryModel, ...geminiConfig.fallbackModels])
  );

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });

  let lastError = null;

  for (const model of modelsToTry) {
    const maxRetriesPerModel = 3;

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
          console.warn(`⚠️ Exhausted retries for "${model}". Switching to next fallback model...`);
        }
      }
    }
  }

  console.error("❌ All Gemini fallback models exhausted:", lastError?.message || lastError);
  throw new Error(`Gemini request failed across all models: ${lastError?.message || "Unknown error"}`);
};