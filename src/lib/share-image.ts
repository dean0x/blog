/** Draws the 1200 x 630 share image of a page at build time. */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import { markPaths } from '@/lib/marks';
import { SITE_URL, site } from '@/site.config';

const WIDTH = 1200;
const HEIGHT = 630;

const asset = (name: string) => readFile(resolve('src/assets', name));

const loadAssets = async () => {
  const [inter, pixel] = await Promise.all([asset('og/Inter-Medium.ttf'), asset('og/DepartureMono-Regular.otf')]);
  return { inter, pixel };
};
const assets = loadAssets();

/** The mark without the empty edge of its grid, so that it stands on the same left line as the title. */
const logo = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="400" viewBox="6 4 36 40" fill="#e7eefb">${markPaths.map((d) => `<path d="${d}"/>`).join('')}</svg>`,
).toString('base64')}`;

type Box = { type: string; props: { style: Record<string, string | number>; children?: string | Box[]; src?: string } };
const box = (style: Record<string, string | number>, children: string | Box[]): Box => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
});

const draw = async (title: string): Promise<Uint8Array<ArrayBuffer>> => {
  const { inter, pixel } = await assets;
  const small = { fontFamily: 'Departure Mono', fontSize: 26, color: '#c3cbdc', textTransform: 'uppercase' };
  const svg = await satori(
    box(
      {
        width: WIDTH,
        height: HEIGHT,
        boxSizing: 'border-box',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: 64,
        backgroundColor: '#000',
        backgroundImage: 'radial-gradient(ellipse 760px 480px at 36% -4%, #0070ff 0%, #0070ff 48%, #0050c4 68%, #001f52 88%, #000 104%)',
        fontFamily: 'Inter',
        color: '#e7eefb',
      },
      [
        { type: 'img', props: { src: logo, style: { position: 'absolute', top: 64, left: 64, width: 198, height: 220 } } },
        box({ fontSize: title.length > 60 ? 46 : 56, lineHeight: 1.18, letterSpacing: '-0.022em', maxWidth: 1000 }, title),
        box({ ...small, marginTop: 32, justifyContent: 'space-between', alignItems: 'center' }, [
          box({}, 'Dean Sharon'),
          box({}, new URL(SITE_URL).host + site.base),
        ]),
      ],
    ) as Parameters<typeof satori>[0],
    {
      width: WIDTH,
      height: HEIGHT,
      fonts: [
        { name: 'Inter', data: inter, weight: 500 },
        { name: 'Departure Mono', data: pixel, weight: 400 },
      ],
    },
  );
  const png = await sharp(Buffer.from(svg)).png({ palette: true, effort: 8 }).toBuffer();
  return new Uint8Array(png);
};

const drawn = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

/** The page needs the image for its version mark, and the image file needs it too. Each title is drawn one time. */
export const shareImage = (title: string): Promise<Uint8Array<ArrayBuffer>> => {
  const image = drawn.get(title) ?? draw(title);
  drawn.set(title, image);
  return image;
};
