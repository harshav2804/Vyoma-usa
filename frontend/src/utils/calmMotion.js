/**
 * Rests decorative animations while they are off the screen, so phones and older computers keep all their
 * power for smooth scrolling. Marks far-away parts of the page with data-away; polish.css does the rest.
 */
export function startCalmMotion() {
  if (typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  const watched = new WeakSet();
  const seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.removeAttribute('data-away');
        else entry.target.setAttribute('data-away', '');
      }),
    { rootMargin: '120px 0px' }
  );
  let timer = null;
  const scan = () => {
    timer = null;
    document.querySelectorAll('#main section, .site-footer').forEach((el) => {
      if (watched.has(el)) return;
      watched.add(el);
      seen.observe(el);
    });
  };
  const changes = new MutationObserver(() => {
    if (!timer) timer = setTimeout(scan, 200);
  });
  const main = document.getElementById('main');
  if (main) changes.observe(main, { childList: true, subtree: true });
  scan();
  return () => {
    clearTimeout(timer);
    changes.disconnect();
    seen.disconnect();
  };
}
