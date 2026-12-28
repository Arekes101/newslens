import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapArticle } from "../src/mappers/articleMapper.js";
import { fetchRssNews } from "../src/providers/rssProvider.js";
import { getNews, getNewsByLanguage } from "../src/services/newsService.js";

vi.mock("axios");
vi.mock("../src/providers/rssProvider.js", () => ({ fetchRssNews: vi.fn() }));

const story = (id, title) => ({ article_id: id, title, link: `https://example.com/${id}`, source_name: "Example" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEWSDATA_API_KEY", "test-key");
  fetchRssNews.mockResolvedValue([{ ...story("rss", "A story from a feed"), source_name: undefined, source_id: "BBC" }]);
  axios.get.mockResolvedValue({
    data: { results: [story("1", "First story"), story("2", "First story!")], nextPage: "page-2" },
  });
});

describe("news", () => {
  it("merges the sources, drops repeated titles and passes on the next page", async () => {
    const { articles, nextPage } = await getNews();
    expect(articles.map((a) => a.id)).toEqual(["1", "rss"]);
    expect(nextPage).toBe("page-2");
  });

  it("asks only NewsData.io for later pages", async () => {
    await getNews("", "page-2");
    expect(axios.get.mock.calls[0][1].params.page).toBe("page-2");
    expect(fetchRssNews).not.toHaveBeenCalled();
  });

  it("does not mix English feeds into another language", async () => {
    await getNewsByLanguage("hi");
    expect(axios.get.mock.calls[0][1].params.language).toBe("hi");
    expect(fetchRssNews).not.toHaveBeenCalled();
  });

  it("still returns feed stories when NewsData.io fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    axios.get.mockRejectedValue(new Error("down"));
    expect((await getNews()).articles.map((a) => a.id)).toEqual(["rss"]);
  });
});

describe("mapArticle", () => {
  it("shows the feed name as the source", () => {
    expect(mapArticle({ source_id: "BBC" }).source).toBe("BBC");
  });

  it("drops links that are not web links", () => {
    expect(mapArticle({ link: "javascript:alert(1)" }).url).toBe("");
  });
});
