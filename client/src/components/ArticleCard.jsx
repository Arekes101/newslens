import React, { useState, useEffect, useRef } from 'react';
import {
    getArticleId,
    sendInteraction
} from '../services/api';

export default function ArticleCard({
    article,
    index,
    isSaved,
    onSaveToggle,
    currentView,
    onOpenModal
}) {
    const cardRef = useRef(null);
    const articleId = getArticleId(article);

    const [isLiked, setIsLiked] = useState(false);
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

    const handleLike = (e) => {
        e.stopPropagation();
        setIsLiked(true);
        sendInteraction(articleId, 'like');
    };

    const handleSave = (e) => {
        e.stopPropagation();
        onSaveToggle(article);
    };

    const handleShare = async (e) => {
        e.stopPropagation();
        sendInteraction(articleId, 'share');

        if (navigator.share && article.url) {
            try {
                await navigator.share({
                    title: article.title,
                    url: article.url
                });
            } catch (err) {}
        } else if (article.url) {
            try {
                await navigator.clipboard.writeText(article.url);
                alert('Link copied to clipboard.');
            } catch (err) {}
        }
    };

    const handleCardClick = (e) => {
        if (e.target.closest('button, a')) return;
        if (onOpenModal) onOpenModal(index);
    };

    const handleReadLinkClick = (e) => {
        e.stopPropagation();
        sendInteraction(articleId, 'click');
    };

    return (
        <div
            ref={cardRef}
            className={`card ${!hasValidImage ? 'no-image' : ''}`}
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
                        {article.score}% Match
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
                        className={`likeBtn ${isLiked ? 'active' : ''}`}
                        onClick={handleLike}
                    >
                        {isLiked ? '♥ Liked' : '♡ Like'}
                    </button>

                    <button
                        className={`saveBtn ${isSaved ? 'active' : ''}`}
                        onClick={handleSave}
                    >
                        {isSaved ? '★ Saved' : '☆ Save'}
                    </button>

                    <button className="shareBtn" onClick={handleShare}>
                        ↗ Share
                    </button>
                </div>
            </div>
        </div>
    );
}

