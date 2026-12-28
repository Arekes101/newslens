import { useEffect, useRef } from 'react';
import { sendInteraction } from '../services/api';

/**
 * Measures how long a story stays open, handles the reader's keyboard shortcuts and stops the page behind it from scrolling.
 */
export function useReadingTracker(articleId, isOpen, onClose, onNavigate, category) {
  // The callbacks change on every render. Keeping them here stops that from restarting the timer.
  const callbacks = useRef({});
  callbacks.current = { onClose, onNavigate };

  useEffect(() => {
    if (!isOpen || !articleId) return;

    document.body.style.overflow = 'hidden';
    const startTime = Date.now();

    const handleKeyDown = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      if (e.key === 'Escape') callbacks.current.onClose();
      else if (e.key === 'ArrowLeft') callbacks.current.onNavigate(-1);
      else if (e.key === 'ArrowRight') callbacks.current.onNavigate(1);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
      // Under half a second is a double click or a remount, not a decision to skip the story.
      const seconds = (Date.now() - startTime) / 1000;
      if (seconds >= 0.5 && document.hasFocus()) {
        sendInteraction(articleId, 'modal_dwell', Number(seconds.toFixed(1)), category);
      }
    };
  }, [isOpen, articleId, category]);
}
