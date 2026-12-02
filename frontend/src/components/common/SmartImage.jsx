import { useState } from 'react';

// Responsive image that degrades to a quiet brand-tinted panel if the source fails.
export default function SmartImage({ image, sizes = '100vw', priority = false, className = '', width, height }) {
  const [failed, setFailed] = useState(false);
  if (!image) return null;

  return (
    <div className={`smart-img ${failed ? 'smart-img--failed' : ''} ${className}`.trim()}>
      {!failed && (
        <img
          src={image.src}
          srcSet={image.srcSet}
          sizes={sizes}
          alt={image.alt}
          loading={priority ? 'eager' : 'lazy'}
          fetchpriority={priority ? 'high' : undefined}
          decoding="async"
          width={width}
          height={height}
          onError={() => setFailed(true)}
        />
      )}
      {failed && <span className="sr-only">{image.alt}</span>}
    </div>
  );
}
