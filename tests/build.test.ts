/** Builds the site in a copy of the source, to prove what reaches the public. */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { site } from '../src/site.config.ts';
import { checkAddresses } from '../tools/check-addresses.ts';
import { brokenLinks } from '../tools/check-links.ts';
import { EARLY } from '../src/lib/projects.ts';
import { missingProjects } from '../tools/check-projects.ts';
import { sharingProblems, sitePages } from '../tools/check-sharing.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const copy = mkdtempSync(join(tmpdir(), 'blog-test-'));
after(() => rmSync(copy, { recursive: true, force: true }));

// A copy of this repo can be without the templates.
const hasTemplates = existsSync(join(root, 'templates'));
for (const name of ['src', 'public', ...(hasTemplates ? ['templates'] : []), 'astro.config.ts', 'tsconfig.json', 'package.json']) {
  cpSync(join(root, name), join(copy, name), { recursive: true });
}
symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));

const posts = join(copy, 'src/content/posts');
const post = (fields: string, body = 'Text.') => `---\n${fields}\n---\n\n${body}\n`;
const valid =
  'title: "Public post"\ndate: 2026-01-02\ndescription: "A description that is long enough for the schema of the blog."\ntags: [test]\ndraft: false';

const note = (fields = '') =>
  `---\nproject: skim\nversion: 1.10.0\ndate: 2026-01-02\ntitle: "Reads \`code\` faster"\nurl: https://github.com/dean0x/skim/releases/tag/v1.10.0\ndraft: false\n${fields}---\n`;
const oldAddresses = (pages: readonly string[]) => writeFileSync(join(copy, 'src/old-addresses.json'), JSON.stringify({ pages, files: ['rss.xml', 'og/about.png'] }));
const card = (attribute: string) => `${post(valid)}\nimport LinkCard from '@post/LinkCard.astro';\n\n<LinkCard ${attribute} />\n`;
const releases = join(copy, 'src/content/releases');
const themes = join(copy, 'src/content/themes');
const release = (id: string, text: string) => {
  mkdirSync(join(releases, id, '..'), { recursive: true });
  writeFileSync(join(releases, `${id}.md`), text);
};

const build = (...options: string[]) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(root, 'node_modules/astro/bin/astro.mjs'), 'build', ...options], {
    cwd: copy,
    encoding: 'utf8',
    timeout: 50_000,
    killSignal: 'SIGKILL',
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  });
  return { status, output: stdout + stderr };
};

const checkLinks = (dist: string) => assert.deepEqual(brokenLinks(dist), []);
const checkSharing = (dist: string) => assert.deepEqual(sharingProblems(dist), []);

test('the real posts and releases build, drafts too, each link has a target, and each page has what a network shows', () => {
  const { status, output } = build('--mode', 'drafts', '--outDir', 'dist-drafts');
  assert.equal(status, 0, output.slice(-2000));
  checkLinks(join(copy, 'dist-drafts'));
  checkSharing(join(copy, 'dist-drafts'));
});

