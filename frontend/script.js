const BASE_URL = (window.location.origin && window.location.origin.startsWith("http"))
    ? window.location.origin + "/api"
    : "http://localhost:5000/api";

const USER_ID = "demo-user";

const newsContainer = document.getElementById("newsContainer");
const loader = document.getElementById("loader");

const aiResponse = document.getElementById("aiResponse");
const aiOutput = document.getElementById("aiOutput");
const aiCloseBtn = document.getElementById("aiCloseBtn");

if (aiCloseBtn) {
    aiCloseBtn.addEventListener("click", () => {
        aiResponse.classList.add("hidden");
    });
}

const searchInput = document.getElementById("searchInput");
const categorySelect = document.getElementById("categorySelect");
const countrySelect = document.getElementById("countrySelect");
const languageSelect = document.getElementById("languageSelect");

const loadNewsBtn = document.getElementById("loadNewsBtn");
const searchBtn = document.getElementById("searchBtn");
const dailyBriefBtn = document.getElementById("dailyBriefBtn");

const controlsSection = document.getElementById("controlsSection");

const latestTabBtn = document.getElementById("latestTabBtn");
const forYouTabBtn = document.getElementById("forYouTabBtn");
const savedTabBtn = document.getElementById("savedTabBtn");
const refreshBtn = document.getElementById("refreshBtn");
const savedState = document.getElementById("savedState");
const forYouState = document.getElementById("forYouState");

let articles = [];
let recommendations = [];
let savedArticles = [];
let savedArticleIds = new Set();

let currentLatestUrl = `${BASE_URL}/news`;
let hasLoadedLatest = false;
let hasLoadedForYou = false;
let hasLoadedSaved = false;

let currentView = "latest"; // "latest" | "forYou" | "saved"

/* ------------------------
   HELPERS
-------------------------*/

function showLoader() {
    loader.classList.remove("hidden");
}

function hideLoader() {
    loader.classList.add("hidden");
}

