import { useEffect, useEffectEvent, useRef } from 'react';

// Observe the app's scrolling pane. Recheck after each page in case the pane is still underfilled.
export function PageEnd({ limit, onNext }: { limit: number; onNext: () => void }) {
  const marker = useRef<HTMLDivElement>(null);
  const advance = useEffectEvent(onNext);
  useEffect(() => {
    const element = marker.current;
    if (!element) return;
    const root = element.closest('main');
    if (!root) return;
    if (typeof IntersectionObserver === 'undefined') {
      const check = () => {
        if (element.getBoundingClientRect().top <= root.getBoundingClientRect().bottom + 280) advance();
      };
      check();
      root.addEventListener('scroll', check, { passive: true });
      window.addEventListener('resize', check);
      return () => {
        root.removeEventListener('scroll', check);
        window.removeEventListener('resize', check);
      };
    }
    let active = true;
    const observer = new IntersectionObserver(entries => {
      if (active && entries.some(entry => entry.isIntersecting)) {
        active = false;
        observer.disconnect();
        advance();
      }
    }, { root, rootMargin: '0px 0px 280px' });
    observer.observe(element);
    return () => { active = false; observer.disconnect(); };
  }, [limit]);
  return <div className="page-end" ref={marker} aria-hidden="true"/>;
}
