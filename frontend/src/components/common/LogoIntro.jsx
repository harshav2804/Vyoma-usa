import { useEffect, useState } from 'react';
import Logo from './Logo';

const INTRO_SEEN_KEY = 'vyoma_usa_intro_seen';

function shouldPlayIntro() {
  if (typeof window === 'undefined') return false;
  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return false;

  try {
    // If navigating internally between pages in the same session, skip intro
    if (window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1') {
      return false;
    }
    // Also skip if referrer is already our own site (e.g. opened internal link in new tab)
    if (document.referrer && document.referrer.startsWith(window.location.origin)) {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
      return false;
    }
  } catch {
    // ignore storage access issues
  }
  return true;
}

export default function LogoIntro() {
  const [phase, setPhase] = useState(() => (shouldPlayIntro() ? 'enter' : 'done'));

  useEffect(() => {
    if (phase === 'done') return undefined;

    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // ignore
    }

    document.body.classList.add('no-scroll');

    // Snappy, refined intro (750ms hold -> smooth 400ms fade out, zero perceived lag)
    const exitTimer = setTimeout(() => {
      setPhase('exit');
      document.body.classList.remove('no-scroll');
    }, 750);

    const doneTimer = setTimeout(() => {
      setPhase('done');
    }, 1200);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
      document.body.classList.remove('no-scroll');
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      className={`vy-intro${phase === 'exit' ? ' is-exiting' : ''}`}
      role="status"
      aria-label="Loading Vyoma USA"
      onClick={() => {
        document.body.classList.remove('no-scroll');
        setPhase('exit');
        setTimeout(() => setPhase('done'), 500);
      }}
    >
      <div className="vy-intro__stage">
        <span className="vy-intro__aura" aria-hidden="true" />
        <div className="vy-intro__logo-blink">
          <Logo width={260} transparent />
        </div>
      </div>
    </div>
  );
}
