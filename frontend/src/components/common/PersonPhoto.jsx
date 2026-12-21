import { useEffect, useState } from 'react';

/**
 * Portrait for patrons, supporters and founding members.
 * Falls back to a branded initials tile when the admin left the photo empty
 * or the image URL fails to load — never shows a broken-image icon.
 */
function initialsOf(name) {
  const words = String(name || '')
    .replace(/^(shri|smt|sri|dr|prof|mr|mrs|ms|kum|vid)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'V';
  const first = words[0][0] || '';
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export default function PersonPhoto({ src, name, className = '', ...imgProps }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <span className={`vy-person-fallback ${className}`.trim()} role="img" aria-label={name || 'Portrait'}>
        <span aria-hidden="true">{initialsOf(name)}</span>
      </span>
    );
  }

  return <img src={src} alt={name || ''} className={className || undefined} onError={() => setFailed(true)} {...imgProps} />;
}
