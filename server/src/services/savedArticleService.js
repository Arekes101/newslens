import SavedArticle from "../models/savedArticleModel.js";

export const saveArticle = async ({
  userId,
  articleId,
  title,
  description,
  image,
  url,
  source,
  publishedAt,
}) => {
  // One step, so two quick clicks cannot both try to create the article.
  return await SavedArticle.findOneAndUpdate(
    { userId: String(userId), articleId: String(articleId) },
    { $setOnInsert: { title, description, image, url, source, publishedAt } },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
};

export const getSavedArticles = async (userId) => {
  return await SavedArticle.find({ userId })
    .sort({ createdAt: -1 });
};

export const unsaveArticle = async (userId, articleId) => {
  return await SavedArticle.findOneAndDelete({
    userId,
    articleId,
  });
};
