/**
 * Finds pages of a finished build that a network can not show with a title, a text, a link and a picture.
 * Usage: node tools/check-sharing.ts <folder>
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site } from '../src/site.config.ts';

/** WhatsApp shows no picture that is larger. */
const MAX_BYTES = 300_000;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const root = `${site.origin}${site.base}`;

const REQUIRED = [
  'description', 'author', 'robots',
  'og:title', 'og:description', 'og:url', 'og:type', 'og:site_name', 'og:locale', 'og:image', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt',
  'twitter:card', 'twitter:site', 'twitter:creator', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt',
] as const;
const ARTICLE = ['article:published_time', 'article:modified_time', 'article:author', 'twitter:label1', 'twitter:data1', 'twitter:label2', 'twitter:data2'] as const;

const metaOf = (html: string): ReadonlyMap<string, string> =>
  new Map([...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)].map(([, name = '', content = '']) => [name, content]));

/** The width and the height of a PNG file, or nothing if the file is not a PNG. */
const pngSize = (file: Buffer): string | undefined =>
  file.length > 24 && file.subarray(0, 8).equals(PNG) ? `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}` : undefined;

const pictureProblems = (dist: string, address: string): readonly string[] => {
  const [, path = '', mark] = /^([^?]+)\?v=([0-9a-f]{8})$/.exec(address) ?? [];
  if (!path.startsWith(`${root}/`)) return [`the picture "${address}" is not a file of this site with a version mark`];
  const file = join(dist, path.slice(root.length));
  if (!existsSync(file)) return [`the picture "${address}" is not in the build`];
  const bytes = readFileSync(file);
  const size = pngSize(bytes);
  return [
    ...(size === '1200x630' ? [] : [`the picture "${path}" is ${size ?? 'not a PNG'}, not 1200x630`]),
    ...(bytes.length < MAX_BYTES ? [] : [`the picture "${path}" has ${bytes.length} bytes`]),
    ...(createHash('sha256').update(bytes).digest('hex').startsWith(mark ?? '-') ? [] : [`the version mark of "${address}" does not belong to the picture`]),
  ];
};

const pageProblems = (dist: string, page: string, html: string): readonly string[] => {
  const meta = metaOf(html);
  const isArticle = meta.get('og:type') === 'article';
  const missing = [...REQUIRED, ...(isArticle ? ARTICLE : [])].filter((name) => !meta.get(name)?.trim());
  const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1];
  const url = `${root}/${page.replace(/(^|\/)index\.html$/, '$1')}`;
  return [
    ...missing.map((name) => `no ${name}`),
    ...(meta.get('og:url') === url ? [] : [`og:url is "${meta.get('og:url')}", not "${url}"`]),
    ...(canonical === undefined ? (meta.get('robots') === 'noindex' ? [] : ['no canonical link']) : canonical === url ? [] : [`the canonical link is "${canonical}"`]),
    ...(['title', 'description', 'image', 'image:alt'] as const).filter((name) => meta.get(`og:${name}`) !== meta.get(`twitter:${name}`)).map((name) => `og:${name} and twitter:${name} are different`),
    ...(meta.has('og:image') ? pictureProblems(dist, meta.get('og:image') ?? '') : []),
    ...(page.startsWith('posts/') && !html.includes('data-share-copy') ? ['no share menu'] : []),
  ];
};

const iconProblems = (dist: string, home: string): readonly string[] => {
  const inBuild = (address: string): string => join(dist, address.slice(site.base.length));
  const links = [...home.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="([^"]+)"/g)].map(([, href = '']) => href);
  const lost = links.filter((href) => !existsSync(inBuild(href))).map((href) => `the icon file "${href}" is not in the build`);
  const manifest = links.find((href) => href.endsWith('.webmanifest'));
  if (!manifest || lost.length > 0) return [...lost, ...(manifest ? [] : ['no web manifest'])];
  const { icons } = JSON.parse(readFileSync(inBuild(manifest), 'utf8')) as { icons: readonly { src: string; sizes: string }[] };
  const wrong = icons.filter(({ src, sizes }) => !existsSync(inBuild(src)) || pngSize(readFileSync(inBuild(src))) !== sizes);
  return wrong.map(({ src, sizes }) => `the icon "${src}" is not a PNG of ${sizes}`);
};

/** The pages with content. A page below `blog/` only forwards an old address. */
export const sitePages = (dist: string): readonly string[] =>
  readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html') && !file.startsWith('blog/'));

export const sharingProblems = (dist: string): readonly string[] => {
  const pages = sitePages(dist);
  if (!pages.includes('index.html')) return [`${dist} has no home page`];
  return [
    ...pages.flatMap((page) => pageProblems(dist, page, readFileSync(join(dist, page), 'utf8')).map((problem) => `${page}: ${problem}`)),
    ...iconProblems(dist, readFileSync(join(dist, 'index.html'), 'utf8')),
  ];
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = process.argv[2];
  const problems = dist ? sharingProblems(resolve(dist)) : ['Usage: node tools/check-sharing.ts <folder>'];
  problems.forEach((line) => console.error(line));
  if (problems.length === 0) console.log('Each page has a title, a text, a link and a picture.');
  process.exitCode = problems.length === 0 ? 0 : 1;
}