test('on a server that acts like GitHub Pages, each page, each file and each address from before the move works', async () => {
  const server = spawn(process.execPath, [join(root, 'tools/serve.mjs'), join(copy, 'dist-drafts'), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const [line] = (await once(server.stdout, 'data', { signal: AbortSignal.timeout(10_000) })) as [Buffer];
    const { opened, problems } = await checkAddresses(new URL(line.toString('utf8').trim()).origin);
    assert.deepEqual(problems, []);
    assert.ok(opened > 400, `only ${opened} addresses opened`);
  } finally {
    server.kill();
  }
});

test('drafts stay out of the public build, in every file', () => {
  // From here on the tests have their own content, so that a new post can not change their result.
  for (const folder of [posts, releases, themes]) {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
  }
  oldAddresses(['', 'about/']);
  const theme = (name: string, question: string, more: string, body?: string) =>
    post(`name: ${name}\nquestion: ${question}\ndescription: "A description that is long enough for the schema of the blog."\n${more}`, body);
  writeFileSync(join(themes, 'safety.md'), theme('Safety', 'What can an agent break?', 'order: 5'));
  writeFileSync(join(themes, 'context.md'), theme('Context', 'What should a coding agent read, and what should it never see?', 'order: 2\nseoTitle: "What a coding agent reads"',
    'Give the agent only the files it needs to do the task.\n\n| File |\n| --- |\n| `project_doc_fallback_filenames` |\n\n```markdown title="CLAUDE.md"\n@AGENTS.md\n```'));
  writeFileSync(join(posts, 'secret-draft.md'), post(`${valid.replace('draft: false', 'draft: true')}\ntheme: safety`));
  writeFileSync(join(posts, 'public-post.md'), post(`${valid}\ntheme: context\nrelated: [secret-draft, old-release]\nupdated: 2026-01-04\nseoTitle: "Short title"\ncheckAgain: 2027-01-01`));
  writeFileSync(join(posts, 'cards.mdx'), `${card('post="secret-draft"')}\n<LinkCard post="public-post" />\n\n<LinkCard release="skim/1.10.0" />\n`);
  writeFileSync(join(posts, 'old-release.md'), post(`${valid}\nwritten: 2026-03-04\nproject: skim\nversion: 1.10.0\nkind: feature`));
  writeFileSync(join(posts, 'no-note.md'), post(`${valid}\nwritten: 2026-03-04\nproject: townhall\nversion: 0.1.0`));
  release('skim/1.10.0', note());
  release('skim/11.0.0', note().replaceAll('1.10.0', '11.0.0'));
  release('mds/0.1.0', note().replace('project: skim', 'project: mds').replace('version: 1.10.0', 'version: 0.1.0').replace('draft: false', 'draft: true'));
  const { status, output } = build();
  assert.equal(status, 0, output.slice(-2000));
  const drafts = readdirSync(posts)
    .filter((name) => /^draft: true$/m.test(readFileSync(join(posts, name), 'utf8')))
    .map((name) => name.replace(/\.mdx?$/, ''));
  assert.deepEqual(drafts, ['secret-draft']);
  assert.ok(existsSync(join(copy, 'dist/posts/public-post/index.html')));
  const files = readdirSync(join(copy, 'dist'), { recursive: true, encoding: 'utf8' });
  for (const id of drafts) {
    assert.deepEqual(files.filter((file) => file.includes(id)), []);
    for (const file of files.filter((name) => /\.(html|xml|txt|json|md)$/.test(name))) {
      assert.ok(!readFileSync(join(copy, 'dist', file), 'utf8').includes(id), `${file} names the draft ${id}`);
    }
  }
});

test('the home page and indexes list only themes with public posts', () => {
  const read = (file: string) => readFileSync(join(copy, 'dist', file), 'utf8');
  const context = `${site.base}/themes/context/`;
  const home = read('index.html');
  assert.ok(home.indexOf('/posts/public-post/') < home.indexOf(`href="${context}"`));
  assert.match(home, /What should a coding agent read, and what should it never see\?/);
  assert.match(read('sitemap.xml'), /themes\/context\/<\/loc><lastmod>2026-01-04<\/lastmod>/);
  assert.ok(read('llms.txt').includes(context));
  assert.equal(JSON.parse(read('search.json')).find(({ href }: { href: string }) => href === context)?.title, 'Context');
  assert.ok(!existsSync(join(copy, 'dist/themes/safety')));
  for (const file of ['index.html', 'sitemap.xml', 'llms.txt', 'search.json']) {
    assert.ok(!read(file).includes('/themes/safety/'), file);
  }
});

test('a theme page gives readers and search engines the public articles', () => {
  const html = readFileSync(join(copy, 'dist/themes/context/index.html'), 'utf8');
  assert.match(html, /<title>What a coding agent reads<\/title>/);
  assert.match(html, /<h1[^>]*>Context<\/h1>/);
  assert.match(html, /What should a coding agent read, and what should it never see\?/);
  assert.match(html, /<link rel="canonical" href="[^"]*\/themes\/context\/">/);
  assert.match(html, /<a[^>]* href="[^"]*\/posts\/public-post\/"/);
  assert.match(html, /"@type":"CollectionPage"/);
  assert.match(html, /"hasPart":\[\{"@id":"[^"]*\/posts\/public-post\/#post"/);
  assert.match(html, /Give the agent only the files it needs to do the task\./);
  assert.match(html, /"@type":"BreadcrumbList"/);
});

test('a theme page has the styles of a code block, and a long name in a table can break', () => {
  const html = readFileSync(join(copy, 'dist/themes/context/index.html'), 'utf8');
  assert.ok(html.includes('<figure class="code'), 'The page has no code block');
  const linked = [...html.matchAll(/<link rel="stylesheet" href="([^"]*)"/g)].map(([, href = '']) => readFileSync(join(copy, 'dist', href.slice(site.base.length)), 'utf8'));
  assert.ok([html, ...linked].some((text) => /\.code figcaption\s*\{/.test(text)), 'The page has no styles for a code block');
  assert.ok(html.includes('<span class="whole">project_</span><wbr class="joint"><span class="whole">doc_</span>'), 'The long name has no place to break');
});

test('a post links to its theme and public related articles and keeps its full headline', () => {
  const html = readFileSync(join(copy, 'dist/posts/public-post/index.html'), 'utf8');
  assert.match(html, /<title>Short title<\/title>/);
  assert.match(html, /<meta property="og:title" content="Short title">/);
  assert.match(html, /<h1[^>]*>Public post<\/h1>/);
  assert.match(html, /"headline":"Public post"/);
  assert.match(html, /"name":"Context","item":"[^"]*\/themes\/context\/".*"position":3,"name":"Public post"/);
  assert.match(html, /<header[^>]*>[\s\S]*?<a[^>]* href="[^"]*\/themes\/context\/"[^>]*>Context<\/a>/);
  assert.ok(/Updated <time datetime="2026-01-04"[^>]*>Jan 4, 2026<\/time>/.test(html), 'The post has no correct Updated line');
  assert.match(html, /"dateModified":"2026-01-04T/);
  assert.match(html, /Related articles<\/h2>[\s\S]*?<a[^>]* href="[^"]*\/posts\/old-release\/"/);
});

test('a drafts build links to draft themes and related articles, but does not put them in the sitemap', () => {
  const { status, output } = build('--mode', 'drafts', '--outDir', 'dist-drafts');
  assert.equal(status, 0, output.slice(-2000));
  const read = (file: string) => readFileSync(join(copy, 'dist-drafts', file), 'utf8');
  assert.ok(read('index.html').includes('/themes/safety/'));
  assert.match(read('themes/safety/index.html'), /<meta name="robots" content="noindex">/);
  const html = read('posts/public-post/index.html');
  assert.match(html, /Related articles<\/h2>[\s\S]*?\/posts\/secret-draft\/[\s\S]*?\/posts\/old-release\//);
  assert.ok(!read('sitemap.xml').includes('/themes/safety/'));
  assert.ok(!read('sitemap.xml').includes('/posts/secret-draft/'));
});

test('a post about an old release gives the reader both dates, and gives machines only the true one', () => {
  const read = (file: string) => readFileSync(join(copy, 'dist', file), 'utf8');
  const html = read('posts/old-release/index.html');
  const text = html.replace(/<style[\s\S]*?<\/style>|<[^>]+>/g, '').replace(/\s+/g, ' ');
  assert.ok(text.includes('About skim 1.10.0, released January 2, 2026. Written March 2026.'));
  assert.match(html, /"datePublished":"2026-03-04T/);
  assert.match(html, /<meta property="article:published_time" content="2026-03-04T/);
  assert.match(read('rss.xml'), /old-release\/<\/link>[\s\S]*?<pubDate>Wed, 04 Mar 2026/);
  assert.match(read('sitemap.xml'), /old-release\/<\/loc><lastmod>2026-03-04</);
  assert.match(read('posts/old-release.md'), /About: skim 1\.10\.0, released 2026-01-02 {2}\nPublished: 2026-03-04/);
});

test('a post about a release links to its note, or to the project page if there is no note', () => {
  const read = (id: string) => readFileSync(join(copy, `dist/posts/${id}/index.html`), 'utf8');
  assert.ok(read('old-release').includes(`href="${site.base}/projects/skim/#v1.10.0"`));
  assert.ok(read('no-note').includes(`href="${site.base}/projects/townhall/"`));
});

test('releases show on the time line and on the page of their project, drafts do not', () => {
  const read = (file: string) => readFileSync(join(copy, 'dist', file), 'utf8');
  const all = read('releases/index.html');
  const versions = [...all.matchAll(/projects\/skim\/#v([\d.]+)"/g)].map(([, version]) => version);
  assert.deepEqual(versions, ['11.0.0', '1.10.0']);
  assert.ok(!/Markdown Script<\/span> 0\.1\.0/.test(all));
  assert.ok(!read('projects/mds/index.html').includes('0.1.0'));
  const project = read('projects/skim/index.html');
  assert.match(project, /id="v1\.10\.0"/);
  assert.match(project, /Reads <code[^>]*>code<\/code> faster/);
  assert.match(project, /posts\/old-release\/"/);
});

test('each place that lists our tools has all projects, also a project with no release and no post', () => {
  for (const dist of ['dist-drafts', 'dist']) assert.deepEqual(missingProjects(join(copy, dist)), [], dist);
  const project = readFileSync(join(copy, 'dist/projects/archive/index.html'), 'utf8');
  assert.ok(project.includes('href="https://github.com/dean0x/archive/releases"'));
  assert.ok(!project.includes('id="releases"'), 'The page shows an empty list of releases');
});

test('an early project has its label, and no link to a repo', () => {
  for (const key of EARLY) {
    const html = readFileSync(join(copy, `dist/projects/${key}/index.html`), 'utf8');
    assert.match(html, /Early<span[^>]*>, not released yet</);
    assert.ok(!html.includes(`github.com/dean0x/${key}`) && !html.includes('codeRepository'), key);
  }
});

test('a link card shows its target, on the page and in the Markdown file, but not a draft', () => {
  const html = readFileSync(join(copy, 'dist/posts/cards/index.html'), 'utf8');
  const cards = [...html.matchAll(/<a class="link-card" href="([^"]*)"/g)].map(([, href]) => href);
  assert.deepEqual(cards, [`${site.base}/posts/public-post/`, `${site.base}/projects/skim/#v1.10.0`]);
  const markdown = readFileSync(join(copy, 'dist/posts/cards.md'), 'utf8');
  assert.match(markdown, /\[Public post\]\(https:\/\/[^)]*\/posts\/public-post\/\): A description/);
});

test('an old page takes the reader to its new address and shows the same card, and an old file is a real copy', () => {
  const read = (file: string) => readFileSync(join(copy, 'dist', file), 'utf8');
  const [old, page] = [read('blog/about/index.html'), read('about/index.html')];
  assert.ok(old.includes(`<script>location.replace("${site.base}/about/" + location.search + location.hash)</script>`));
  assert.ok(old.includes(`<noscript><meta http-equiv="refresh" content="0; url=${site.base}/about/"></noscript>`));
  assert.ok(old.includes(`<link rel="canonical" href="${site.origin}${site.base}/about/">`));
  assert.ok(!old.includes('noindex') && old.includes(`<a href="${site.base}/about/">`));
  for (const name of ['og:title', 'og:url', 'og:image', 'twitter:card']) {
    const tag = new RegExp(`<meta (?:name|property)="${name}" [^>]*>`);
    assert.equal(tag.exec(old)?.[0], tag.exec(page)?.[0], name);
  }
  assert.equal(read('blog/rss.xml'), read('rss.xml'));
  assert.ok(existsSync(join(copy, 'dist/blog/og/about.png')));
});

test('the feed has the new address of an article, and the id from before the move', () => {
  const feed = readFileSync(join(copy, 'dist/rss.xml'), 'utf8');
  assert.ok(feed.includes(`<link>${site.origin}${site.base}/posts/public-post/</link>`));
  assert.ok(feed.includes('<guid isPermaLink="false">https://dean0x.github.io/blog/posts/public-post/</guid>'));
  assert.equal(feed.match(/<guid/g)?.length, feed.match(/<item>/g)?.length);
});

test('each link goes to a full https address, a page of the site or a part of a page', () => {
  checkLinks(join(copy, 'dist'));
});

test('each public page has a title, a text, a link and a picture of its own for the networks', () => {
  const dist = join(copy, 'dist');
  checkSharing(dist);
  const picture = (page: string) => /<meta property="og:image" content="[^"]*\/og\/([^"?]+)\.png\?v=/.exec(readFileSync(join(dist, page), 'utf8'))?.[1];
  const names = ['index', 'about', 'releases', 'themes/context', 'projects/skim'];
  assert.deepEqual(names.map((name) => picture(name === 'index' ? 'index.html' : `${name}/index.html`)), names);
  assert.equal(picture('posts/public-post/index.html'), 'public-post');
});

test('the check finds a page without a picture, a wrong picture and an old version mark', () => {
  const dist = join(copy, 'dist-sharing');
  const page = join(dist, 'posts/public-post/index.html');
  const image = join(dist, 'og/public-post.png');
  cpSync(join(copy, 'dist'), dist, { recursive: true });
  const [html, png] = [readFileSync(page, 'utf8'), readFileSync(image)];
  writeFileSync(page, html.replace(/<meta property="og:image" [^>]*>/, ''));
  assert.match(sharingProblems(dist).join('\n'), /^posts\/public-post\/index\.html: no og:image$/m);
  writeFileSync(page, html);
  writeFileSync(image, Buffer.concat([png, Buffer.from('changed')]));
  assert.match(sharingProblems(dist).join('\n'), /the version mark of .* does not belong to the picture/);
  writeFileSync(image, 'not a picture');
  assert.match(sharingProblems(dist).join('\n'), /is not a PNG, not 1200x630/);
  rmSync(image);
  assert.match(sharingProblems(dist).join('\n'), /is not in the build/);
});

test('the share links of a post hold its title and its full address', () => {
  const html = readFileSync(join(copy, 'dist/posts/public-post/index.html'), 'utf8');
  const links = [...html.slice(html.indexOf('id="share"')).matchAll(/<a href="([^"]+)" target="_blank"/g)].map(([, href = '']) => new URL(href.replaceAll('&amp;', '&').replaceAll('&#38;', '&')));
  const address = `${site.origin}${site.base}/posts/public-post/`;
  assert.deepEqual(links.map(({ host }) => host), ['x.com', 'www.linkedin.com', 'bsky.app']);
  const [x, linkedin, bluesky] = links;
  assert.deepEqual([...x!.searchParams], [['text', 'Public post'], ['url', address], ['via', 'Deanshrn']]);
  assert.deepEqual([...linkedin!.searchParams], [['url', address]]);
  assert.deepEqual([...bluesky!.searchParams], [['text', `Public post\n${address}`]]);
});

test('the profiles on X, GitHub and LinkedIn are together on each page, in the command menu and in the data for search and sharing', () => {
  const dist = join(copy, 'dist');
  const profiles = ['https://x.com/deanshrn', 'https://github.com/dean0x', 'https://www.linkedin.com/in/deanshrn/'];
  /** The links with rel="me", in the order of the page. */
  const mine = (html: string): string[] => [...html.matchAll(/<a[^>]* rel="me"[^>]*>/g)].map(([tag]) => /href="([^"]*)"/.exec(tag)?.[1] ?? '');
  const files = readdirSync(dist, { recursive: true, encoding: 'utf8' });
  const read = (file: string) => readFileSync(join(dist, file), 'utf8');
  for (const page of sitePages(dist)) {
    const html = read(page);
    const footer = html.slice(html.lastIndexOf('<footer'));
    assert.deepEqual(mine(footer), profiles, `${page} does not have the three profiles in the footer`);
    assert.match(footer, /<a[^>]* href="https:\/\/x\.com\/deanshrn"[^>]*>@Deanshrn</, page);
    const links = (html.match(/<a[^>]*>/g) ?? []).filter((tag) => profiles.some((url) => tag.includes(`href="${url}"`)));
    assert.equal(links.length, mine(html).length, `${page} has a profile link without rel="me"`);
    assert.equal(links.length % profiles.length, 0, `${page} has a place without all three profiles`);
    for (const name of ['twitter:site', 'twitter:creator']) {
      assert.ok(html.includes(`<meta name="${name}" content="@Deanshrn">`), `${page} has no ${name}`);
    }
    for (const [, sameAs = ''] of html.matchAll(/"sameAs":(\[[^\]]*\])/g)) {
      assert.deepEqual(JSON.parse(sameAs), profiles, page);
    }
  }
  for (const page of ['index.html', 'about/index.html', 'posts/public-post/index.html']) {
    assert.ok(read(page).includes('"sameAs"'), `${page} has no sameAs`);
  }
  for (const page of ['about/index.html', 'posts/public-post/index.html']) {
    const html = read(page);
    assert.deepEqual(mine(html.slice(html.indexOf('<main'), html.indexOf('</main>'))), profiles, page);
  }
  const scripts = files.filter((file) => file.endsWith('.js')).map(read);
  for (const url of profiles) {
    assert.ok(read('llms.txt').includes(`](${url})`), `llms.txt does not have ${url}`);
    assert.ok(scripts.some((script) => script.includes(url)), `the command menu does not have ${url}`);
  }
});

test('each page says how to reuse the articles, with a link to the license', () => {
  const dist = join(copy, 'dist');
  for (const page of sitePages(dist)) {
    const html = readFileSync(join(dist, page), 'utf8');
    const footer = html.slice(html.lastIndexOf('<footer'));
    assert.match(footer, /with the name Dean Sharon and a link, not for business use:&nbsp;<a[^>]* href="https:\/\/creativecommons\.org\/licenses\/by-nc\/4\.0\/"[^>]*>CC BY-NC 4\.0</, page);
  }
});

for (const [name, fields] of [
  ['a missing description', valid.replace(/description.*\n/, '')],
  ['an unknown field', `${valid}\nauthor: x`],
  ['a date that is not a date', valid.replace('2026-01-02', 'soon')],
] as const) {
  test(`${name} stops the build`, () => {
    writeFileSync(join(posts, 'public-post.md'), post(fields));
    const { status, output } = build();
    writeFileSync(join(posts, 'public-post.md'), post(valid));
    assert.notEqual(status, 0);
    assert.match(output, /public-post/);
  });
}

for (const [fields, message] of [
  ['theme: not-a-theme', /not-a-theme/],
  ['related: [no-post-here, public-post]', /no post named "no-post-here"/],
  ['related: [bad-post, public-post]', /itself.*"bad-post"/],
  ['related: [public-post, public-post]', /different/],
  ['related: []', /at least 1|>=1/],
  ['seoTitle: "' + 'x'.repeat(61) + '"', /at most 60|<=60/],
  ['checkAgain: soon', /checkAgain/],
] as const) {
  test(`invalid post data stops the build: ${fields}`, () => {
    const file = join(posts, 'bad-post.md');
    writeFileSync(file, post(`${valid.replace('draft: false', 'draft: true')}\n${fields}`));
    const { status, output } = build();
    rmSync(file);
    assert.notEqual(status, 0);
    assert.match(output, /bad-post\.md/);
    assert.match(output, message);
  });
}

test('a theme of a public post without its text stops the build', () => {
  writeFileSync(join(posts, 'public-post.md'), post(`${valid}\ntheme: prompts-as-code`));
  const { status, output } = build();
  assert.notEqual(status, 0);
  assert.match(output, /themes\/prompts-as-code\.md: a post has this theme/);
});

test('an old address without a page stops the build', () => {
  writeFileSync(join(posts, 'public-post.md'), post(valid));
  oldAddresses(['posts/gone/']);
  const { status, output } = build();
  oldAddresses(['']);
  assert.notEqual(status, 0);
  assert.match(output, /old-addresses\.json: "posts\/gone\/" is not in the build/);
});

test('a link card to a post that does not exist stops the build', () => {
  writeFileSync(join(posts, 'public-post.md'), post(valid));
  writeFileSync(join(posts, 'cards.mdx'), card('post="nothing-here"'));
  const { status, output } = build();
  rmSync(join(posts, 'cards.mdx'));
  assert.notEqual(status, 0);
  assert.match(output, /no post named "nothing-here"/);
});

test('each template builds as it is, and each link in it has a target', { skip: !hasTemplates }, () => {
  const templates = join(copy, 'templates');
  const names = readdirSync(templates);
  assert.deepEqual(names.toSorted(), ['essay.mdx', 'feature.mdx', 'guide.mdx', 'recap.mdx', 'release-note.md']);
  const copies = names.map((name) => [join(templates, name), name === 'release-note.md' ? join(releases, 'devflow/1.0.0.md') : join(posts, `template-${name}`)] as const);
  for (const [from, to] of copies) cpSync(from, to, { recursive: true });
  const { status, output } = build('--mode', 'drafts', '--outDir', 'dist-templates');
  for (const [, to] of copies) rmSync(to);
  assert.equal(status, 0, output.slice(-2000));
  checkLinks(join(copy, 'dist-templates'));
});

for (const [name, id, text, message] of [
  ['a release in the wrong folder', 'mds/1.10.0', note(), /the path must be skim\/1\.10\.0\.md/],
  ['a release that links to a post that does not exist', 'skim/1.10.0', note('post: nothing-here\n'), /no post with the name "nothing-here"/],
  ['a release with another date than its post', 'skim/1.10.0', note().replace('2026-01-02', '2026-01-05'), /the post "old-release" has 2026-01-02/],
  ['a version that starts with v', 'skim/v1.10.0', note().replace('version: 1.10.0', 'version: v1.10.0'), /without "v"/],
] as const) {
  test(`${name} stops the build`, () => {
    writeFileSync(join(posts, 'public-post.md'), post(valid));
    rmSync(releases, { recursive: true, force: true });
    release(id, text);
    const { status, output } = build();
    assert.notEqual(status, 0);
    assert.match(output, message);
  });
}
