/** Hand-built SVG: the truck, the dishes, the customers. */
import type { Rng } from './sim';

const INK = '#2b2238';

export function dishSvg(id: string): string {
  const body: Record<string, string> = {
    taco: `<path d="M8 34a16 16 0 0 1 32 0z" fill="#f3c34f" stroke="${INK}" stroke-width="3"/><path d="M12 30c4-6 20-6 24 0" fill="none" stroke="#5aa84a" stroke-width="5" stroke-linecap="round"/><circle cx="19" cy="27" r="2.5" fill="#e4513b"/><circle cx="28" cy="26" r="2.5" fill="#e4513b"/>`,
    burger: `<path d="M9 22a15 11 0 0 1 30 0z" fill="#e3a24a" stroke="${INK}" stroke-width="3"/><rect x="8" y="23" width="32" height="5" rx="2" fill="#7a3f2a" stroke="${INK}" stroke-width="2.5"/><path d="M8 29h32l-3 4H11z" fill="#f3d046"/><rect x="9" y="32" width="30" height="6" rx="3" fill="#e3a24a" stroke="${INK}" stroke-width="3"/>`,
    lemonade: `<path d="M14 12h20l-3 28H17z" fill="#fff6a8" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M15 20h18" stroke="#f0d33c" stroke-width="4"/><path d="M28 12l5-7" stroke="#e4513b" stroke-width="3" stroke-linecap="round"/><circle cx="20" cy="28" r="1.8" fill="#fff"/><circle cx="26" cy="33" r="1.5" fill="#fff"/>`,
    icepop: `<rect x="16" y="6" width="16" height="26" rx="8" fill="#c94b8f" stroke="${INK}" stroke-width="3"/><path d="M17 16h14" stroke="#ef86bd" stroke-width="4"/><rect x="21.5" y="31" width="5" height="11" rx="2" fill="#e9c58f" stroke="${INK}" stroke-width="2.5"/>`,
    cocoa: `<path d="M11 16h22v16a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z" fill="#f4efe6" stroke="${INK}" stroke-width="3"/><path d="M33 20h3a5 5 0 0 1 0 10h-3" fill="none" stroke="${INK}" stroke-width="3"/><ellipse cx="22" cy="17" rx="10" ry="3" fill="#7a4a32"/><path d="M17 11c0-3 3-3 3-6M25 11c0-3 3-3 3-6" fill="none" stroke="#b9a9c9" stroke-width="2.5" stroke-linecap="round"/>`,
    fries: `<path d="M15 14l2 12M20 10l1 16M25 11v15M30 13l-2 13M34 16l-3 10" stroke="#f3c34f" stroke-width="4.5" stroke-linecap="round"/><path d="M11 22h26l-4 18H15z" fill="#e4513b" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M15 20c5 3 12 3 18 0" fill="none" stroke="#a8341f" stroke-width="4" stroke-linecap="round"/>`,
    dumplings: `<path d="M6 32c2-12 14-12 16 0z" fill="#f6ead2" stroke="${INK}" stroke-width="3"/><path d="M24 32c2-12 14-12 16 0z" fill="#f6ead2" stroke="${INK}" stroke-width="3"/><path d="M10 24l2 3M14 22v4M18 24l-2 3M28 24l2 3M32 22v4M36 24l-2 3" stroke="${INK}" stroke-width="1.8"/><rect x="4" y="32" width="38" height="5" rx="2.5" fill="#3b7f8f" stroke="${INK}" stroke-width="2.5"/>`,
    noodles: `<path d="M8 22h32a16 16 0 0 1-32 0z" fill="#e4513b" stroke="${INK}" stroke-width="3"/><path d="M12 22c3-6 6 0 9-6s6 0 9-6 6 4 6 6" fill="none" stroke="#f3d046" stroke-width="3.5" stroke-linecap="round"/><path d="M30 4l6 16M35 4l4 15" stroke="#9b6a3a" stroke-width="2.5" stroke-linecap="round"/>`,
  };
  return `<svg viewBox="0 0 48 44" aria-hidden="true">${body[id] ?? ''}</svg>`;
}

