/** Fits the star between the dock and the text of the hero. */
import type { Pose, Scene } from './marks.ts';
import { clamp, hypot } from './shape.ts';
import { RIBBONS } from './star.ts';
import type { Room } from './word.ts';

const NARROW = 640;
/** The free room above and below the ribbons. On a narrow screen, the words stand there. */
const TOP = { wide: 77, narrow: 138 };
const BELOW = { wide: 12, narrow: 76 };
const LETTER = { wide: 20, narrow: 16 };

export const roomOf = (width: number, intro: number): Room => {
  const side = width <= NARROW ? 'narrow' : 'wide';
  const bottom = intro - BELOW[side];
  const unit = (bottom - TOP[side]) / (RIBBONS.high * 2);
  return { width, intro, x: width / 2, y: (TOP[side] + bottom) / 2, unit, letter: LETTER[side], wide: RIBBONS.wide, high: RIBBONS.high };
};

/** How much of the light of the hero is left at a place. It has the numbers of the background of the hero. */
const lightAt = (x: number, y: number, width: number, intro: number): number => {
  const out = hypot((x - 0.17 * width) / (0.71 * width), y / (intro + 90));
  return clamp((1 - out) / 0.28) * (1 - clamp((y - intro + 130) / 330));
};

/** The canvas is smaller than the hero. `left` and `top` tell where it is. */
export const sceneOf = ({ width, intro, x, y, unit, letter }: Room, pose: Pose, left: number, top: number): Scene => ({
  pose, unit,
  x: x - left,
  y: y - top,
  size: Math.max(10, 12.6 * unit),
  letter,
  isOff: (px, py) => lightAt(px + left, py + top, width, intro) < 0.7,
});
