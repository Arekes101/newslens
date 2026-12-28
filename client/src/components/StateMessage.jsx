import React from 'react';

export default function StateMessage({ message, isError, onRetry }) {
    if (!message) return null;

    return (
        <div className={`state-message ${isError ? 'error' : ''}`}>
            <p style={{ whiteSpace: 'pre-line' }}>{message}</p>
            {onRetry && (
                <button className="retry-btn" onClick={onRetry}>
                    Try Again
                </button>
            )}
        </div>
    );
}
