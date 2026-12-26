/** Draws the 1200 x 630 share image of a page at build time. */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import { markPaths } from '@/lib/marks';

const WIDTH = 1200;
const HEIGHT = 630;
const SIDE = 72;
const TOP = 76;
/** X writes the page title over the lower left of the image, so this part has no text. */
const BOTTOM = 124;
const MARK = 64;
const GAP = 64;
const TITLE_WIDTH = WIDTH - 2 * SIDE;
const TITLE_HEIGHT = HEIGHT - TOP - BOTTOM - MARK - GAP;
const SMALLEST = 24;
const LARGEST = 148;

const bold = readFile(resolve('src/assets/og/InterDisplay-Bold.ttf'));

/** The mark without the empty edge of its grid, so that it stands on the same left line as the title. */
const logo = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="3 3 42 42" fill="#e7eefb">${markPaths.map((d) => `<path d="${d}"/>`).join('')}</svg>`,
).toString('base64')}`;

type Style = Record<string, string | number>;
type Box = { type: string; props: { style: Style; children?: string | Box[]; src?: string } };
const box = (style: Style, children: string | Box[] = []): Box => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
});

/** The light from the upper right, on black. */
const LIGHT =
  'radial-gradient(ellipse 1010px 610px at 87% 0%, #0070ff 0%, #006bf7 12%, #0061e6 24%, #0053cc 34%, #003ea1 46%, #002770 58%, #001237 74%, #000513 88%, #000 100%)';

/** The grid of the home page, only where the light is, and never behind the title. */
const rule = (direction: string): string => `linear-gradient(to ${direction}, transparent 50%, #d2eaff 50%, #d2eaff 55%, transparent 55%)`;
const grid = box({
  position: 'absolute',
  top: 0,
  left: 0,
  width: WIDTH,
  height: HEIGHT,
  backgroundImage: `${rule('right')}, ${rule('bottom')}`,
  backgroundSize: '40px 40px, 40px 40px',
  backgroundRepeat: 'repeat',
  opacity: 0.14,
  maskImage: 'radial-gradient(ellipse 550px 208px at 87% 0%, #000 0%, rgba(0,0,0,0.60) 50%, transparent 100%)',
});

const masthead: Box = { type: 'img', props: { src: logo, style: { width: MARK, height: MARK, marginLeft: 4, marginBottom: GAP } } };

const draw = async (tree: Box, size: { width: number; height?: number } | { height: number }): Promise<string> =>
  satori(tree as Parameters<typeof satori>[0], { ...size, fonts: [{ name: 'Inter Display', data: await bold, weight: 700 }] });

const sizeOf = (svg: string, side: 'width' | 'height'): number => Number(new RegExp(`\\s${side}="([\\d.]+)"`).exec(svg)?.[1]);

const TITLE = { fontFamily: 'Inter Display', fontWeight: 700, lineHeight: 1.06, letterSpacing: '-0.018em', color: '#f4f8ff', textWrap: 'balance', flexShrink: 0 };

/** The title at the largest size that fits. Two measures decide: the longest word, and the height of all lines. */
const headline = async (title: string): Promise<Box> => {
  // No line breaks after a hyphen: a flag like --allow-dirty stays in one piece.
  const text = title.replace(/-(?=\S)/g, '-\u2060');
  const words = box({ flexDirection: 'column', alignItems: 'flex-start' }, text.split(/\s+/).map((word) => box({ ...TITLE, fontSize: 200, whiteSpace: 'nowrap' }, word)));
  const longest = sizeOf(await draw(words, { height: HEIGHT }), 'width');
  let low = SMALLEST;
  let high = Math.min(LARGEST, Math.floor(((TITLE_WIDTH - 4) * 200) / longest));
  if (!(high >= low)) throw new Error(`The share image has no room for a word of ${JSON.stringify(title)}`);
  // Halves the range each time, so this ends after at most seven steps.
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const height = sizeOf(await draw(box({ ...TITLE, fontSize: middle }, text), { width: TITLE_WIDTH }), 'height');
    if (height <= TITLE_HEIGHT) low = middle;
    else high = middle - 1;
  }
  return box({ ...TITLE, fontSize: low }, text);
};

const toImage = async (title: string): Promise<Uint8Array<ArrayBuffer>> => {
  const svg = await draw(
    box(
      { width: WIDTH, height: HEIGHT, boxSizing: 'border-box', flexDirection: 'column', padding: `${TOP}px ${SIDE}px ${BOTTOM}px`, backgroundColor: '#000', backgroundImage: LIGHT },
      [grid, masthead, await headline(title)],
    ),
    { width: WIDTH, height: HEIGHT },
  );
  // Full color: a palette of 256 colors makes steps in the light. The option `effort` would turn the palette on.
  return new Uint8Array(await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer());
};

const drawn = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

/** The page needs the image for its version mark, and the image file needs it too. Each title is drawn one time. */
export const shareImage = (title: string): Promise<Uint8Array<ArrayBuffer>> => {
  const image = drawn.get(title) ?? toImage(title);
  drawn.set(title, image);
  return image;
};
