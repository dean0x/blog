/**
 * Draws the shape in the hero of the index: a prompt mark (">_") made of particles.
 * Fine dust on the left turns into a grid of blocks on the right.
 * The result is a mask, so the colors come from src/pages/index.astro.
 *
 * Run it only to change the picture: node tools/draw-hero.mjs
 */
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// The picture has two pixels for each CSS pixel.
const DENSITY = 2;
const BLOCK = 5 * DENSITY;
const TONES = [150, 255];

const createRandom = (seed) => {
  let state = seed;
  const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(2 * Math.PI * random());
  return { random, gauss };
};

/** Points of a tube seen from the side: more of them at the edges than in the middle. */
const draw = async ({ file, width, height, scale, count, center, tube }) => {
  const { random, gauss } = createRandom(11);
  const alpha = Buffer.alloc(width * height);
  const density = new Map();
  const place = ([x, y]) => [center + x * scale, height / 2 + y * scale];
  const strokes = [
    { from: place([-330, -185]), to: place([-30, 0]), share: 0.35 },
    { from: place([-30, 0]), to: place([-330, 185]), share: 0.35 },
    { from: place([40, 185]), to: place([380, 185]), share: 0.3 },
  ];

  const put = (x, y, size, tone) => {
    for (let row = Math.floor(y); row < y + size; row++)
      for (let column = Math.floor(x); column < x + size; column++)
        if (column >= 0 && row >= 0 && column < width && row < height)
          alpha[row * width + column] = Math.max(alpha[row * width + column], tone);
  };

  for (const { from, to, share } of strokes) {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(dx, dy);
    for (let i = 0; i < count * share; i++) {
      const along = random() * 1.06 - 0.03;
      const across = (Math.sin(random() * 2 * Math.PI) * 0.62 + gauss() * 0.42) * tube * scale;
      const drift = gauss() * 9 * scale;
      const x = from[0] + dx * along + (dx * drift - dy * across) / length;
      const y = from[1] + dy * along + (dy * drift + dx * across) / length;
      const edge = center + 70 * scale - (y - height / 2) * 0.25 + gauss() * 60 * scale;
      if (x < edge) put(x, y, random() < 0.45 ? 2 : 1, TONES[Math.floor(random() * TONES.length)]);
      else {
        const key = `${Math.floor(x / BLOCK)},${Math.floor(y / BLOCK)}`;
        density.set(key, (density.get(key) ?? 0) + 1);
      }
    }
  }
  for (const [key, hits] of density) {
    const [column, row] = key.split(',').map(Number);
    const size = Math.min(BLOCK - DENSITY, Math.max(DENSITY, Math.round((hits / 2.6) * 1.1 + gauss() * 1.8)));
    put(column * BLOCK, row * BLOCK, size, TONES[Math.min(TONES.length - 1, Math.floor(hits / 5))]);
  }

  const white = await sharp({ create: { width, height, channels: 3, background: '#fff' } }).raw().toBuffer();
  const target = fileURLToPath(new URL(`../src/assets/hero/${file}`, import.meta.url));
  const { size } = await sharp(white, { raw: { width, height, channels: 3 } })
    .joinChannel(alpha, { raw: { width, height, channels: 1 } })
    .webp({ lossless: true, effort: 6 })
    .toFile(target);
  console.log(`${file}: ${width}x${height}, ${(size / 1024).toFixed(1)} KB`);
};

await draw({ file: 'prompt.webp', width: 1920, height: 1040, scale: 2, count: 94000, center: 930, tube: 46 });
await draw({ file: 'prompt-small.webp', width: 840, height: 800, scale: 1.04, count: 34000, center: 410, tube: 54 });