function formatMarkdown(text) {
    if (!text) return "";

    let content = text;

    if (typeof text === "string" && (text.trim().startsWith("{") || text.trim().startsWith("["))) {
        try {
            const parsed = JSON.parse(text);
            if (parsed.summary && Array.isArray(parsed.summary)) content = parsed.summary.map(s => `* ${s}`).join("\n");
            else if (parsed.keypoints && Array.isArray(parsed.keypoints)) content = parsed.keypoints.map(k => `* ${k}`).join("\n");
            else if (parsed.explanation) content = parsed.explanation;
            else if (parsed.sentiment) content = `**Sentiment:** ${parsed.sentiment}\n\n**Reason:** ${parsed.reason || ""}`;
            else if (parsed.answer) content = parsed.answer;
            else if (parsed.brief) content = parsed.brief;
        } catch (e) {
            // Keep original string
        }
    }

    let html = content
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/^###### (.*$)/gim, '<h6>$1</h6>')
        .replace(/^##### (.*$)/gim, '<h5>$1</h5>')
        .replace(/^#### (.*$)/gim, '<h4>$1</h4>')
        .replace(/^### (.*$)/gim, '<h3>$1</h3>')
        .replace(/^## (.*$)/gim, '<h2>$1</h2>')
        .replace(/^# (.*$)/gim, '<h1>$1</h1>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/__(.*?)__/g, '<strong>$1</strong>')
        .replace(/^\s*[\*\-•]\s+(.*$)/gim, '<li>$1</li>')
        .replace(/^\s*\*+\s*$/gim, '')
        .replace(/([a-zA-Z0-9.,!?])\*/g, '$1')
        .replace(/\n\n+/g, '<br><br>')
        .replace(/\n/g, '<br>');

    return html.replace(/(<li>.*?<\/li>(?:<br>)?)+/gms, (match) => {
        return `<ul>${match.replace(/<br>/g, '')}</ul>`;
    });
}

function showAI(text, targetElement) {
    const formatted = formatMarkdown(text);
    if (targetElement) {
        targetElement.innerHTML = formatted;
    } else {
        aiResponse.classList.remove("hidden");
        aiOutput.innerHTML = formatted;
    }
}

function getArticleId(article) {
    return (
        article.articleId ||
        article.id ||
        article._id ||
        article.url ||
        article.title ||
        null
    );
}

function setActiveTab(view) {
    currentView = view;

    latestTabBtn.classList.toggle("active", view === "latest");
    if (forYouTabBtn) forYouTabBtn.classList.toggle("active", view === "forYou");
    savedTabBtn.classList.toggle("active", view === "saved");

    controlsSection.classList.toggle("hidden", view !== "latest");

    if (view !== "saved") hideSavedState();
    if (view !== "forYou") hideForYouState();
}

function showForYouState(html, isError) {
    if (!forYouState) return;
    forYouState.innerHTML = html;
    forYouState.classList.remove("hidden");
    forYouState.classList.toggle("error", !!isError);
    newsContainer.innerHTML = "";
}

function hideForYouState() {
    if (!forYouState) return;
    forYouState.innerHTML = "";
    forYouState.classList.add("hidden");
}

/* ------------------------
   INTERACTION TRACKING
-------------------------*/

async function sendInteraction(articleId, event, duration) {
    if (!articleId) return;

    const body = { userId: USER_ID, articleId, event };

    if (typeof duration === "number") {
        body.duration = duration;
    }

    try {
        await fetch(`${BASE_URL}/interactions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
    } catch (err) {
        console.log("interaction failed:", err);
    }
}

/* ------------------------
   IMMERSIVE READER MODAL & INTENT METRICS
-------------------------*/

let activeModalIndex = -1;
let activeModalArticle = null;
let activeModalStartTime = null;

const readerModal = document.getElementById("readerModal");
const readerModalCard = document.getElementById("readerModalCard");
const readerModalBody = document.getElementById("readerModalBody");
const readerCloseBtn = document.getElementById("readerCloseBtn");
const readerPrevBtn = document.getElementById("readerPrevBtn");
const readerNextBtn = document.getElementById("readerNextBtn");

function getCurrentActiveArticles() {
    if (currentView === "forYou") return recommendations;
    if (currentView === "saved") return savedArticles;
    return articles;
}

function flushReadingDuration() {
    if (activeModalArticle && activeModalStartTime) {
        const duration = Math.round((Date.now() - activeModalStartTime) / 1000);
        const articleId = getArticleId(activeModalArticle);
        if (articleId && duration >= 3 && document.hasFocus()) {
            sendInteraction(articleId, "read", duration);
        }
    }
    activeModalStartTime = null;
}

function closeReaderModal() {
    flushReadingDuration();
    if (readerModal) {
        readerModal.classList.add("hidden");
        document.body.style.overflow = "";
    }
    activeModalIndex = -1;
    activeModalArticle = null;
}

function openReaderModal(index) {
    const list = getCurrentActiveArticles();
    if (!list || index < 0 || index >= list.length) return;

    flushReadingDuration(); // Flush duration of previous open card

    activeModalIndex = index;
    activeModalArticle = list[index];
    activeModalStartTime = Date.now();

    const articleId = getArticleId(activeModalArticle);
    if (articleId) {
        sendInteraction(articleId, "view");
    }

    renderReaderModalContent(activeModalArticle, index, list.length);

    if (readerModal) {
        readerModal.classList.remove("hidden");
        document.body.style.overflow = "hidden";
    }
}

function navigateReaderModal(direction) {
    const list = getCurrentActiveArticles();
    if (!list || list.length === 0) return;
    let nextIndex = activeModalIndex + direction;
    if (nextIndex < 0) nextIndex = list.length - 1;
    if (nextIndex >= list.length) nextIndex = 0;
    openReaderModal(nextIndex);
}

if (readerCloseBtn) readerCloseBtn.addEventListener("click", closeReaderModal);
if (readerPrevBtn) readerPrevBtn.addEventListener("click", () => navigateReaderModal(-1));
if (readerNextBtn) readerNextBtn.addEventListener("click", () => navigateReaderModal(1));

if (readerModal) {
    readerModal.addEventListener("click", (e) => {
        if (e.target === readerModal) {
            closeReaderModal();
        }
    });
}

document.addEventListener("keydown", (e) => {
    if (!readerModal || readerModal.classList.contains("hidden")) return;
    if (e.key === "Escape") closeReaderModal();
    else if (e.key === "ArrowLeft") navigateReaderModal(-1);
    else if (e.key === "ArrowRight") navigateReaderModal(1);
});

/* ------------------------
   AI ENDPOINTS
-------------------------*/

async function summarize(text, articleId, targetEl) {
    showAI("Generating summary...", targetEl);
    try {
        const res = await fetch(`${BASE_URL}/ai/summarize`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text })
        });
        const data = await res.json();
        showAI(data.summary, targetEl);
        sendInteraction(articleId, "ai_summary");
    } catch (err) {
        showAI(`Error generating summary: ${err.message}`, targetEl);
    }
}

async function explain(text, targetEl) {
    showAI("Generating explanation...", targetEl);
    try {
        const res = await fetch(`${BASE_URL}/ai/explain`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text })
        });
        const data = await res.json();
        showAI(data.explanation, targetEl);
    } catch (err) {
        showAI(`Error generating explanation: ${err.message}`, targetEl);
    }
}

async function keypoints(text, targetEl) {
    showAI("Extracting key points...", targetEl);
    try {
        const res = await fetch(`${BASE_URL}/ai/keypoints`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text })
        });
        const data = await res.json();
        showAI(data.keypoints, targetEl);
    } catch (err) {
        showAI(`Error extracting key points: ${err.message}`, targetEl);
    }
}

async function sentiment(text, targetEl) {
    showAI("Analyzing sentiment...", targetEl);
    try {
        const res = await fetch(`${BASE_URL}/ai/sentiment`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text })
        });
        const data = await res.json();
        showAI(data.sentiment, targetEl);
    } catch (err) {
        showAI(`Error analyzing sentiment: ${err.message}`, targetEl);
    }
}

async function chat(text, question, articleId, targetEl) {
    showAI("Thinking...", targetEl);
    try {
        const res = await fetch(`${BASE_URL}/ai/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, question })
        });
        const data = await res.json();
        showAI(data.answer, targetEl);
        sendInteraction(articleId, "ai_chat");
    } catch (err) {
        showAI(`Error: ${err.message}`, targetEl);
    }
}

async function dailyBrief() {
    let currentArticles = articles;
    if (currentView === "saved" && savedArticles.length > 0) {
        currentArticles = savedArticles;
    } else if (currentArticles.length === 0) {
        currentArticles = savedArticles;
    }

    if (!currentArticles || currentArticles.length === 0) {
        alert("Load some news first.");
        return;
    }

    const res = await fetch(`${BASE_URL}/ai/daily-brief`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articles: currentArticles })
    });

    const data = await res.json();
    showAI(data.brief);
}

