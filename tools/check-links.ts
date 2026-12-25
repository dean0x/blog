/** Finds links in a finished build that go nowhere. Each link must have a target: a page, a file, or a part of a page. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { site } from '../src/site.config.ts';

export const brokenLinks = (dist: string): readonly string[] => {
  const pages = readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
  const html = new Map(pages.map((page) => [page, readFileSync(join(dist, page), 'utf8')]));
  const broken: string[] = html.has('index.html') ? [] : [`${dist} has no home page`];
  for (const [page, text] of html) {
    for (const [, href = ''] of text.matchAll(/<a\s[^>]*?href="([^"]*)"/g)) {
      if (/^https:\/\/[\w-]+(\.[\w-]+)+(\/|$)/.test(href)) continue;
      if (!href.startsWith('#') && !href.startsWith(`${site.base}/`)) {
        broken.push(`${page} has the link "${href}"`);
        continue;
      }
      const [path = '', part] = href.split('#');
      const file = path ? path.slice(site.base.length + 1).replace(/\?.*$/, '').replace(/(^|\/)$/, '$1index.html') : page;
      if (!existsSync(join(dist, file))) {
        broken.push(`${page} links to "${href}", which is not in the build`);
        continue;
      }
      const target = html.get(file);
      if (part && target && !target.includes(`id="${decodeURIComponent(part)}"`)) {
        broken.push(`${page} links to "${href}", but that part does not exist`);
      }
    }
  }
  return broken;
};
