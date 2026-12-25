# Auction Room — design rules

The room is a dark auction floor at night: black ground, cream type, and one red — the lacquered red of a new cricket ball. Red is thick and glossy, never neon. Everything else stays quiet so the red and the numbers carry the page.

Modes: the landing page **persuades** (one bold world: the ball in liquid red). Every screen after sign-in **operates**: precision and restraint, known patterns, fast feedback.

## Palette (tokens in `src/styles/tokens.css`)

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0a0909` | page ground (warm black, not blue-black) |
| `--bg-2` | `#0f0e0e` | inputs, wells |
| `--surface` / `-2` / `-3` | `#151313` / `#1c1a19` / `#252220` | cards, raised rows, hover |
| `--line` / `--line-strong` | `#2a2625` / `#3a3533` | 1px borders |
| `--text` | `#f3ece2` | cream body + headings |
| `--text-2` | `#cfc6ba` | secondary copy |
| `--muted` | `#9b9188` | labels, meta (≥4.5:1 on `--bg`) |
| `--faint` | `#6b625c` | placeholders, disabled only |
| `--accent` | `#c8102e` | **ball red**: primary action, brand, live, SOLD stamp |
| `--accent-2` | `#e0213f` | hover/pressed highlight of red |
| `--accent-deep` | `#6e0b16` | maroon: the gavel, deep red surfaces, red-on-red depth |
| `--accent-ink` | `#fff5ec` | text on red |
| `--green` | `#4fae7b` | success only (approved, saved). Never decoration. |
| `--red` | `#e5484d` | errors/destructive (lighter than accent so an error never looks like the brand) |

### Red rules
- Red means **act or result**: the primary button on a screen (one per view), the live dot, the current bid's leading edge, the SOLD stamp, the brand mark.
- Never red body text, never red borders on every card, never red icons in lists. If you are reaching for red to make something "pop", use size or weight instead.
- Glossy red (`--accent-gloss`) only on: primary buttons in the landing hero, the bid button in the live room, the SOLD stamp. Flat `--accent` elsewhere.
- Unsold = ash (`--muted` on `--surface-3`), not a second red.
- Team colours are data: show them as the team mark and thin bars, never as page tints.

## The light: `AmbientFlow` (the theme across the whole product)

Slow, silky ribbons of red light on black, soft-focus, like satin or thick red liquid drifting. It is the brand's atmosphere; content always sits on plain black or surfaces above it.

```jsx
import AmbientFlow from '../components/AmbientFlow.jsx';

<section style={{ position: 'relative' }}>
  <AmbientFlow variant="page" />            {/* fills the nearest positioned ancestor, z-index 0 */}
  <div style={{ position: 'relative', zIndex: 1 }}>…content…</div>
</section>
```

| Prop | Values | Notes |
|---|---|---|
| `variant` | `'hero'` \| `'stage'` \| `'auth'` \| `'page'` | hero/stage = WebGL shader (falls back to CSS); auth/page = CSS only |
| `intensity` | 0–1 | defaults: hero 1, stage 0.7, auth 0.75, page 0.55 |
| `pulse` | any value | stage only: each change brightens the flow for ~0.7s (pass the bid `seq` or amount) |
| `className`, `style` | | |

Where it goes:
- **Landing hero:** `variant="hero"`, full bleed. The only place it reacts to the mouse.
- **Auth pages:** `variant="auth"` behind the form side.
- **App pages (dashboard, players, editor, auction page, results):** `variant="page"` once per page, inside the page header's positioned wrapper. It is a 340px glow that fades down; tables and forms stay on clean black.
- **Live room:** `variant="stage" pulse={live.seq}` behind the current-bid area only. Never behind the teams list, feeds, or console.
- Never stack two on one screen. Never under body text without a surface in between.

## Type
- Hero and section headlines: `--wide` (Archivo Variable, `font-stretch: 125%`, weight 300–400, uppercase, tracking 0.02em). Use it for at most one headline per view; app page titles stay Inter 600.
- Body: Inter Variable 15px/1.5, weights 400/500/600.
- Display: Barlow Condensed 600/700, uppercase only for short labels on the stage and SOLD/UNSOLD. Headings use sentence case.
- Scale: 12 / 13 / 15 / 17 / 20 / 24 / 32 / 44 / 64 / 96 (hero max 6rem). Tracking: headings -0.02em, display caps +0.01em.
- Numbers (money, counts, timers): `.num` (Barlow Condensed, tabular).

