import { useState } from 'react';

interface PokemonSpriteProps {
  src: string;
  fallbackSrc: string;
  alt: string;
  size?: number;
  className?: string;
}

function SpriteImage({
  src,
  fallbackSrc,
  alt,
  size,
}: {
  src: string;
  fallbackSrc: string;
  alt: string;
  size: number;
}) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [loaded, setLoaded] = useState(false);
  const [failedAll, setFailedAll] = useState(false);

  const handleError = () => {
    if (currentSrc !== fallbackSrc && fallbackSrc) {
      setCurrentSrc(fallbackSrc);
    } else {
      setFailedAll(true);
      setLoaded(true);
    }
  };

  return (
    <>
      {!loaded && !failedAll && <span className="sprite-skeleton" aria-hidden="true" />}
      {failedAll ? (
        <svg
          width={size * 0.72}
          height={size * 0.72}
          viewBox="0 0 36 36"
          fill="none"
          aria-label={alt}
        >
          <circle cx="18" cy="18" r="16" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" />
          <path d="M2 18h32" stroke="#CBD5E1" strokeWidth="2" />
          <circle cx="18" cy="18" r="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
        </svg>
      ) : (
        <img
          src={currentSrc}
          alt={alt}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="sprite-img"
          style={{ opacity: loaded ? 1 : 0 }}
          onLoad={() => setLoaded(true)}
          onError={handleError}
        />
      )}
    </>
  );
}

export function PokemonSprite({
  src,
  fallbackSrc,
  alt,
  size = 48,
  className = '',
}: PokemonSpriteProps) {
  return (
    <div
      className={`sprite-wrap ${className}`}
      style={{ width: size, height: size }}
    >
      <SpriteImage key={src} src={src} fallbackSrc={fallbackSrc} alt={alt} size={size} />
    </div>
  );
}