/* ------------------------
   NEWS FETCH
-------------------------*/

async function fetchNews(url, opts) {
    opts = opts || {};
    const isBackgroundRefresh = !!(opts.forceRefresh && articles.length > 0);

    currentLatestUrl = url;

    if (!isBackgroundRefresh) {
        showLoader();
        hideSavedState();
        newsContainer.innerHTML = "";
    } else {
        if (refreshBtn) refreshBtn.classList.add("refreshing");
    }

    try {
        const res = await fetch(url);

        if (!res.ok) {
            throw new Error(`Status ${res.status}`);
        }

        const data = await res.json();
        articles = data.articles || [];
        hasLoadedLatest = true;
        renderNews();

    } catch (err) {
        console.error("fetchNews failed:", err);
        if (!isBackgroundRefresh) {
            newsContainer.innerHTML = `
                <div class='empty-state'>
                    <p>Failed to fetch news (${err.message || "Network Error"}).</p>
                    <p style="font-size: 0.85rem; color: #666; margin-top: 6px;">Make sure your server is running on port 5000 ('npm start' in the server folder).</p>
                    <button class="retry-btn" id="newsRetryBtn" style="margin-top: 12px;">Try Again</button>
                </div>
            `;
            const retryBtn = document.getElementById("newsRetryBtn");
            if (retryBtn) {
                retryBtn.addEventListener("click", () => fetchNews(url));
            }
        }
    } finally {
        hideLoader();
        if (refreshBtn) refreshBtn.classList.remove("refreshing");
    }
}

