/**
 * Contextual Multi-Armed Bandit Reinforcement Learning (RL) Engine
 * Implements continuous dwell-time rewards, dynamic Q-value weighting,
 * epsilon-greedy exploration, and RL-grounded XAI reasoning.
 */

import { detectCategory } from "../utils/categoryDetector.js";
import UserQState from "../models/userQStateModel.js";

// In-memory Q-Table store for fast execution (hydrated dynamically from MongoDB)
const userQTables = new Map();
const hydrationPromises = new Map();

const DEFAULT_CATEGORIES = [
  "technology",
  "business",
  "sports",
  "science",
  "world",
  "entertainment",
  "health",
  "politics",
];

const MAX_CACHED_USERS = 5000;
const ALPHA = 0.15; // Learning Rate
const EPSILON = 0.10; // Exploration Probability (10%)

/** Every reader starts with the same weight for every category. */
const newState = () => ({
  weights: Object.fromEntries(DEFAULT_CATEGORIES.map((cat) => [cat, 1.0])),
  interactionCount: 0,
  recentDwellCategory: null,
  lastDwellDuration: 0,
  history: [],
});

/**
 * Loads a reader's state from MongoDB, or starts a new one. The result is kept in memory.
 */
export const hydrateUserQTable = async (userId = "demo-user") => {
  const state = newState();
  const doc = await UserQState.findOne({ userId }).lean();

  if (doc) {
    const saved = doc.weights instanceof Map ? Object.fromEntries(doc.weights) : doc.weights;
    Object.assign(state.weights, saved);
    state.interactionCount = doc.interactionCount || 0;
    state.recentDwellCategory = doc.recentDwellCategory || null;
    state.lastDwellDuration = doc.lastDwellDuration || 0;
  }
  // Forget the reader who was loaded first, so memory use stays limited.
  if (userQTables.size >= MAX_CACHED_USERS) userQTables.delete(userQTables.keys().next().value);
  userQTables.set(userId, state);
  return state;
};

/**
 * Get user RL Q-Table state asynchronously, awaiting MongoDB hydration on cache miss
 */
export const getUserQTable = async (userId = "demo-user") => {
  if (userQTables.has(userId)) {
    return userQTables.get(userId);
  }

  if (!hydrationPromises.has(userId)) {
    hydrationPromises.set(
      userId,
      hydrateUserQTable(userId).finally(() => {
        hydrationPromises.delete(userId);
      })
    );
  }

  return await hydrationPromises.get(userId);
};

/**
 * Calculate Reward (R) based on interaction type & continuous dwell time
 */
export const calculateReward = (event, duration = 0) => {
  switch (event) {
    case "save":
      return 10.0; // Maximum positive intent
    case "share":
      return 9.0; // High viral positive intent
    case "like":
      return 8.0; // High positive intent
    case "dislike":
      return -8.0; // Strong explicit negative intent!
    case "read":
    case "click":
      return 5.0; // Outbound source read / article click
    case "ai_chat":
    case "ai_summary":
      return 4.0; // Deep AI engagement on article
    case "modal_dwell":
      if (duration >= 15) return 5.0; // Deep read
      if (duration >= 5) return 3.0; // Moderate read
      if (duration >= 2) return 1.0; // Glance
      return -4.0; // Fast skip (<2s) -> Strong penalty!
    case "view":
      return 0.2; // Card impression
    default:
      return 0.0;
  }
};

/**
 * Update RL Q-Table upon receiving telemetry event
 */
