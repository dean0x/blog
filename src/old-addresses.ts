/**
 * Keeps the addresses that the site had below `/blog/` until it moved to the root of the host.
 *
 * `old-addresses.json` lists what was online on the day of the move. A page forwards to its new address.
 * Programs do not follow such a forward, so a feed, a picture or another file has a real copy.
 */
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { site } from './site.config';

const FOLDER = 'blog';

/** Paths below the site: a page ends with "/", and the home page is "". */
interface OldAddresses {
  readonly pages: readonly string[];
  readonly files: readonly string[];
}

/** What a network shows with a link. It stays on the old address too, for links that people shared before the move. */
const CARD = /<title>.*?<\/title>|<meta (?:name="(?:description|twitter:[^"]+)"|property="(?:og|article):[^"]+") content="[^"]*">/gs;

/** Not `noindex`: a search engine could then ignore the forward. The script takes the parts after `?` and `#` along. The other forward is only for a browser without scripts, or it can win and lose them. */
const forward = (to: string, page: string): string => `<!doctype html>
<html lang="${site.language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="${site.origin}${to}">
<script>location.replace(${JSON.stringify(to)} + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0; url=${to}"></noscript>
${(page.match(CARD) ?? []).join('\n')}
</head>
<body><p>This page has a new address: <a href="${to}">${site.origin}${to}</a></p></body>
</html>
`;

export const oldAddresses = (): AstroIntegration => ({
  name: 'old-addresses',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const dist = fileURLToPath(dir);
      const { pages, files } = JSON.parse(await readFile(new URL('./old-addresses.json', import.meta.url), 'utf8')) as OldAddresses;
      const place = async (name: string): Promise<string> => {
        const file = join(dist, FOLDER, name);
        await mkdir(dirname(file), { recursive: true });
        return file;
      };
      const target = <T>(name: string, work: Promise<T>): Promise<T> =>
        work.catch((cause: unknown) => {
          throw new Error(`src/old-addresses.json: "${name}" is not in the build, so /${FOLDER}/${name} leads nowhere`, { cause });
        });
      await Promise.all([
        ...pages.map(async (page) => {
          const html = await target(page, readFile(join(dist, page, 'index.html'), 'utf8'));
          await writeFile(await place(`${page}index.html`), forward(`${site.base}/${page}`, html));
        }),
        ...files.map(async (file) => target(file, cp(join(dist, file), await place(file)))),
      ]);
    },
  },
});
