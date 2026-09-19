import React, { useState, useEffect } from 'react';
import {
    getArticleId,
    sendInteraction,
    aiSummarize,
    aiExplain,
    aiKeypoints,
    aiSentiment,
    aiChat
} from '../services/api';

export default function ReaderModal({
    article,
    index,
    total,
    isOpen,
    onClose,
    onNavigate,
    isSaved,
    onSaveToggle
}) {
    const [aiOutput, setAiOutput] = useState(null);
    const [isLoadingAI, setIsLoadingAI] = useState(false);
    const [isLiked, setIsLiked] = useState(false);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [question, setQuestion] = useState('');
    const [imgError, setImgError] = useState(false);

    const articleId = getArticleId(article);

    // Reading Duration & View Tracking
    useEffect(() => {
        if (!isOpen || !articleId) return;

        // Log Intent View on modal open
        sendInteraction(articleId, 'view');
        const startTime = Date.now();

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowLeft') onNavigate(-1);
            else if (e.key === 'ArrowRight') onNavigate(1);
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            const duration = Math.round((Date.now() - startTime) / 1000);
            if (duration >= 3 && document.hasFocus()) {
                sendInteraction(articleId, 'read', duration);
            }
        };
    }, [isOpen, articleId, onClose, onNavigate]);

    // Reset internal state when article changes
    useEffect(() => {
        setAiOutput(null);
        setIsLoadingAI(false);
        setIsLiked(false);
        setIsChatOpen(false);
        setQuestion('');
        setImgError(false);
    }, [articleId]);

    if (!isOpen || !article) return null;

    const articleText = `Title:\n${article.title || ''}\n\nDescription:\n${article.description || ''}`;

    const handleAIAction = async (actionFn, interactionEvent) => {
        try {
            setIsLoadingAI(true);
            setAiOutput('Analyzing with AI...');
            const result = await actionFn(articleText);
            setAiOutput(result);
            if (interactionEvent) sendInteraction(articleId, interactionEvent);
        } catch (err) {
            setAiOutput(`**Error:** ${err.message}`);
        } finally {
            setIsLoadingAI(false);
        }
    };

    const handleChatSubmit = async (e) => {
        e.preventDefault();
        if (!question.trim()) return;

        try {
            setIsLoadingAI(true);
            setAiOutput('Thinking...');
            const answer = await aiChat(articleText, question);
            setAiOutput(answer);
            sendInteraction(articleId, 'ai_chat');
            setQuestion('');
        } catch (err) {
            setAiOutput(`**Error:** ${err.message}`);
        } finally {
            setIsLoadingAI(false);
        }
    };

    const handleLike = () => {
        setIsLiked(true);
        sendInteraction(articleId, 'like');
    };

    const handleShare = async () => {
        sendInteraction(articleId, 'share');
        if (navigator.share && article.url) {
            try {
                await navigator.share({ title: article.title, url: article.url });
            } catch (err) {}
        } else if (article.url) {
            try {
                await navigator.clipboard.writeText(article.url);
                alert('Link copied to clipboard.');
            } catch (err) {}
        }
    };

    const hasValidImage =
        article &&
        article.image &&
        typeof article.image === 'string' &&
        article.image.trim() !== '' &&
        !article.image.includes('placehold.co') &&
        !article.image.includes('placeholder') &&
        !imgError;

    return (
        <div className="reader-modal-overlay" onClick={(e) => e.target.classList.contains('reader-modal-overlay') && onClose()}>
            <button className="reader-nav-btn prev-btn" onClick={() => onNavigate(-1)} title="Previous Story (Left Arrow)">
                ‹
            </button>

            <button className="reader-nav-btn next-btn" onClick={() => onNavigate(1)} title="Next Story (Right Arrow)">
                ›
            </button>

            <div className="reader-modal-card">
                <button className="reader-close-btn" onClick={onClose} title="Close (Esc)">
                    &times;
                </button>

                <div className="reader-modal-body">
                    <div className="reader-layout">
                        {/* Left Panel: Content & Controls */}
                        <div className="reader-left-panel">
                            <div className="reader-header">
                                <span className="reader-nav-indicator">Story {index + 1} of {total}</span>
                                {typeof article.score === 'number' && (
                                    <span className="match-badge">🎯 {article.score}% Match</span>
                                )}
                            </div>

                            <div className="meta">
                                <span>{article.source || ''}</span>
                                <span>{article.publishedAt || ''}</span>
                            </div>

                            <h1 className="reader-title">{article.title}</h1>

                            {article.aiReason && (
                                <div className="xai-box">
                                    <strong>Why For You</strong>
                                    {article.aiReason}
                                </div>
                            )}

                            {hasValidImage && (
                                <div className="reader-img-wrapper">
                                    <img src={article.image} alt="news" onError={() => setImgError(true)} />
                                </div>
                            )}

                            <div className="reader-body-text">
                                <p>{article.description || 'No description available.'}</p>
                            </div>

                            {article.url && (
                                <a
                                    href={article.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="readLink reader-full-link"
                                    onClick={() => sendInteraction(articleId, 'click')}
                                >
                                    Read Full Article on Source ↗
                                </a>
                            )}

                            <div className="buttons reader-actions">
                                <button onClick={() => handleAIAction((t) => aiSummarize(t), 'ai_summary')} disabled={isLoadingAI}>
                                    Summarize
                                </button>
                                <button onClick={() => handleAIAction((t) => aiExplain(t))} disabled={isLoadingAI}>
                                    Explain
                                </button>
                                <button onClick={() => handleAIAction((t) => aiKeypoints(t))} disabled={isLoadingAI}>
                                    Key Points
                                </button>
                                <button onClick={() => handleAIAction((t) => aiSentiment(t))} disabled={isLoadingAI}>
                                    Sentiment
                                </button>
                                <button className="askBtn" onClick={() => setIsChatOpen(!isChatOpen)}>
                                    Ask AI
                                </button>
                                <button className={`likeBtn ${isLiked ? 'active' : ''}`} onClick={handleLike}>
                                    {isLiked ? '♥ Liked' : '♡ Like'}
                                </button>
                                <button className={`saveBtn ${isSaved ? 'active' : ''}`} onClick={() => onSaveToggle(article)}>
                                    {isSaved ? '★ Saved' : '☆ Save'}
                                </button>
                                <button className="shareBtn" onClick={handleShare}>
                                    ↗ Share
                                </button>
                            </div>

                            <form className={`chat-box reader-chat-drawer ${isChatOpen ? 'open' : ''}`} onSubmit={handleChatSubmit}>
                                <input
                                    className="questionInput"
                                    placeholder="Ask anything about this story..."
                                    value={question}
                                    onChange={(e) => setQuestion(e.target.value)}
                                />
                                <button type="submit" className="chatBtn" disabled={isLoadingAI}>
                                    Ask AI
                                </button>
                            </form>
                        </div>

                        {/* Right Panel: AI Output */}
                        <div className="reader-right-panel">
                            <div className="reader-ai-panel-head">
                                <h3>🤖 AI Intelligence Assistant</h3>
                                <span className="reader-ai-subtitle">Click an AI action on the left to analyze</span>
                            </div>

                            <div className="reader-ai-output">
                                {aiOutput ? (
                                    <div className="ai-output-formatted">{aiOutput}</div>
                                ) : (
                                    <p className="reader-ai-placeholder">
                                        Select <strong>Summarize</strong>, <strong>Explain</strong>, or <strong>Ask AI</strong> to see interactive AI insights grounded on this story.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
