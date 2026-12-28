import { describe, expect, it, vi } from "vitest";
import { calculateReward, rankArticlesWithRL } from "../src/services/rlService.js";
import { detectCategory } from "../src/utils/categoryDetector.js";

const hoursAgo = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString();

describe("calculateReward", () => {
  it.each([
    ["save", 0, 10],
    ["share", 0, 9],
    ["like", 0, 8],
    ["dislike", 0, -8],
    ["read", 0, 5],
    ["ai_summary", 0, 4],
    ["modal_dwell", 15, 5],
    ["modal_dwell", 14.9, 3],
    ["modal_dwell", 2, 1],
    ["modal_dwell", 1.9, -4],
    ["something_else", 0, 0],
  ])("%s for %s s gives %s", (event, duration, reward) => {
    expect(calculateReward(event, duration)).toBe(reward);
  });
});

describe("detectCategory", () => {
  it.each([
    ["NVIDIA unveils new AI chips", "technology"],
    ["NASA telescope finds a distant planet", "science"],
    ["World Health Organization warns of rising flu cases", "health"],
    ["Real Madrid win the league match", "sports"],
    // "ai" in "said" and "rain", "app" in "happy"
    ["She said the rain made her happy", "general"],
  ])("%s: %s", (title, category) => {
    expect(detectCategory(title)).toBe(category);
  });

  it("keeps a category the source already gave", () => {
    expect(detectCategory("NASA telescope", "", "Business")).toBe("business");
  });
});

describe("rankArticlesWithRL", () => {
  const state = { weights: { technology: 4, sports: 1, world: 0.3 } };
  const articles = [
    { id: "w", title: "W", category: "world", publishedAt: hoursAgo(0) },
    { id: "s", title: "S", category: "sports", publishedAt: hoursAgo(0) },
    { id: "old", title: "T", category: "technology", publishedAt: hoursAgo(48) },
    { id: "new", title: "T", category: "technology", publishedAt: hoursAgo(1) },
  ];

  it("puts liked categories first, and newer stories first within one", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    expect(rankArticlesWithRL(articles, state).map((a) => a.id)).toEqual(["new", "old", "s", "w"]);
  });

  it("sometimes moves up a story from the least liked category", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const ranked = rankArticlesWithRL(articles, state);
    expect(ranked.map((a) => a.id)).toEqual(["new", "w", "old", "s"]);
    expect(ranked[1].rlReason).toContain("explore");
  });

  it("does not claim to know the taste of a new reader", () => {
    const [article] = rankArticlesWithRL([articles[1]], state);
    expect(article.rlReason).toContain("not rated yet");
  });
});
