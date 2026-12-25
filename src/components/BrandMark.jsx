import { Link } from 'react-router';

/*
  Flat single-colour mark, drawn on a 32 grid from the same gavel as the 3D scene:
  head (two turned ends + the brass band, split by hairline cuts) on the right, a tapered handle
  with a knob running down to the left, the sound block under the head's striking face.
  Colour comes from `currentColor`: ball red on black by default, tone="cream" for red grounds.
*/
export function BrandGlyph() {
  return (
    <g fill="currentColor">
      <g transform="translate(18 10.6) rotate(45)">
        <rect x="-8.2" y="-3.6" width="4.6" height="7.2" rx="1.1" />
        <rect x="-2.8" y="-3.9" width="5.6" height="7.8" rx="0.4" />
        <rect x="3.6" y="-3.6" width="4.6" height="7.2" rx="1.1" />
        <path d="M-1.45 3.9h2.9l-.5 13.2h-1.9z" />
        <circle cx="0" cy="18.5" r="1.85" />
      </g>
      <rect x="17.5" y="25.2" width="12.5" height="3.3" rx="0.9" />
    </g>
  );
}

export function BrandIcon({ className = 'brand-mark', size, tone = 'red' }) {
  return (
    <svg className={`${className} brand-tone-${tone}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <BrandGlyph />
    </svg>
  );
}

export default function BrandMark({ to = '/', className = '', tone = 'red' }) {
  return (
    <Link to={to} className={`brand ${className}`} aria-label="Auction Room home">
      <BrandIcon tone={tone} />
      <span className="brand-name">Auction Room</span>
    </Link>
  );
}