### Fluid scale (tokens in `tokens.css`, used by the landing page first)
| Token | Value | Use |
|---|---|---|
| `--fs-hero` | `clamp(56px, 11vw, 176px)` | One hero headline per screen. Archivo 125%, weight 300, caps, line-height 0.92–0.94, tracking +0.015em |
| `--fs-h1` | `clamp(36px, 5.2vw, 76px)` | Section headlines, same face |
| `--fs-h2` | `clamp(26px, 3vw, 40px)` | Step and card headlines |
| `--fs-h3` | `21px` | Small headings, Archivo 500 |
| `--fs-lead` | `clamp(17px, 1.4vw, 20px)` | Intro paragraphs |
| `--fs-body` / `--fs-small` | `16px` / `14px` | Inter 400/500, line-height 1.55, max `--measure` (62ch) |
| `--fs-eyebrow` | `12px` | Uppercase, tracking 0.14em (landing only) |
| `--fs-price` | `clamp(64px, 9vw, 140px)` | Prices and the countdown: Barlow Condensed 600, tabular |

Rules: caps headlines use `text-wrap: balance` (no orphan word), body uses `text-wrap: pretty`. Body text is cream at ≥ 85% (`--text-strong`), secondary at ≥ 70% (`--text-soft`); nothing important under 14px. On the landing the hero headline's left edge lines up with the nav logo (same gutter). On phones the hero fits in two or three lines and never breaks a word; body stays 16px.
- No eyebrow/kicker labels above headings. No 01/02/03 section numbers.

## Space, radius, depth
- 4px base: 4, 8, 12, 16, 20, 24, 32, 48, 64, 96. More space above a heading than below.
- Radius: controls 10px, cards 14–16px, modals 22px, pills 999px.
- Elevation is either a 1px border **or** a soft offset shadow, not both on the same element.
- No glassmorphism, no glow halos, no gradient text, no one-sided coloured bars on cards.

## Motion
- Easing: `cubic-bezier(0.2, 0.8, 0.2, 1)` (out-expo-ish) for UI; the gavel uses its own physical curve.
- Durations: 120ms feedback, 200ms state change, 320ms overlays, 500–800ms for the one authored moment per surface.
- Authored moments: landing hero (to be chosen from the HTML design options); live room → the gavel strike + SOLD stamp. Nothing else performs.
- `prefers-reduced-motion`: show the end state, no loops.

## Brand mark
- `BrandMark` (nav lockup: mark + wordmark), `BrandIcon` (mark only: favicon, mobile, loader end frame), `BrandGlyph` (raw `<g>` for embedding) in `src/components/BrandMark.jsx`.
- The mark is flat and single colour, drawn on a 32-unit grid from the same gavel as the 3D model: head on the right (two turned ends with the brass band split out by hairline cuts), tapered handle with a knob running down-left, the sound block under the striking face. No gradients, no badge, no shadow.
- Colour comes from `currentColor`: `tone="red"` (ball red `#c8102e`, default, on black) or `tone="cream"` (`#fff5ec`, on red grounds).
- Wordmark: AUCTION ROOM in Archivo at 125% width, weight 500, 13px, tracking 0.17em, caps. Mark 26px in the nav.
- Favicon: `public/favicon.svg`, red mark on a black rounded square.

## The gavel (one object everywhere)
- Form: a classic turned auction gavel. The head has domed striking faces, three stacked rings stepping inward at each end and a broad brushed-brass centre band (about a third of the head). A long tapered handle with collar rings and a rounded knob. A round two-tier sound block with bevelled rims and a slightly flared base. Deep mahogany (`#5a1016`–`#7a1a1e`) under a high-gloss lacquer.
- Three-quarter view: head on the right, handle running down-left toward the viewer, striking the block under the head.
- The 3D scene, the loader, the SVG fallback (`GavelSvg`) and the flat logo all use this form.
- Mount it anywhere: `const g = await mountGavelHero(canvas, { framing: 'hero' | 'loader' })` from `src/components/three/mountGavel.js` (three.js loads lazily in its own chunk), then `g.resize(w,h)`, `g.still(0.999)`, `g.play({ once: true, period: 1700, impact, done })`, `g.stop()`, `g.dispose()`. Rejects without WebGL: keep `GavelSvg` as the fallback. `GavelHero.jsx` wraps this as a React component with `ref.current.strike()` and `onImpact`.

## Loaders
- Page and section loading: `<Spinner />` with no size, or `<PageLoader label="…" />` → the 3D maroon gavel striking the sound block (lazy three.js; CSS gavel while it loads).
- Inside buttons / inline: `<Spinner size={16} />` (any size ≤ 24) → small CSS gavel tap.
- Moment, not loader: `<GavelStrike />` plays one strike (e.g. when a player is sold).
- Prefer skeletons for lists/tables that will fill in place; the gavel is for whole-page or whole-panel waits.

## Copy
- Plain, specific, the product's own words: "Create an auction", "Request to join", "Open next player", "Sold to Mumbai Mavericks for ₹2.4 Cr".
- Buttons name the action. Errors say what went wrong and what to do.
- Money: `money()` from `lib/format.js` — lakhs below 1 Cr (`₹45 L`), crore above (`₹2.4 Cr`).
- Banned: seamless, effortless, powerful, unlock, elevate, game-changer, "X made simple", "at your fingertips", em-dash chains, exclamation marks in body copy, stat strips of invented numbers.
