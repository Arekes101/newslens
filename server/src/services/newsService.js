import { fetchAggregatedCandidates } from "./multiSourceService.js";
import { fetchNews } from "../providers/newsDataProvider.js";
import { mapArticle } from "../mappers/articleMapper.js";

export const getNews = (category, page = "") =>
  fetchAggregatedCandidates({ category: category || "top", page });

export const searchNews = async (query, page = "") => {
  const { results, nextPage } = await fetchNews({ q: query, page });
  return { articles: results.map(mapArticle), nextPage };
};

export const getNewsByCountry = (country, page = "") =>
  fetchAggregatedCandidates({ country, page });

export const getNewsByLanguage = (language, page = "") =>
  fetchAggregatedCandidates({ language, page });

export const getNewsByCategory = (category, page = "") =>
  fetchAggregatedCandidates({ category, page });