/* ------------------------
   RENDER READER MODAL CONTENT
-------------------------*/

function renderReaderModalContent(article, index, total) {
    const articleId = getArticleId(article);

    const hasValidImage = article.image &&
        typeof article.image === "string" &&
        article.image.trim() !== "" &&
        !article.image.includes("placehold.co") &&
        !article.image.includes("placeholder");

    const imageHtml = hasValidImage
        ? `<div class="reader-img-wrapper"><img src="${article.image}" alt="news" onerror="this.closest('.reader-img-wrapper').style.display='none';"></div>`
        : "";

    const isSaved = savedArticleIds.has(articleId);

    readerModalBody.innerHTML = `
        <div class="reader-layout">
            <div class="reader-left-panel">
                <div class="reader-header">
                    <span class="reader-nav-indicator">Story ${index + 1} of ${total}</span>
                    ${typeof article.score === "number" ? `<span class="match-badge">🎯 ${article.score}% Match</span>` : ""}
                </div>

                <div class="meta">
                    <span>${article.source || ""}</span>
                    <span>${article.publishedAt || ""}</span>
                </div>

                <h1 class="reader-title">${article.title}</h1>

                ${article.aiReason ? `<div class="xai-box"><strong>Why For You</strong>${article.aiReason}</div>` : ""}

                ${imageHtml}

                <div class="reader-body-text">
                    <p>${article.description || "No description available."}</p>
                </div>

                ${article.url ? `<a href="${article.url}" target="_blank" class="readLink reader-full-link">Read Full Article on Source ↗</a>` : ""}

                <div class="buttons reader-actions">
                    <button class="readerSummaryBtn">Summarize</button>
                    <button class="readerExplainBtn">Explain</button>
                    <button class="readerKeypointsBtn">Key Points</button>
                    <button class="readerSentimentBtn">Sentiment</button>
                    <button class="readerAskBtn">Ask AI</button>
                    <button class="readerLikeBtn ${savedArticleIds.has(articleId) ? 'active' : ''}">♡ Like</button>
                    <button class="readerSaveBtn ${isSaved ? 'active' : ''}">${isSaved ? '★ Saved' : '☆ Save'}</button>
                    <button class="readerShareBtn">↗ Share</button>
                </div>

                <div class="chat-box reader-chat-drawer">
                    <input class="readerQuestionInput" placeholder="Ask anything about this story...">
                    <button class="readerChatSubmitBtn">Ask AI</button>
                </div>
            </div>

            <div class="reader-right-panel">
                <div class="reader-ai-panel-head">
                    <h3>🤖 AI Intelligence Assistant</h3>
                    <span class="reader-ai-subtitle">Click an AI action on the left to analyze</span>
                </div>
                <div id="readerAiOutput" class="reader-ai-output">
                    <p class="reader-ai-placeholder">Select <strong>Summarize</strong>, <strong>Explain</strong>, or <strong>Ask AI</strong> to see interactive AI insights grounded on this story.</p>
                </div>
            </div>
        </div>
    `;

    const targetAiOutput = readerModalBody.querySelector("#readerAiOutput");
    const text = `Title:\n${article.title}\n\nDescription:\n${article.description || ""}`;

    readerModalBody.querySelector(".readerSummaryBtn").addEventListener("click", () => summarize(text, articleId, targetAiOutput));
    readerModalBody.querySelector(".readerExplainBtn").addEventListener("click", () => explain(text, targetAiOutput));
    readerModalBody.querySelector(".readerKeypointsBtn").addEventListener("click", () => keypoints(text, targetAiOutput));
    readerModalBody.querySelector(".readerSentimentBtn").addEventListener("click", () => sentiment(text, targetAiOutput));

    const askBtn = readerModalBody.querySelector(".readerAskBtn");
    const chatDrawer = readerModalBody.querySelector(".reader-chat-drawer");
    const questionInput = readerModalBody.querySelector(".readerQuestionInput");

    askBtn.addEventListener("click", () => {
        chatDrawer.classList.toggle("open");
        if (chatDrawer.classList.contains("open")) {
            questionInput.focus();
        }
    });

    readerModalBody.querySelector(".readerChatSubmitBtn").addEventListener("click", () => {
        const q = questionInput.value.trim();
        if (!q) return;
        chat(text, q, articleId, targetAiOutput);
    });

    const likeBtn = readerModalBody.querySelector(".readerLikeBtn");
    likeBtn.addEventListener("click", async () => {
        await sendInteraction(articleId, "like");
        likeBtn.classList.add("active");
        likeBtn.textContent = "♥ Liked";
    });

    const saveBtn = readerModalBody.querySelector(".readerSaveBtn");
    saveBtn.addEventListener("click", async () => {
        const currentlySaved = savedArticleIds.has(articleId);
        if (currentlySaved) {
            await removeArticleFromDB(articleId);
            saveBtn.classList.remove("active");
            saveBtn.textContent = "☆ Save";
        } else {
            await saveArticleToDB(article);
            saveBtn.classList.add("active");
            saveBtn.textContent = "★ Saved";
        }
    });

    const shareBtn = readerModalBody.querySelector(".readerShareBtn");
    shareBtn.addEventListener("click", async () => {
        sendInteraction(articleId, "share");
        if (navigator.share && article.url) {
            try {
                await navigator.share({ title: article.title, url: article.url });
            } catch (err) {}
        } else if (article.url) {
            try {
                await navigator.clipboard.writeText(article.url);
                alert("Link copied to clipboard.");
            } catch (err) {}
        }
    });

    if (article.url) {
        readerModalBody.querySelector(".readLink").addEventListener("click", () => {
            sendInteraction(articleId, "click");
        });
    }
}

