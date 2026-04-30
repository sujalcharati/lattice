// Anonymous identity generation. No auth, no DB lookups — every fresh
// connection gets a generated name + color, and the client persists the
// returned UserId in localStorage so refreshes keep the same identity.

import { nanoid } from 'nanoid';
import type { User } from '../../shared/protocol.js';

const ADJECTIVES = [
  'Bold', 'Quiet', 'Crimson', 'Lunar', 'Solar', 'Velvet', 'Iron',
  'Glass', 'Storm', 'Quantum', 'Prism', 'Ember', 'Frost', 'Neon',
];
const NOUNS = [
  'Wolf', 'Fox', 'Crane', 'Otter', 'Falcon', 'Moth', 'Whale',
  'Lynx', 'Raven', 'Heron', 'Tiger', 'Koi', 'Beetle', 'Sparrow',
];

// HSL palette tuned for visual distinctness on a light background.
function randomColor(): string {
  const hue = Math.floor(Math.random() * 360);
  const sat = 70 + Math.floor(Math.random() * 20); // 70-89
  const light = 50 + Math.floor(Math.random() * 10); // 50-59
  return hslToHex(hue, sat, light);
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const c = l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export function createUser(): User {
  return {
    id: nanoid(10),
    name: `${pick(ADJECTIVES)}${pick(NOUNS)}-${Math.floor(Math.random() * 100)}`,
    color: randomColor(),
  };
}
