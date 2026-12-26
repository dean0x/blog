/** Small curves of the star. */
export const { sin, cos, PI } = Math;
/** Math.hypot is several times slower. */
export const hypot = (x: number, y: number): number => Math.sqrt(x * x + y * y);
export const TURN = PI * 2;

export const clamp = (x: number, low = 0, high = 1): number => Math.max(low, Math.min(high, x));
export const mix = (from: number, to: number, part: number): number => from + (to - from) * part;
export const smooth = (from: number, to: number, x: number): number => {
  const part = clamp((x - from) / (to - from));
  return part * part * (3 - 2 * part);
};
export const bell = (x: number): number => Math.exp(-x * x);
/** The way from one angle to another, the short way round. */
export const angleTo = (from: number, to: number): number => Math.atan2(sin(to - from), cos(to - from));
/** A fixed random number from 0 to 1 for each place in a list. */
export const seed = (index: number): number => {
  const value = sin(197.3 * index + 8.7) * 32179;
  return value - Math.floor(value);
};
