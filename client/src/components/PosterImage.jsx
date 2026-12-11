import { useEffect, useState } from 'react';
import { categoryIcon } from '../constants.js';

/**
 * Photo with graceful loading + failure states.
 * Shows a shimmering skeleton while the bytes arrive and falls back to a
 * category illustration if the file is missing or broken.
 */
export default function PosterImage({ src, alt, category, className = '', eager = false }) {
  const [status, setStatus] = useState(src ? 'loading' : 'empty');

  useEffect(() => {
    setStatus(src ? 'loading' : 'empty');
  }, [src]);

  const showImage = Boolean(src) && status !== 'error';

  return (
    <div className={`poster ${className}`.trim()} data-state={status}>
      {showImage ? (
        <img
          className="poster__img"
          src={src}
          alt={alt || 'Item photo'}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
        />
      ) : null}

      {status === 'loading' ? <span className="poster__shimmer" aria-hidden="true" /> : null}

      {!showImage ? (
        <span className="poster__fallback" aria-hidden="true">
          <span className="poster__glyph">{categoryIcon(category)}</span>
          <span className="poster__hint">No photo yet</span>
        </span>
      ) : null}
    </div>
  );
}
