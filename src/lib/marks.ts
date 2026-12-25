/** The mark of the site: a solid D. An S runs through it as an open slot, from the right edge to the left edge. On a 48 x 48 grid, in one color. */
export const markPaths: readonly string[] = [
  'M6 4H22A20 20 0 0 1 36.52 10.25H18.63A8.13 8.13 0 0 0 18.63 26.5H28.88A3.13 3.13 0 0 1 28.88 32.75H6Z',
  'M39.98 15.25H18.63A3.13 3.13 0 0 0 18.63 21.5H28.88A8.13 8.13 0 0 1 28.88 37.75H6V44H22A20 20 0 0 0 39.98 15.25Z',
];

/** The middle line of the slot, 5 units wide: the mark draws its S along it. */
export const slotLine = 'M39.5 12.75H18.63A5.63 5.63 0 0 0 18.63 24H28.88A5.63 5.63 0 0 1 28.88 35.25H6';