export function truckSvg(levels: { awning: number; sign: number; burner: number; helper?: number }): string {
  const awning = levels.awning
    ? `<path d="M30 46h150l-10 18H40z" fill="#fff"/>${[0, 1, 2, 3, 4].map((i) => `<path d="M${30 + i * 30} 46h15l-2 18h-11z" fill="#e4513b"/>`).join('')}<path d="M30 46h150" stroke="${INK}" stroke-width="3"/>`
    : '';
  const sign = levels.sign
    ? `<rect x="66" y="10" width="78" height="22" rx="6" fill="${INK}"/><text x="105" y="26" text-anchor="middle" font-family="var(--display)" font-size="14" fill="#ff7ab8" class="neon-text">OPEN${levels.sign > 1 ? ' ★' : ''}</text>`
    : `<rect x="72" y="14" width="66" height="16" rx="4" fill="#f3d046" stroke="${INK}" stroke-width="2.5"/><text x="105" y="26" text-anchor="middle" font-family="var(--display)" font-size="11" fill="${INK}">OPEN</text>`;
  const steam = Array.from({ length: 2 + levels.burner }, (_, i) => `<path class="steam s${i}" d="M${46 + i * 18} 30c-4-6 4-8 0-14" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>`).join('');
  const helper = levels.helper
    ? `<g class="helper"><path d="M120 90c0-13 8-18 17-18s17 5 17 18z" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="137" cy="68" r="9.5" fill="#c98b62" stroke="${INK}" stroke-width="3"/><path d="M127 63c-5-9 5-12 10-10 5-2 15 1 10 10z" fill="#fff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="134" cy="69" r="1.5" fill="${INK}"/><circle cx="140.5" cy="69" r="1.5" fill="${INK}"/>${levels.helper > 1 ? `<path d="M120 82l-12-5" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><ellipse cx="102" cy="76" rx="10" ry="3" fill="#f3d046" stroke="${INK}" stroke-width="2.5"/>` : ''}</g>`
    : '';
  return `<svg viewBox="0 0 260 150" aria-hidden="true">
    ${steam}
    <rect x="18" y="34" width="176" height="86" rx="14" fill="#3fb3a5" stroke="${INK}" stroke-width="4"/>
    <path d="M194 56h30l18 30v34h-48z" fill="#2f9486" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M202 62h20l12 22h-32z" fill="#bfe8f2" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="36" y="52" width="140" height="40" rx="6" fill="#ffe9c4" stroke="${INK}" stroke-width="3.5"/>
    ${helper}
    <rect x="36" y="88" width="140" height="8" rx="3" fill="#c98a4e" stroke="${INK}" stroke-width="3"/>
    ${sign}
    ${awning}
    <path d="M18 104h224" stroke="#f3d046" stroke-width="6"/>
    <circle cx="62" cy="122" r="16" fill="${INK}"/><circle cx="62" cy="122" r="6" fill="#c9c2d6"/>
    <circle cx="206" cy="122" r="16" fill="${INK}"/><circle cx="206" cy="122" r="6" fill="#c9c2d6"/>
  </svg>`;
}

const SKIN = ['#f7d3b5', '#e8b48f', '#c98b62', '#9a6243', '#6e432c', '#f2c9a0'];
const HAIR = ['#2b2238', '#7a4a32', '#e3a24a', '#c94b8f', '#3b7f8f', '#d9d2c3', '#e4513b'];
const SHIRT = ['#5aa84a', '#3fb3a5', '#e4513b', '#f3d046', '#8b6bd6', '#ef86bd', '#4b78d6'];

export interface Face {
  skin: string;
  hair: string;
  shirt: string;
  style: number;
}

export function randomFace(rng: Rng): Face {
  const p = <T,>(a: T[]) => a[Math.floor(rng() * a.length)];
  return { skin: p(SKIN), hair: p(HAIR), shirt: p(SHIRT), style: Math.floor(rng() * 4) };
}

/** A customer, head and shoulders. `mood` 0..1 (1 = happy). */
export function personSvg(f: Face, mood: number): string {
  const hair = [
    `<path d="M14 22c0-12 24-14 26 0-6-5-18-5-26 0z" fill="${f.hair}"/>`,
    `<path d="M13 26c-2-16 28-18 28 0l-3-6c-6 3-16 3-22 0z" fill="${f.hair}"/>`,
    `<circle cx="27" cy="11" r="6" fill="${f.hair}"/><path d="M15 20c2-10 22-10 24 0-8-3-16-3-24 0z" fill="${f.hair}"/>`,
    `<path d="M12 20h30v-3c-4-6-26-6-30 0z" fill="${f.hair}"/><rect x="10" y="18" width="34" height="4" rx="2" fill="${f.hair}"/>`,
  ][f.style];
  const mouth = mood > 0.6 ? `<path d="M22 32c3 3 7 3 10 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>` : mood > 0.3 ? `<path d="M22 33h10" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>` : `<path d="M22 35c3-3 7-3 10 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
  const brow = mood > 0.3 ? '' : `<path d="M19 21l5 2M35 21l-5 2" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 54 64" aria-hidden="true">
    <path d="M6 64c0-14 10-20 21-20s21 6 21 20z" fill="${f.shirt}" stroke="${INK}" stroke-width="3"/>
    <circle cx="27" cy="26" r="14" fill="${f.skin}" stroke="${INK}" stroke-width="3"/>
    ${hair}${brow}
    <circle cx="22" cy="26" r="2" fill="${INK}"/><circle cx="32" cy="26" r="2" fill="${INK}"/>
    ${mouth}
  </svg>`;
}
