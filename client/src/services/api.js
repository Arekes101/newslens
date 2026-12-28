const BASE_URL = '/api';

/** Each browser gets its own reader ID, so readers do not share one profile. */
function readerId() {
    let id = localStorage.getItem('newslens-reader');
    if (!id) {
        id = `reader-${Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
        localStorage.setItem('newslens-reader', id);
    }
    return id;
}

export const USER_ID = readerId();

/** Sends a request and turns an error reply into an error with the server's message. */
async function request(path, options) {
    const res = await fetch(BASE_URL + path, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Server status ${res.status}`);
    return data;
}

const post = (path, body) =>
    request(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });

/**
 * Fetch latest news articles with optional filters
 */
export async function fetchNews({ search = '', category = '', country = '', language = '' } = {}, page = '') {
    const query = new URLSearchParams({ ...(search && { q: search }), ...(page && { page }) });
    let path = '/news';
    if (search) path = '/news/search';
    else if (category) path = `/news/category/${encodeURIComponent(category)}`;
    else if (country) path = `/news/country/${encodeURIComponent(country)}`;
    else if (language) path = `/news/language/${encodeURIComponent(language)}`;

    const data = await request(`${path}?${query}`);
    return { articles: data.articles || [], nextPage: data.nextPage || null };
}

/**
 * Fetch personalized recommendations for user
 */
export async function fetchRecommendations() {
    return (await request(`/recommendations/${USER_ID}`)).articles || [];
}

/**
 * Fetch saved articles for user
 */
export async function fetchSavedArticles() {
    return (await request(`/saved/${USER_ID}`)).articles || [];
}

/**
 * Save an article to database
 */
export async function saveArticle(article) {
    const articleId = getArticleId(article);
    if (!articleId) return;

    await post('/saved', {
        userId: USER_ID,
        articleId,
        title: article.title || 'Untitled',
        description: article.description || '',
        image: article.image || '',
        url: article.url || '',
        source: article.source || '',
        publishedAt: article.publishedAt || ''
    });
}

/**
 * Remove an article from saved list
 */
export async function removeSavedArticle(articleId) {
    if (!articleId) return;
    await request(`/saved/${USER_ID}/${encodeURIComponent(articleId)}`, { method: 'DELETE' });
}

/**
 * Log user interaction event (view, read, save, like, share, click, ai_summary, etc.)
 */
export async function sendInteraction(articleId, event, duration, category) {
    if (!articleId) return;
    const body = { userId: USER_ID, articleId, event };
    if (typeof duration === 'number') body.duration = duration;
    if (category) body.category = category;

    try {
        await post('/interactions', body);
    } catch (err) {
        console.warn('Interaction logging warning:', err);
    }
}


/**
 * AI Action Endpoints
 */
export const aiSummarize = async (text) => (await post('/ai/summarize', { text })).summary;
export const aiExplain = async (text) => (await post('/ai/explain', { text })).explanation;
export const aiKeypoints = async (text) => (await post('/ai/keypoints', { text })).keypoints;
export const aiSentiment = async (text) => (await post('/ai/sentiment', { text })).sentiment;
export const aiChat = async (text, question) => (await post('/ai/chat', { text, question })).answer;
export const aiDailyBrief = async (articles) =>
    (await post('/ai/daily-brief', {
        articles: articles.slice(0, 30).map(({ title, description }) => ({ title, description }))
    })).brief;

/**
 * Helper to extract unique Article ID
 */
export function getArticleId(article) {
    if (!article) return null;
    return article.articleId || article.id || article._id || article.url || article.title || null;
}

