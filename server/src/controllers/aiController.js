import * as aiService from "../services/aiService.js";
import { HttpError } from "../middleware/errorHandler.js";

const MAX_TEXT = 20_000;
const MAX_QUESTION = 500;
const MAX_ARTICLES = 30;

const requireText = (value, name, max) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `${name} is required`);
  }
  return value.slice(0, max);
};

/** Builds a handler that sends the article text to one AI function and returns its answer under `key`. */
const analyse = (run, key) => async (req, res) => {
  const text = requireText(req.body?.text, "text", MAX_TEXT);
  res.json({ success: true, [key]: await run(text) });
};

export const summarize = analyse(aiService.summarize, "summary");
export const explain = analyse(aiService.explain, "explanation");
export const keypoints = analyse(aiService.keypoints, "keypoints");
export const sentiment = analyse(aiService.sentiment, "sentiment");

export const chat = async (req, res) => {
  const text = requireText(req.body?.text, "text", MAX_TEXT);
  const question = requireText(req.body?.question, "question", MAX_QUESTION);
  res.json({ success: true, answer: await aiService.chat(text, question) });
};

export const dailyBrief = async (req, res) => {
  const articles = req.body?.articles;
  if (!Array.isArray(articles) || articles.length === 0) {
    throw new HttpError(400, "articles must be a list with at least one article");
  }
  res.json({ success: true, brief: await aiService.dailyBrief(articles.slice(0, MAX_ARTICLES)) });
};
