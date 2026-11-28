// Progressive one-time scroll reveal: content stays visible during SSR and when JS or motion is disabled
export function useScrollReveal() {
  let observer;

  onMounted(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) return;

    const targets = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!targets.length) return;

    const foldThreshold = window.innerHeight * 0.92;
    const pendingTargets = [];

    for (const el of targets) {
      const rect = el.getBoundingClientRect();
      // Keep elements already visible above the initial fold immediately shown
      if (rect.top > foldThreshold) {
        el.classList.add('reveal-ready');
        pendingTargets.push(el);
      }
    }

    if (!pendingTargets.length) return;

    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-revealed');
        entry.target.classList.remove('reveal-ready');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });

    for (const el of pendingTargets) {
      observer.observe(el);
    }
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
  });
}
