import React, { useState, useEffect, useRef } from 'react';
import {
    getArticleId,
    sendInteraction,
    aiSummarize,
    aiExplain,
    aiKeypoints,
    aiSentiment,
    aiChat
} from '../services/api';

export default function ArticleCard({
    article,
    index,
    isSaved,
    onSaveToggle,
    onShowAI,
    currentView,
    onOpenModal
}) {

    const cardRef = useRef(null);
    const articleId = getArticleId(article);

    const [isLiked, setIsLiked] = useState(false);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [question, setQuestion] = useState('');
    const [isLoadingAI, setIsLoadingAI] = useState(false);
    const [imgError, setImgError] = useState(false);

    const hasValidImage =
        article.image &&
        typeof article.image === 'string' &&
        article.image.trim() !== '' &&
        !article.image.includes('placehold.co') &&
        !article.image.includes('placeholder') &&
        !imgError;

    // View & Read Duration Intersection Observer
    useEffect(() => {
        if (!articleId || !cardRef.current) return;

        let hasLoggedView = false;
        let readStartTime = null;

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        if (!hasLoggedView) {
                            hasLoggedView = true;
                            sendInteraction(articleId, 'view');
                        }
                        readStartTime = Date.now();
                    } else if (readStartTime) {
                        const duration = Math.round((Date.now() - readStartTime) / 1000);
                        readStartTime = null;
                        if (duration >= 5) {
                            sendInteraction(articleId, 'read', duration);
                        }
                    }
                });
            },
            { threshold: 0.5 }
        );

        observer.observe(cardRef.current);

        return () => {
            if (cardRef.current) observer.unobserve(cardRef.current);
        };
    }, [articleId]);

    const articleText = `Title:\n${article.title}\n\nDescription:\n${article.description || ''}`;

    const handleAction = async (actionFn, interactionEvent) => {
        try {
            setIsLoadingAI(true);
            const result = await actionFn(articleText);
            onShowAI(result);
            if (interactionEvent) sendInteraction(articleId, interactionEvent);
        } catch (err) {
            onShowAI(`**Error:** ${err.message}`);
        } finally {
            setIsLoadingAI(false);
        }
    };

    const handleChatSubmit = async (e) => {
        e.preventDefault();
        if (!question.trim()) return;

        try {
            setIsLoadingAI(true);
            const answer = await aiChat(articleText, question);
            onShowAI(answer);
            sendInteraction(articleId, 'ai_chat');
            setQuestion('');
        } catch (err) {
            onShowAI(`**Error:** ${err.message}`);
        } finally {
            setIsLoadingAI(false);
        }
    };

    const handleLike = async () => {
        setIsLiked(true);
        sendInteraction(articleId, 'like');
    };

    const handleShare = async () => {
        sendInteraction(articleId, 'share');

        if (navigator.share && article.url) {
            try {
                await navigator.share({
                    title: article.title,
                    url: article.url
                });
            } catch (err) {
                // Share cancelled
            }
        } else if (article.url) {
            try {
                await navigator.clipboard.writeText(article.url);
                alert('Link copied to clipboard.');
            } catch (err) {
                console.error(err);
            }
        }
    };

    const handleCardClick = (e) => {
        if (e.target.closest('button, a, input, form')) return;
        if (onOpenModal) onOpenModal(index);
    };

    const handleReadLinkClick = (e) => {
        e.stopPropagation();
        sendInteraction(articleId, 'click');
    };

    return (

        <div
            ref={cardRef}
            className={`card ${isChatOpen ? 'chat-open' : ''} ${!hasValidImage ? 'no-image' : ''}`}
            data-article-id={articleId}
            onClick={handleCardClick}
        >

            {hasValidImage && (
                <div className="card-img-wrapper">
                    <img
                        src={article.image}
                        alt="news"
                        onError={() => setImgError(true)}
                    />
                </div>
            )}

            <div className="card-content">

                {typeof article.score === 'number' && (
                    <div className="match-badge">
                        🎯 {article.score}% Semantic Match
                    </div>
                )}

                <div className="meta">
                    <span>{article.source || ''}</span>
                    <span>{article.publishedAt || ''}</span>
                </div>

                <h2>{article.title}</h2>

                {article.aiReason && (
                    <div className="xai-box">
                        <strong>Why For You</strong>
                        {article.aiReason}
                    </div>
                )}

                <p>{article.description || 'No description available.'}</p>

                {article.url && (
                    <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="readLink"
                        onClick={handleReadLinkClick}
                    >
                        Read Full Article
                    </a>
                )}

                <div className="buttons">
                    <button
                        className="summaryBtn"
                        onClick={() => handleAction((t) => aiSummarize(t), 'ai_summary')}
                        disabled={isLoadingAI}
                    >
                        Summarize
                    </button>

                    <button
                        className="explainBtn"
                        onClick={() => handleAction((t) => aiExplain(t))}
                        disabled={isLoadingAI}
                    >
                        Explain
                    </button>

                    <button
                        className="keypointsBtn"
                        onClick={() => handleAction((t) => aiKeypoints(t))}
                        disabled={isLoadingAI}
                    >
                        Key Points
                    </button>

                    <button
                        className="sentimentBtn"
                        onClick={() => handleAction((t) => aiSentiment(t))}
                        disabled={isLoadingAI}
                    >
                        Sentiment
                    </button>

                    <button
                        className="askBtn"
                        onClick={() => setIsChatOpen(!isChatOpen)}
                    >
                        Ask AI
                    </button>

                    <button
                        className={`likeBtn ${isLiked ? 'active' : ''}`}
                        onClick={handleLike}
                    >
                        {isLiked ? '♥ Liked' : '♡ Like'}
                    </button>

                    <button
                        className={`saveBtn ${isSaved ? 'active' : ''}`}
                        onClick={() => onSaveToggle(article)}
                    >
                        {isSaved ? '★ Saved' : '☆ Save'}
                    </button>

                    <button className="shareBtn" onClick={handleShare}>
                        ↗ Share
                    </button>
                </div>

                <form className="chat-box" onSubmit={handleChatSubmit}>
                    <input
                        className="questionInput"
                        placeholder="Ask about this story..."
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                    />
                    <button type="submit" className="chatBtn" disabled={isLoadingAI}>
                        Ask
                    </button>
                </form>
            </div>
        </div>
    );
}
