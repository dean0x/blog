/** Each text color has at least 7:1 on each background that it sits on, in both themes (WCAG 2.2 AAA). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

type Linear = readonly [number, number, number];

const parse = (color: string): Linear => {
  const [lightness = 0, chroma = 0, hue = 0] = (color.match(/[\d.]+/g) ?? []).map(Number);
  const [l, a, b] = [lightness / 100, chroma * Math.cos((hue * Math.PI) / 180), chroma * Math.sin((hue * Math.PI) / 180)];
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (value: number): number => Math.min(1, Math.max(0, value));
  return [
    clamp(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z),
    clamp(-1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z),
    clamp(-0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z),
  ];
};

const luminance = ([r, g, b]: Linear): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const contrast = (one: string, two: string): number => {
  const [dark = 0, light = 0] = [luminance(parse(one)), luminance(parse(two))].toSorted((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
};

const token = (name: string, theme: 'light' | 'dark'): string => {
  const match = new RegExp(`--${name}: light-dark\\((oklch\\([^)]*\\)), (oklch\\([^)]*\\))\\)`).exec(css);
  assert.ok(match, `--${name} is not in tokens.css`);
  return match[theme === 'light' ? 1 : 2] ?? '';
};

const codeColors = ['text', 'comment', 'keyword', 'string', 'number', 'function', 'type'].map((name) => `code-${name}`);
const pairs: Readonly<Record<string, readonly string[]>> = {
  page: ['text', 'soft', 'quiet', 'accent', 'bright', 'warning', 'success', 'danger'],
  under: ['text', 'soft', 'quiet', 'accent'],
  card: ['text', 'soft', 'quiet', 'accent', 'bright', 'warning', 'success', 'danger', ...codeColors],
  chip: ['bright', 'text'],
  line: ['text'],
  'code-mark': [...codeColors, 'soft'],
  'code-ins': [...codeColors, 'soft', 'success'],
  'code-del': [...codeColors, 'soft', 'danger'],
};

for (const theme of ['light', 'dark'] as const) {
  for (const [background, colors] of Object.entries(pairs)) {
    test(`${theme}: text on --${background}`, () => {
      const low = colors
        .map((color) => ({ color, ratio: contrast(token(color, theme), token(background, theme)) }))
        .filter(({ ratio }) => ratio < 7)
        .map(({ color, ratio }) => `--${color} ${ratio.toFixed(2)}`);
      assert.deepEqual(low, []);
    });
  }
}