export const processRLTelemetry = async ({
  userId = "demo-user",
  category = "general",
  event,
  duration = 0,
}) => {
  const requested = detectCategory("", "", String(category));
  const normCategory = DEFAULT_CATEGORIES.includes(requested) ? requested : "general";
  const qState = await getUserQTable(userId);
  const reward = calculateReward(event, duration);

  // Initialize category weight if unknown
  if (!(normCategory in qState.weights)) {
    qState.weights[normCategory] = 1.0;
  }

  const oldWeight = qState.weights[normCategory];

  // For low-signal 'view' events (card impressions), do not decay high weights (if oldWeight >= reward)
  if (event === "view" && oldWeight >= reward) {
    return qState;
  }

  // Q-Learning Update Rule: W_cat = W_cat + alpha * (Reward - W_cat)
  const newWeight = Math.max(0.1, oldWeight + ALPHA * (reward - oldWeight));

  qState.weights[normCategory] = Number(newWeight.toFixed(3));
  qState.interactionCount += 1;
  if (event === "modal_dwell") {
    qState.recentDwellCategory = normCategory;
    qState.lastDwellDuration = duration;
  }

  qState.history.push({
    timestamp: new Date().toISOString(),
    event,
    category: normCategory,
    duration,
    reward,
    oldWeight,
    newWeight: qState.weights[normCategory],
  });

  // Keep last 30 interaction logs
  if (qState.history.length > 30) qState.history.shift();

  await UserQState.updateOne(
    { userId },
    {
      $set: {
        weights: qState.weights,
        interactionCount: qState.interactionCount,
        recentDwellCategory: qState.recentDwellCategory,
        lastDwellDuration: qState.lastDwellDuration,
      },
    },
    { upsert: true }
  );

  return qState;
};

/**
 * Rank candidate news articles using RL Contextual Q-Values + Epsilon-Greedy Exploration
 */
export const rankArticlesWithRL = (articles = [], qState) => {
  if (!articles || articles.length === 0) return [];

  const weights = qState.weights || {};

  // 1. Calculate Q-Score for each candidate article
  const scored = articles.map((art) => {
    const normCat = detectCategory(art.title, art.description, art.category);
    const catWeight = weights[normCat] !== undefined ? weights[normCat] : (weights["general"] || 1.0);
    
    // Recency decay factor (articles published recently get higher weight)
    const pubTime = art.publishedAt ? new Date(art.publishedAt).getTime() : Date.now();
    const hoursAgo = Math.max(0, (Date.now() - pubTime) / (1000 * 60 * 60));
    const recencyDecay = Math.max(0.6, 1.0 - (hoursAgo / 48) * 0.4);

    // Q-Score = CategoryWeight * RecencyDecay
    const qScore = catWeight * recencyDecay;

    return {
      ...art,
      category: normCat,
      qScore: Number(qScore.toFixed(2)),
      catWeight: Number(catWeight.toFixed(2)),
      isExploration: false,
    };
  });

  // 2. Sort candidates by Q-Score descending
  scored.sort((a, b) => b.qScore - a.qScore);

  // 3. Apply Epsilon-Greedy Exploration (10% chance to inject an unvisited/explored category)
  const isExploring = Math.random() < EPSILON && scored.length > 3;
  if (isExploring) {
    // Find highest scoring article from an unexplored/lower-weighted category
    const lowestCategory = Object.keys(weights).reduce((minCat, cat) =>
      weights[cat] < weights[minCat] ? cat : minCat
    , DEFAULT_CATEGORIES[0]);

    const exploreIndex = scored.findIndex(
      (art) => (art.category || "").toLowerCase() === lowestCategory
    );

    if (exploreIndex > 2) {
      const [exploreArticle] = scored.splice(exploreIndex, 1);
      exploreArticle.isExploration = true;
      exploreArticle.qScore = Number((exploreArticle.qScore + 1.5).toFixed(2));
      scored.splice(1, 0, exploreArticle); // Insert at position 2
    }
  }

  // 4. Attach Grounded RL XAI Explanations
  return scored.map((art, idx) => {
    let rlReason = "";
    if (art.isExploration) {
      rlReason = `Recommended to explore your interest in ${art.category || "new topics"}.`;
    } else if (art.catWeight >= 2.5) {
      rlReason = `Recommended because you liked, saved or spent time on ${art.category || "this topic"} articles.`;
    } else if (art.catWeight <= 0.5) {
      rlReason = `Ranked lower due to recent fast skips in ${art.category || "this topic"}.`;
    } else if (art.catWeight === 1) {
      rlReason = `From ${art.category || "a topic"}, which you have not rated yet.`;
    } else {
      rlReason = `Matches your reading habits in ${art.category || "this topic"}.`;
    }

    return {
      ...art,
      rlScore: art.qScore,
      rlReason,
      rlRank: idx + 1,
    };
  });
};
