import { GoogleGenAI } from "@google/genai";
import { geminiConfig } from "../config/geminiConfig.js";
import { ollamaConfig } from "../config/ollamaConfig.js";
import { generateContentOllama } from "./ollamaProvider.js";
import { HttpError } from "../middleware/errorHandler.js";

/** Asks each Gemini model in turn, then the local Ollama model, until one answers. */
export const generateContent = async (prompt) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const models = new Set([geminiConfig.primaryModel, ...geminiConfig.fallbackModels]);

    for (const model of models) {
      try {
        const response = await ai.models.generateContent({ model, contents: prompt });
        if (response?.text) return response.text;
      } catch (error) {
        console.warn(`Gemini model "${model}" failed: ${error.message}`);
      }
    }
  }

  if (ollamaConfig.enabled) {
    try {
      return await generateContentOllama(prompt);
    } catch (error) {
      console.warn(`Ollama failed: ${error.message}`);
    }
  }

  throw new HttpError(503, "No AI model is available. Set GEMINI_API_KEY or start Ollama.");
};
