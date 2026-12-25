/** The icons for a home screen: the mark on the blue of the site, with no transparent edge. */
import sharp from 'sharp';
import { markPaths } from '@/lib/marks';

/** Side in px. 96: tabs and search results. 180: iPhone. 192 and 512: Android. */
export const ICON_SIZES = [96, 180, 192, 512] as const;

/** The mark is in the middle 60%, so that a phone can cut the icon to a circle. */
export const drawIcon = async (size: number): Promise<Uint8Array<ArrayBuffer>> => {
  const mark = markPaths.map((d) => `<path d="${d}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-10 -10 68 68"><path fill="#0062e6" d="M-10-10h68v68h-68z"/><g fill="#fff">${mark}</g></svg>`;
  return new Uint8Array(await sharp(Buffer.from(svg)).png({ palette: true }).toBuffer());
};
