import { useEffect, useRef, useState } from 'react';

/**
 * React Bits–style ScrollProgressBar:
 * GPU-composited scaleX beam updated via rAF with ZERO React re-renders during scroll.
 */
export function ScrollProgressBar() {
  const barRef = useRef(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const bar = barRef.current;
      if (!bar) return;
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      const ratio = total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0;
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div className="rb-progress" aria-hidden="true">
      <div ref={barRef} className="rb-progress__bar" style={{ transform: 'scaleX(0)' }} />
    </div>
  );
}

/**
 * React Bits–style SpotlightCard:
 * Tracks cursor position to cast a luminous azure radial spotlight across the card & border.
 */
export function SpotlightCard({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <Tag
      ref={ref}
      className={`rb-spotlight ${className}`.trim()}
      onMouseMove={handleMove}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/**
 * React Bits–style StarBorderCard:
 * Animated luminous azure light comet orbiting smoothly around the card border.
 */
export function StarBorderCard({ className = '', children }) {
  return (
    <div className={`rb-star-border ${className}`.trim()}>
      <div className="rb-star-border__ring" aria-hidden="true" />
      <div className="rb-star-border__content">{children}</div>
    </div>
  );
}

/**
 * React Bits–style ShinyText:
 * Sweeping luminous metallic-azure shimmer gliding across headlines or accent labels.
 */
export function ShinyText({ as: Tag = 'span', className = '', children }) {
  return <Tag className={`rb-shiny ${className}`.trim()}>{children}</Tag>;
}

/**
 * React Bits–style SplitText:
 * Word-by-word staggered spring reveal triggered when scrolled into view.
 */
export function SplitText({ text, as: Tag = 'h2', id, className = '' }) {
  const ref = useRef(null);
  const isHeroHeading = Tag === 'h1';
  const [visible, setVisible] = useState(isHeroHeading);

  useEffect(() => {
    if (isHeroHeading) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isHeroHeading]);

  const words = text.split(' ');
  return (
    <Tag ref={ref} id={id} className={`rb-split ${visible ? 'is-in' : ''} ${className}`.trim()}>
      {words.map((word, idx) => (
        <span className="rb-split__wrap" key={`${word}-${idx}`}>
          <span className="rb-split__word" style={{ '--wi': idx }}>
            {word}
          </span>
          {idx < words.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </Tag>
  );
}

/**
 * React Bits–style FloatingMotes (Particles):
 * Ambient drifting luminous azure light particles for dark royal-blue sections.
 */
const MOTES = [
  { left: '8%', top: '18%', size: 4, dur: 9, delay: 0 },
  { left: '22%', top: '72%', size: 6, dur: 12, delay: -3 },
  { left: '37%', top: '28%', size: 3, dur: 10, delay: -5 },
  { left: '54%', top: '80%', size: 5, dur: 13, delay: -2 },
  { left: '68%', top: '20%', size: 4, dur: 11, delay: -7 },
  { left: '82%', top: '65%', size: 6, dur: 14, delay: -4 },
  { left: '92%', top: '32%', size: 3, dur: 9, delay: -6 },
  { left: '14%', top: '48%', size: 5, dur: 15, delay: -8 },
  { left: '76%', top: '86%', size: 4, dur: 11, delay: -1 },
];

export function FloatingMotes() {
  return (
    <div className="rb-motes" aria-hidden="true">
      {MOTES.map((m, i) => (
        <span
          key={i}
          className="rb-motes__dot"
          style={{
            left: m.left,
            top: m.top,
            width: `${m.size}px`,
            height: `${m.size}px`,
            animationDuration: `${m.dur}s`,
            animationDelay: `${m.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * React Bits–style TiltedFrame:
 * Subtle 3D perspective tilt on hover with optical glass glare.
 */
export function TiltedFrame({ className = '', maxTilt = 6, children }) {
  const ref = useRef(null);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--rx', `${(-py * maxTilt).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(px * maxTilt).toFixed(2)}deg`);
    el.style.setProperty('--glare-x', `${((px + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--glare-y', `${((py + 0.5) * 100).toFixed(1)}%`);
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return (
    <div
      ref={ref}
      className={`rb-tilt ${className}`.trim()}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div className="rb-tilt__inner">
        {children}
        <span className="rb-tilt__glare" aria-hidden="true" />
      </div>
    </div>
  );
}

/**
 * React Bits–style BlurReveal:
 * Smooth scroll-triggered blur-to-sharp & float-up reveal with stagger delay.
 */
export function BlurReveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -36px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`rb-blur-reveal ${visible ? 'is-in' : ''} ${className}`.trim()}
      style={{ '--rb-delay': `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/**
 * React Bits–style CountUpNumber:
 * Smooth easeOutExpo animated counter triggered when scrolled into view.
 */
export function CountUpNumber({ target, suffix = '', duration = 1800 }) {
  const ref = useRef(null);
  const numericTarget = Number(target) || 0;
  const [value, setValue] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    let rafId = 0;

    const animateToTarget = (fromVal) => {
      const start = performance.now();
      const dur = fromVal > 0 ? Math.min(duration, 700) : duration;
      const tick = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
        setValue(Math.round(fromVal + (numericTarget - fromVal) * eased));
        if (t < 1) rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    if (started.current) {
      animateToTarget(value);
      return () => cancelAnimationFrame(rafId);
    }

    const run = () => {
      if (started.current) return;
      started.current = true;
      animateToTarget(0);
    };

    if (typeof IntersectionObserver === 'undefined') {
      run();
      return () => cancelAnimationFrame(rafId);
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          run();
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [numericTarget, duration]);

  return (
    <span ref={ref} className="count-up">
      {value.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

/**
 * React Bits–style MarqueeTrack:
 * Infinite smooth horizontal moving strip that pauses gracefully on hover.
 */
export function MarqueeTrack({ children, reverse = false, slow = false, className = '' }) {
  return (
    <div className={`rb-marquee ${reverse ? 'rb-marquee--reverse' : ''} ${slow ? 'rb-marquee--slow' : ''} ${className}`.trim()}>
      <div className="rb-marquee__track">
        <div className="rb-marquee__group">{children}</div>
        <div className="rb-marquee__group" aria-hidden="true">{children}</div>
        <div className="rb-marquee__group" aria-hidden="true">{children}</div>
        <div className="rb-marquee__group" aria-hidden="true">{children}</div>
      </div>
    </div>
  );
}


/**
 * React Bits–style Magnet:
 * Smoothly pulls interactive CTAs toward the cursor on hover and springs back on leave.
 */
export function Magnet({ children, strength = 0.24, className = '' }) {
  const ref = useRef(null);

  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <span
      ref={ref}
      className={`rb-magnet ${className}`.trim()}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      {children}
    </span>
  );
}

/**
 * React Bits–style GradientText:
 * Animated flowing royal-sapphire to crystal-azure gradient typography.
 */
export function GradientText({ as: Tag = 'span', className = '', children }) {
  return <Tag className={`rb-grad-text ${className}`.trim()}>{children}</Tag>;
}

/**
 * React Bits–style AuroraBg:
 * Layered living royal-blue & sky-crystal drifting aurora orbs for heroes & dark stages.
 */
export function AuroraBg({ light = false, className = '' }) {
  return (
    <div className={`rb-aurora ${light ? 'rb-aurora--light' : ''} ${className}`.trim()} aria-hidden="true">
      <span className="rb-aurora__blob rb-aurora__blob--1" />
      <span className="rb-aurora__blob rb-aurora__blob--2" />
      <span className="rb-aurora__blob rb-aurora__blob--3" />
    </div>
  );
}

/**
 * React Bits–style ClickSpark:
 * Delicate luminous azure spark burst on pointer click anywhere inside the wrapper.
 */
export function ClickSpark({ children, className = '' }) {
  const [sparks, setSparks] = useState([]);

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const id = Date.now() + Math.random();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setSparks((prev) => [...prev.slice(-4), { id, x, y }]);
    setTimeout(() => {
      setSparks((prev) => prev.filter((s) => s.id !== id));
    }, 650);
  };

  return (
    <div className={`rb-spark-host ${className}`.trim()} onClick={handleClick}>
      {children}
      {sparks.map((s) => (
        <span key={s.id} className="rb-spark" style={{ left: s.x, top: s.y }} aria-hidden="true">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <i key={deg} style={{ '--deg': `${deg}deg` }} />
          ))}
        </span>
      ))}
    </div>
  );
}
