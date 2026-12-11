import { memo, useEffect, useState } from 'react';
import Logo from '../common/Logo';
import Icon from '../common/Icon';
import Navbar from './Navbar';
import { NAV_ITEMS } from '../../utils/constants';

// On phones and tablets (< 960px) the top bar is only shown when the page is
// scrolled fully to the top. As soon as the visitor scrolls down it slides away,
// and it slides back in once they return to the very top of the page.
// The hide/show itself is done in CSS (styles/mobile.css), so desktop is unaffected.
const TOP_THRESHOLD = 8; // px from the top that still counts as "fully up"

function Header({ activePath }) {
  const [scrolled, setScrolled] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [open, setOpen] = useState(false);
  const active = activePath || window.location.pathname.replace(/\/$/, '') || '/';

  // Close mobile menu automatically whenever the route changes
  useEffect(() => {
    setOpen(false);
  }, [active]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY || window.pageYOffset || 0;
      setScrolled(y > 24);
      setAtTop(y <= TOP_THRESHOLD);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onResize = () => window.innerWidth >= 960 && setOpen(false);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    document.body.classList.add('no-scroll');
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.body.classList.remove('no-scroll');
    };
  }, [open]);

  const showBackToTop = !atTop && !open;

  return (
    <>
      <header
        className={`site-header ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}
      >
        <div className="container site-header__inner">
          <a href="/" className="site-header__brand" aria-label="Vyoma USA home">
            <Logo width={132} transparent />
          </a>

          <button
            type="button"
            className="site-header__toggle"
            aria-expanded={open}
            aria-controls="primary-nav"
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'close' : 'menu'} />
            <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          </button>

          <Navbar items={NAV_ITEMS} active={active} onNavigate={() => setOpen(false)} />
        </div>
      </header>
      {open && <div className="site-header__backdrop" aria-hidden="true" onClick={() => setOpen(false)} />}
      <button
        type="button"
        className={`back-to-top ${showBackToTop ? 'is-visible' : ''}`}
        aria-label="Back to top"
        tabIndex={showBackToTop ? 0 : -1}
        onClick={() => {
          const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        }}
      >
        <Icon name="up" size={20} />
      </button>
    </>
  );
}

export default memo(Header);
