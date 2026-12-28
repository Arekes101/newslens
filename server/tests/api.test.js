import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import Interaction from "../src/models/interactionModel.js";
import UserQState from "../src/models/userQStateModel.js";
import { hydrateUserQTable } from "../src/services/rlService.js";
import { generateContent } from "../src/providers/geminiProvider.js";
import { fetchAggregatedCandidates } from "../src/services/multiSourceService.js";

vi.mock("../src/providers/geminiProvider.js", () => ({ generateContent: vi.fn() }));
vi.mock("../src/services/multiSourceService.js", () => ({ fetchAggregatedCandidates: vi.fn() }));

beforeAll(async () => {
  await mongoose.connect(process.env.TEST_MONGODB_URI || "mongodb://localhost:27017/newslens_test", {
    serverSelectionTimeoutMS: 5000,
  });
});
beforeEach(async () => {
  vi.clearAllMocks();
  await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
});
afterAll(() => mongoose.disconnect());

const record = (body) => request(app).post("/api/interactions").send({ userId: "ann", articleId: "a1", ...body });

describe("interactions", () => {
  it("stores the category and moves its weight", async () => {
    await record({ event: "like", category: "sports" }).expect(201);
    expect((await Interaction.findOne({ userId: "ann" })).category).toBe("sports");
    // 1 + 0.15 * (8 - 1)
    expect((await UserQState.findOne({ userId: "ann" })).weights.get("sports")).toBeCloseTo(2.05);
  });

  it("keeps what it learned after a restart", async () => {
    await record({ userId: "bob", event: "save", category: "science" });
    expect((await hydrateUserQTable("bob")).weights.science).toBeCloseTo(2.35);
  });

  it("rejects an unknown event and a missing article", async () => {
    await record({ event: "hack" }).expect(400);
    await record({ event: "like", articleId: "" }).expect(400);
    expect(await Interaction.countDocuments()).toBe(0);
  });

  it("does not create weights for made-up categories", async () => {
    await record({ userId: "cat", event: "like", category: "a.b$c" }).expect(201);
    const { weights } = await UserQState.findOne({ userId: "cat" });
    expect([...weights.keys()]).not.toContain("a.b$c");
  });
});

describe("saved articles", () => {
  const save = () => request(app).post("/api/saved").send({ userId: "ann", articleId: "https://x.com/a?b=1", title: "A" });

  it("saves an article once, even when clicked twice at the same time", async () => {
    await Promise.all([save().expect(201), save().expect(201)]);
    const { body } = await request(app).get("/api/saved/ann").expect(200);
    expect(body.articles).toHaveLength(1);
  });

  it("removes a saved article", async () => {
    await save();
    const path = `/api/saved/ann/${encodeURIComponent("https://x.com/a?b=1")}`;
    await request(app).delete(path).expect(200);
    await request(app).delete(path).expect(404);
  });
});

describe("AI", () => {
  it("returns the answer of the model", async () => {
    generateContent.mockResolvedValue("Short version");
    const { body } = await request(app).post("/api/ai/summarize").send({ text: "Long text" }).expect(200);
    expect(body.summary).toBe("Short version");
  });

  it("rejects missing text without calling the model", async () => {
    await request(app).post("/api/ai/summarize").send({}).expect(400);
    await request(app).post("/api/ai/chat").send({ text: "Text" }).expect(400);
    await request(app).post("/api/ai/daily-brief").send({ articles: "no" }).expect(400);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("hides the details of an unexpected error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    generateContent.mockRejectedValue(new Error("key AIza123 is invalid"));
    const { body } = await request(app).post("/api/ai/explain").send({ text: "Text" }).expect(500);
    expect(body.message).not.toContain("AIza");
  });
});

describe("recommendations", () => {
  const pool = ["technology", "sports"].map((category) => ({ id: category, title: category, category }));

  beforeEach(() => fetchAggregatedCandidates.mockResolvedValue({ articles: pool, nextPage: null }));

  it("ranks by what the reader liked and uses the model's reasons", async () => {
    await record({ userId: "dee", event: "like", category: "sports" });
    generateContent.mockResolvedValue('```json\n[{"index": 0, "reason": "You liked a match report."}]\n```');
    const { body } = await request(app).get("/api/recommendations/dee").expect(200);
    expect(body.articles.map((a) => a.id)).toEqual(["sports", "technology"]);
    expect(body.articles[0].aiReason).toContain("You liked a match report.");
  });

  it("works without an AI model", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    generateContent.mockRejectedValue(new Error("no model"));
    const { body } = await request(app).get("/api/recommendations/eve").expect(200);
    expect(body.articles).toHaveLength(2);
    expect(body.articles[0].aiReason).toContain("not rated yet");
  });
});

it("answers unknown API paths with 404", () => request(app).get("/api/nope").expect(404));
