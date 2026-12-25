// Progressive one-time scroll reveal: content stays visible during SSR and when JS or motion is disabled
export function useScrollReveal() {
  let observer = null;

  function scan() {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targets = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!targets.length) return;

    if (prefersReduced || !('IntersectionObserver' in window)) {
      for (const el of targets) {
        el.classList.remove('reveal-ready');
        el.classList.add('is-revealed');
      }
      return;
    }

    if (!observer) {
      observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-revealed');
          entry.target.classList.remove('reveal-ready');
          observer.unobserve(entry.target);
        }
      }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    }

    const foldThreshold = window.innerHeight * 0.92;
    for (const el of targets) {
      if (el.classList.contains('is-revealed')) continue;
      const rect = el.getBoundingClientRect();
      // Keep elements above or already past the fold immediately visible
      if (rect.top <= foldThreshold || rect.bottom <= 0) {
        el.classList.remove('reveal-ready');
        el.classList.add('is-revealed');
      } else if (!el.classList.contains('reveal-ready')) {
        el.classList.add('reveal-ready');
        observer.observe(el);
      }
    }
  }

  onMounted(() => {
    scan();
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });

  return {
    refresh: () => nextTick(scan),
  };
}