/* ------------------------
   CARD BUILDING
-------------------------*/

function buildCard(article, index) {
    const card = document.createElement("div");
    card.className = "card";

    const articleId = getArticleId(article);

    if (articleId) {
        card.dataset.articleId = articleId;
    }

    const hasValidImage = article.image &&
        typeof article.image === "string" &&
        article.image.trim() !== "" &&
        !article.image.includes("placehold.co") &&
        !article.image.includes("placeholder");

    if (!hasValidImage) {
        card.classList.add("no-image");
    }

    const imageHtml = hasValidImage
        ? `<div class="card-img-wrapper"><img src="${article.image}" alt="news" onerror="this.onerror=null; this.closest('.card-img-wrapper').style.display='none'; this.closest('.card').classList.add('no-image');"></div>`
        : "";

    const hasUrl = !!article.url;

    const matchBadgeHtml = typeof article.score === "number"
        ? `<div class="match-badge">🎯 ${article.score}% Semantic Match</div>`
        : "";

    const xaiBoxHtml = article.aiReason
        ? `<div class="xai-box"><strong>Why For You</strong>${article.aiReason}</div>`
        : "";

    card.innerHTML = `
        ${imageHtml}
        <div class="card-content">
            ${matchBadgeHtml}
            <div class="meta">
                <span>${article.source ?? ""}</span>
                <span>${article.publishedAt ?? ""}</span>
            </div>
            <h2>${article.title}</h2>
            ${xaiBoxHtml}
            <p>${article.description ?? "No description available."}</p>
            ${hasUrl ? `<a href="${article.url}" target="_blank" class="readLink">Read Full Article</a>` : ""}
            <div class="buttons">
                <button class="summaryBtn">Summarize</button>
                <button class="explainBtn">Explain</button>
                <button class="keypointsBtn">Key Points</button>
                <button class="sentimentBtn">Sentiment</button>
                <button class="askBtn">Ask AI</button>
                <button class="likeBtn">♡ Like</button>
                <button class="saveBtn">☆ Save</button>
                <button class="shareBtn">↗ Share</button>
            </div>
            <div class="chat-box">
                <input class="questionInput" placeholder="Ask about this story...">
                <button class="chatBtn">Ask</button>
            </div>
        </div>
    `;

    const text = `Title:\n${article.title}\n\nDescription:\n${article.description ?? ""}`;

    // Card click opens Immersive Reader View
    card.addEventListener("click", (e) => {
        if (e.target.closest("button, a, input")) return;
        openReaderModal(index);
    });

    card.querySelector(".summaryBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        summarize(text, articleId);
    });

    card.querySelector(".explainBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        explain(text);
    });

    card.querySelector(".keypointsBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        keypoints(text);
    });

    card.querySelector(".sentimentBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        sentiment(text);
    });

    card.querySelector(".chatBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        const question = card.querySelector(".questionInput").value;
        if (!question) {
            alert("Enter a question.");
            return;
        }
        chat(text, question, articleId);
    });

    card.querySelector(".askBtn").addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = card.classList.toggle("chat-open");
        if (isOpen) {
            card.querySelector(".questionInput").focus();
        }
    });

    card.querySelector(".likeBtn").addEventListener("click", async (e) => {
        e.stopPropagation();
        const btn = e.currentTarget;
        await sendInteraction(articleId, "like");
        btn.classList.add("active");
        btn.textContent = "♥ Liked";
    });

    const isInitiallySaved = savedArticleIds.has(articleId);
    const saveBtn = card.querySelector(".saveBtn");
    if (isInitiallySaved) {
        saveBtn.classList.add("active");
        saveBtn.textContent = "★ Saved";
    }

    saveBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const btn = e.currentTarget;
        const currentlySaved = savedArticleIds.has(articleId);

        if (currentlySaved) {
            await removeArticleFromDB(articleId);
            btn.classList.remove("active");
            btn.textContent = "☆ Save";

            if (currentView === "saved") {
                card.remove();
                savedArticles = savedArticles.filter(a => (a.articleId || a.id || a.url || a._id) !== articleId);
                if (savedArticles.length === 0) {
                    showSavedState("You haven't saved any articles yet.<br>Click Save on any article card to bookmark it here.");
                }
            }
        } else {
            await saveArticleToDB(article);
            btn.classList.add("active");
            btn.textContent = "★ Saved";
        }
    });

    card.querySelector(".shareBtn").addEventListener("click", async (e) => {
        e.stopPropagation();
        sendInteraction(articleId, "share");
        if (navigator.share && hasUrl) {
            try {
                await navigator.share({ title: article.title, url: article.url });
            } catch (err) {}
        } else if (hasUrl) {
            try {
                await navigator.clipboard.writeText(article.url);
                alert("Link copied to clipboard.");
            } catch (err) {}
        }
    });

    if (hasUrl) {
        card.querySelector(".readLink").addEventListener("click", (e) => {
            e.stopPropagation();
            sendInteraction(articleId, "click");
        });
    }

    return card;
}

