/**
 * Writes the still picture of the star, as the script draws it at its first moment: node tools/draw-star.mjs
 * It is real text in src/assets/star/star.svg. Run it after each change of src/scripts/star/.
 */
import { writeFile } from 'node:fs/promises';
import { characterOf, DUST } from '../src/scripts/star/marks.ts';
import { roomOf } from '../src/scripts/star/room.ts';
import { starPose } from '../src/scripts/star/star.ts';
import { makeStory } from '../src/scripts/star/word.ts';

/** The strengths that the still picture knows, and the step of its places in pixels. More of them make a larger file. */
const STRENGTHS = [0.35, 0.65, 1];
const GRID = 4;
const FAINT = { mark: 0.25, dust: 0.5 };
const SIZE = 12.4;
/** The scripts put the middle of a mark on its place. Text stands on a line, so each mark goes down by a part of its size. */
const DOWN = { '.': 0.06, ':': 0.26, '*': 0.42, '#': 0.36 };
const nearest = (strength) => STRENGTHS.reduce((best, each) => (Math.abs(each - strength) < Math.abs(best - strength) ? each : best));

/** One text element for each kind of mark. In SVG, a list of places puts each character on its own place. The steps down are mostly 0, so the file is small. */
const textsOf = (pose) => {
  const groups = new Map();
  pose((x, y, sign, strength) => {
    const kind = sign === DUST ? 'dust' : 'mark';
    if (strength < FAINT[kind]) return;
    const character = characterOf(sign);
    const down = (DOWN[character] ?? 0.3) * SIZE;
    const key = `${kind} ${nearest(strength)}`;
    groups.set(key, [...(groups.get(key) ?? []), { x: Math.round(x / GRID), y: Math.round((y + down) / GRID), character }]);
  }, 0);
  return [...groups].map(([key, marks]) => {
    const [kind, strength] = key.split(' ');
    const sorted = marks.toSorted((a, b) => a.y - b.y || a.x - b.x);
    const steps = sorted.map(({ y }, index) => y - (sorted[index - 1]?.y ?? 0));
    return `<text${kind === 'dust' ? ' class="d"' : ''} opacity="${strength}" x="${sorted.map(({ x }) => x).join(' ')}" dy="${steps.join(' ')}">${sorted.map(({ character }) => character).join('')}</text>`;
  }).join('\n');
};

const room = roomOf(1440, 603);
const box = [-room.wide, -room.high, room.wide * 2, room.high * 2].map((side) => side / GRID).join(' ');
/** The colors change where the light of the hero ends, on a wide and on a narrow screen. */
const lightOf = (id, { width, intro, x, y, unit }) => {
  const [step, places] = [unit * GRID, [(0.17 * width - x), -y, 0.71 * width, intro + 90]];
  const [left, top, wide, high] = places.map((place) => Math.round(place / step));
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${left} ${top}) scale(${wide} ${high})"><stop offset=".8" stop-color="var(--glyph)"/><stop offset=".8" stop-color="var(--glyph-off)"/></radialGradient>`;
};
const lights = `<defs>${lightOf('light-wide', room)}${lightOf('light-narrow', roomOf(390, 590))}</defs>\n`;
const texts = textsOf(starPose(makeStory(room, ['tokens'])));
const file = new URL('../src/assets/star/star.svg', import.meta.url);
await writeFile(file, `<svg viewBox="${box}">\n${lights}${texts}\n</svg>\n`);
console.log(`${file.pathname}: ${texts.length} characters`);
