/**
 * Opens each address of a site that is online, and finds the ones that do not work: the pages of the sitemap,
 * each file that a page loads or links to, and each old address in `src/old-addresses.json`.
 * Usage: node tools/check-addresses.ts <address of the host>, for example http://127.0.0.1:4321
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site } from '../src/site.config.ts';

const AT_ONCE = 8;
const FORWARD = /<script>location\.replace\("([^"]+)" \+ location\.search \+ location\.hash\)<\/script>/;
const { pages, files } = JSON.parse(readFileSync(new URL('../src/old-addresses.json', import.meta.url), 'utf8')) as Record<'pages' | 'files', readonly string[]>;

interface Answer {
  readonly status: number;
  readonly body: Buffer;
}

const inTurns = async <T, R>(items: readonly T[], work: (item: T) => Promise<R>): Promise<readonly R[]> => {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += AT_ONCE) results.push(...(await Promise.all(items.slice(start, start + AT_ONCE).map(work))));
  return results;
};

/** The addresses on this host that a page names: links, pictures, scripts, styles, fonts and clips. */
const addressesIn = (html: string): readonly string[] =>
  [...html.matchAll(/\s(?:href|src|poster|content)="([^"]+)"|url\(["']?([^"')]+)["']?\)/g)]
    .map(([, attribute, style]) => (attribute ?? style ?? '').replaceAll('&amp;', '&').replaceAll('&#38;', '&'))
    .map((address) => (address.startsWith(`${site.origin}/`) ? address.slice(site.origin.length) : address))
    .filter((address) => /^\/(?!\/)/.test(address))
    .map((address) => address.replace(/#.*$/, ''));

export const checkAddresses = async (host: string): Promise<{ readonly opened: number; readonly problems: readonly string[] }> => {
  const answers = new Map<string, Promise<Answer>>();
  const load = async (address: string): Promise<Answer> => {
    const response = await fetch(host + address, { redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    return { status: response.status, body: Buffer.from(await response.arrayBuffer()) };
  };
  const open = (address: string): Promise<Answer> => {
    const answer = answers.get(address) ?? load(address);
    answers.set(address, answer);
    return answer;
  };
  /** The problem of an address that must answer with a page or a file at once, with no step in between. */
  const problemOf = async (address: string, from: string): Promise<readonly string[]> => {
    const { status } = await open(address);
    return status === 200 ? [] : [`${address} answers ${status} (${from})`];
  };

  const sitemap = (await open(`${site.base}/sitemap.xml`)).body.toString('utf8');
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, address = '']) => address);
  const foreign = listed.filter((address) => !address.startsWith(`${site.origin}${site.base}/`)).map((address) => `the sitemap names ${address}`);
  const current = listed.map((address) => address.slice(site.origin.length));

  const ofPages = await inTurns(current, async (page) => {
    const { status, body } = await open(page);
    if (status !== 200) return [`${page} answers ${status} (sitemap)`];
    const html = body.toString('utf8');
    const old = addressesIn(html).filter((address) => address.startsWith('/blog/'));
    return [...(FORWARD.test(html) ? [`${page} is only a forward`] : []), ...old.map((address) => `${page} names the old address ${address}`)];
  });
  const parts = new Map((await Promise.all(current.map(async (page) => addressesIn((await open(page)).body.toString('utf8')).map((part) => [part, page] as const)))).flat());
  const ofParts = await inTurns([...parts], ([part, page]) => problemOf(part, `on ${page}`));

  const ofOldPages = await inTurns(pages, async (page) => {
    const { status, body } = await open(`/blog/${page}`);
    const to = FORWARD.exec(body.toString('utf8'))?.[1];
    if (status !== 200 || !to) return [`/blog/${page} answers ${status}${to ? '' : ' and does not forward'}`];
    if (to !== `${site.base}/${page}`) return [`/blog/${page} forwards to ${to}`];
    const next = await open(to);
    return next.status === 200 && !FORWARD.test(next.body.toString('utf8')) ? [] : [`/blog/${page} forwards to ${to}, which is not a page`];
  });
  const ofOldFiles = await inTurns(files, async (file) => {
    const [old, now] = [await open(`/blog/${file}`), await open(`${site.base}/${file}`)];
    if (old.status !== 200 || now.status !== 200) return [`/blog/${file} answers ${old.status}, ${site.base}/${file} answers ${now.status}`];
    return old.body.equals(now.body) ? [] : [`/blog/${file} is not the same as ${site.base}/${file}`];
  });
  const unknown = await inTurns(['/blog/no-such-page/', '/no-such-page/'], async (address) => {
    const { status, body } = await open(address);
    return status === 404 && body.includes('There’s no page here.') ? [] : [`${address} does not show the 404 page of the site`];
  });

  const problems = [...(current.length > 0 ? [] : ['the sitemap has no page']), ...foreign, ...[ofPages, ofParts, ofOldPages, ofOldFiles, unknown].flat(2)];
  return { opened: answers.size, problems };
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const host = process.argv[2];
  if (!host) {
    console.error('Usage: node tools/check-addresses.ts <address of the host>');
    process.exitCode = 1;
  } else {
    const { opened, problems } = await checkAddresses(host.replace(/\/$/, ''));
    problems.forEach((line) => console.error(line));
    console.log(`${opened} addresses opened, ${problems.length} problems. Old: ${pages.length} pages and ${files.length} files.`);
    process.exitCode = problems.length === 0 ? 0 : 1;
  }
}