/* ------------------------
   RENDER: LATEST NEWS
-------------------------*/

function renderNews() {
    hideSavedState();
    newsContainer.innerHTML = "";

    if (articles.length === 0) {
        newsContainer.innerHTML = "<p class='empty-state'>No news found</p>";
        return;
    }

    articles.forEach((article, idx) => {
        const card = buildCard(article, idx);
        newsContainer.appendChild(card);
    });
}

/* ------------------------
   TAB SWITCHING & EVENT LISTENERS
-------------------------*/

async function fetchSavedArticlesList() {
    try {
        const res = await fetch(`${BASE_URL}/saved/${USER_ID}`);
        if (!res.ok) return [];
        const data = await res.json();
        const list = data.articles || [];
        savedArticles = list;
        savedArticleIds = new Set(list.map(a => a.articleId));
        return list;
    } catch (err) {
        console.error("fetchSavedArticlesList error:", err);
        return [];
    }
}

async function saveArticleToDB(article) {
    const articleId = getArticleId(article);
    if (!articleId) return;

    try {
        await fetch(`${BASE_URL}/saved`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                userId: USER_ID,
                articleId: articleId,
                title: article.title || "Untitled",
                description: article.description || "",
                image: article.image || "",
                url: article.url || "",
                source: article.source || "",
                publishedAt: article.publishedAt || ""
            })
        });
        savedArticleIds.add(articleId);
        sendInteraction(articleId, "save");
    } catch (err) {
        console.error("saveArticleToDB error:", err);
    }
}

async function removeArticleFromDB(articleId) {
    if (!articleId) return;
    try {
        await fetch(`${BASE_URL}/saved/${USER_ID}/${encodeURIComponent(articleId)}`, {
            method: "DELETE"
        });
        savedArticleIds.delete(articleId);
    } catch (err) {
        console.error("removeArticleFromDB error:", err);
    }
}

