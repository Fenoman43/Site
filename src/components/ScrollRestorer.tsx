import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export default function ScrollRestorer() {
  const { pathname, search } = useLocation();
  const lastKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    const key = `scroll-pos:${pathname}${search}`;
    const savedPos = sessionStorage.getItem(key);

    // Save current scroll when leaving
    const saveCurrentScroll = () => {
      if (lastKeyRef.current) {
        sessionStorage.setItem(lastKeyRef.current, window.scrollY.toString());
      }
    };

    // Restore scroll
    const restoreScroll = () => {
      if (savedPos) {
        const pos = parseInt(savedPos, 10);
        if (isNaN(pos) || pos <= 0) return;

        let attempts = 0;
        const maxAttempts = 50; // 5 seconds total

        const tryRestore = () => {
          const currentHeight = document.documentElement.scrollHeight;
          const viewportHeight = window.innerHeight;
          
          // If the page is tall enough or we've tried too many times
          if (currentHeight >= pos + viewportHeight || attempts >= maxAttempts) {
            window.scrollTo(0, pos);
            if (attempts < maxAttempts && document.documentElement.scrollHeight < pos + viewportHeight) {
              // If still not enough, try again briefly
              setTimeout(() => window.scrollTo(0, pos), 200);
            }
            return true;
          }
          
          attempts++;
          return false;
        };

        if (!tryRestore()) {
          const interval = setInterval(() => {
            if (tryRestore()) clearInterval(interval);
          }, 100);
          return () => clearInterval(interval);
        }
      } else {
        window.scrollTo(0, 0);
      }
    };

    const cleanupRestoration = restoreScroll();
    lastKeyRef.current = key;

    const handleScroll = () => {
      sessionStorage.setItem(key, window.scrollY.toString());
    };

    const handleUnload = () => {
      handleScroll();
    };

    window.addEventListener('beforeunload', handleUnload);
    
    // Throttled scroll saving
    let timeoutId: number | null = null;
    const scrollListener = () => {
      if (!timeoutId) {
        timeoutId = window.setTimeout(() => {
          handleScroll();
          timeoutId = null;
        }, 500);
      }
    };

    window.addEventListener('scroll', scrollListener);

    return () => {
      saveCurrentScroll();
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('scroll', scrollListener);
      if (cleanupRestoration) cleanupRestoration();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [pathname, search]);

  return null;
}