function showSavedState(html, isError) {
    if (!savedState) return;
    savedState.innerHTML = html;
    savedState.classList.remove("hidden");
    savedState.classList.toggle("error", !!isError);
    newsContainer.innerHTML = "";
}

function hideSavedState() {
    if (!savedState) return;
    savedState.innerHTML = "";
    savedState.classList.add("hidden");
}

function renderSaved() {
    hideSavedState();
    newsContainer.innerHTML = "";

    if (savedArticles.length === 0) {
        showSavedState("You haven't saved any articles yet.<br>Click Save on any article card to bookmark it here.");
        return;
    }

    savedArticles.forEach((article, idx) => {
        const card = buildCard(article, idx);
        newsContainer.appendChild(card);
    });
}

function renderForYou() {
    hideForYouState();
    newsContainer.innerHTML = "";

    if (recommendations.length === 0) {
        showForYouState("No recommendations yet.");
        return;
    }

    recommendations.forEach((article, idx) => {
        const card = buildCard(article, idx);
        newsContainer.appendChild(card);
    });
}

async function loadForYouFeed(forceRefresh = false) {
    setActiveTab("forYou");

    if (hasLoadedForYou && !forceRefresh && recommendations.length > 0) {
        renderForYou();
        return;
    }

    showLoader();
    hideForYouState();
    newsContainer.innerHTML = "";

    try {
        const res = await fetch(`${BASE_URL}/recommendations/${USER_ID}`);
        if (!res.ok) throw new Error(`Status ${res.status}`);
        const data = await res.json();
        recommendations = data.recommendations || [];
        hasLoadedForYou = true;
        renderForYou();
    } catch (err) {
        console.error("loadForYouFeed error:", err);
        showForYouState(`Failed to load recommendations: ${err.message}`, true);
    } finally {
        hideLoader();
    }
}

async function loadSavedTab() {
    setActiveTab("saved");
    showLoader();

    try {
        await fetchSavedArticlesList();
        hasLoadedSaved = true;
        renderSaved();
    } catch (err) {
        showSavedState(`Failed to load saved articles: ${err.message}`, true);
    } finally {
        hideLoader();
    }
}

/* ------------------------
   INIT LISTENERS
-------------------------*/

if (latestTabBtn) {
    latestTabBtn.addEventListener("click", () => {
        setActiveTab("latest");
        if (!hasLoadedLatest) fetchNews(currentLatestUrl);
        else renderNews();
    });
}

if (forYouTabBtn) {
    forYouTabBtn.addEventListener("click", () => loadForYouFeed(false));
}

if (savedTabBtn) {
    savedTabBtn.addEventListener("click", () => loadSavedTab());
}

if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
        if (currentView === "latest") fetchNews(currentLatestUrl, { forceRefresh: true });
        else if (currentView === "forYou") loadForYouFeed(true);
        else if (currentView === "saved") loadSavedTab();
    });
}

if (loadNewsBtn) {
    loadNewsBtn.addEventListener("click", () => {
        const category = categorySelect.value;
        const country = countrySelect.value;
        const language = languageSelect.value;

        let url = `${BASE_URL}/news`;
        if (category) url = `${BASE_URL}/news/category/${category}`;
        else if (country) url = `${BASE_URL}/news/country/${country}`;
        else if (language) url = `${BASE_URL}/news/language/${language}`;

        fetchNews(url);
    });
}

if (searchBtn) {
    searchBtn.addEventListener("click", () => {
        const query = searchInput.value.trim();
        if (!query) return;
        fetchNews(`${BASE_URL}/news/search?q=${encodeURIComponent(query)}`);
    });
}

if (searchInput) {
    searchInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            const query = searchInput.value.trim();
            if (!query) return;
            fetchNews(`${BASE_URL}/news/search?q=${encodeURIComponent(query)}`);
        }
    });
}

if (dailyBriefBtn) {
    dailyBriefBtn.addEventListener("click", dailyBrief);
}

// Initial fetch
fetchSavedArticlesList().then(() => {
    fetchNews(currentLatestUrl);
});