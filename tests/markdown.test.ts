import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ElementContent } from 'hast';
import { markdownToHtml } from 'satteri';
import { codeToHtml } from 'shiki';

import { toMarkdown } from '../src/lib/markdown.ts';
import { codeTheme, codeTransformer, parseFence, titleNodes } from '../src/markdown/code.ts';
import { textParts } from '../src/markdown/names.ts';
import { prosePlugins } from '../src/markdown/prose.ts';

const HOME = 'https://example.com/blog/';

test('imports, component tags and drawings go; their text stays', () => {
  const body = [
    "import Aside from '@post/Aside.astro';",
    '',
    '<Aside kind="tip" title="Raw output">',
    'Read it.',
    '</Aside>',
    '<Clip src={clip} label="A terminal" caption="One value." />',
    "<Steps label=\"Flow\" steps={[{ title: 'Ask', text: 'The agent asks.' }]}>",
    '<svg><text>drawing</text></svg>',
    '</Steps>',
  ].join('\n');
  assert.equal(
    toMarkdown(body, HOME),
    '**Raw output**\n\nRead it.\n\nA terminal\n\nOne value.\n\nFlow\n\n1. **Ask.** The agent asks.',
  );
});

test('the values of a meter, a chart and a playground stay', () => {
  const body = [
    '<Meter label="Output" unit="tokens" items={[{ name: \'full\', value: 867 }, { name: "types", value: 10 }]} caption="Counts." />',
    '<Chart kind="line" label="By month" unit="releases" series={[\'skim\', \'mds\']} data={[',
    "  ['Jan', 3, 0.5], ['Feb', 5, 2],",
    ']} />',
    '<Chart kind="bars" label="All" unit="releases" data={[["Mar", 7]]} />',
    '<Playground label="Modes" control="Mode" prefix="skim a.ts --mode=">',
    '<Variant name="types" value="10 tokens">',
    '',
    'One type.',
    '',
    '</Variant>',
    '</Playground>',
  ].join('\n');
  assert.equal(
    toMarkdown(body, HOME),
    [
      'Output\n\nCounts.\n\n- full: 867 tokens\n- types: 10 tokens',
      'By month\n\n|  | skim | mds |\n| --- | ---: | ---: |\n| Jan | 3 | 0.5 |\n| Feb | 5 | 2 |',
      'All\n\n|  | releases |\n| --- | ---: |\n| Mar | 7 |',
      'Modes\n\n`skim a.ts --mode=…`',
      '**types** (10 tokens)\n\nOne type.',
    ].join('\n\n'),
  );
});

test('the best column of a comparison has a mark, and comments go', () => {
  const body = '{/* Two lines\nfor the writer. */}\n<Compare best="2" caption="Pick A.">\n\n| | A | B |\n| --- | --- | --- |\n| Fast | yes | no |\n\n</Compare>';
  assert.equal(toMarkdown(body, HOME), 'Pick A.\n\n| | A (recommended) | B |\n| --- | --- | --- |\n| Fast | yes | no |');
});

test('a link card becomes a link, and a draft gives nothing', () => {
  const body = 'Before.\n\n<LinkCard release="skim/2.9.0" />\n\n<LinkCard post="secret" />\n\nAfter `<LinkCard post="x" />`.';
  const text = toMarkdown(body, HOME, ({ release }) => (release ? `[${release}](/projects/skim/)` : ''));
  assert.equal(text, `Before.\n\n[skim/2.9.0](${HOME}projects/skim/)\n\nAfter \`<LinkCard post="x" />\`.`);
});

test('code blocks stay as they are', () => {
  const code = "```tsx\nimport A from 'a';\n<Aside title=\"x\" />\n```";
  assert.equal(toMarkdown(`Text\n\n${code}\n`, HOME), `Text\n\n${code}`);
});

test('tags in inline code stay', () => {
  const body = 'Run `uvx <package>` or `skim a.ts --mode=<mode>`. <em>Then</em> read `Promise<Post>` at <https://a.example/>.';
  assert.equal(toMarkdown(body, HOME), body.replace('<em>Then</em>', 'Then'));
});

test('links inside the site get the full address', () => {
  assert.equal(toMarkdown('[About](/about/) [Other](https://a.example/)', HOME), `[About](${HOME}about/) [Other](https://a.example/)`);
});

test('fence options', () => {
  const fence = parseFence('title="src/a b.ts" {2,5-7} ins={3} del={4} nonum');
  assert.equal(fence.title, 'src/a b.ts');
  assert.deepEqual([...fence.marked], [2, 5, 6, 7]);
  assert.deepEqual([[...fence.inserted], [...fence.deleted], fence.numbered], [[3], [4], false]);
  assert.deepEqual([...parseFence('ins={3}').marked], []);
  assert.deepEqual([parseFence('title="wrap it"').wrapped, parseFence('title="a" wrap').wrapped], [false, true]);
});

const toHtml = async (markdown: string) => (await markdownToHtml(markdown, { hastPlugins: prosePlugins })).html;

test('the text of a heading is one box, with its code inside and its link after it', async () => {
  const html = await toHtml('## Start with the `true` groups');
  assert.match(html, /<h2 id="start-with-the-true-groups"><span>Start with the <code[^>]*>true<\/code> groups<\/span><a class="anchor" href="#start-with-the-true-groups" aria-label="Link to section: Start with the true groups"><\/a><\/h2>/);
});

test('a name stays in one line, and a long one breaks only where a part of it ends', async () => {
  const command = await toHtml('Run `kimi login --region mainland-cn`.');
  assert.match(command, /<span class="whole">--region<\/span> <span class="whole">mainland-cn<\/span>/);
  assert.match(await toHtml('Use `devflow-kit@latest`.'), /<code class="whole">devflow-kit@latest<\/code>/);
  assert.match(await toHtml('Set `literal-credential-header`.'), /<code><span class="fit">literal-credential-header<\/span><\/code>/);
  const path = await toHtml('Read `.devflow/features/hud-status-line/KNOWLEDGE.md`.');
  assert.match(path, /<span class="whole">hud-status-line\/<\/span><wbr class="joint"><span class="whole">KNOWLEDGE.md<\/span>/);
});

test('an option and a name in a sentence stay in one line, and other text does not change', async () => {
  const html = await toHtml('Search for zotero-mcp-server and CVE-2026-105519, on-demand.');
  assert.equal(html.trim(), '<p>Search for <span class="whole">zotero-mcp-server</span> and <span class="whole">CVE-2026-105519</span>, on-demand.</p>');
  assert.deepEqual(textParts('You do not need --dangerously-skip-permissions here.').map(({ className }) => className), [undefined, 'fit', undefined]);
});

test('in a table a package and a file stay in one line, and a command can break after its colon', async () => {
  const html = await toHtml('| A | B | C |\n| --- | --- | --- |\n| `/devflow:plan` | `@mdscript/webpack-loader` | `.townhall/agents/` |');
  assert.match(html, /<code><span class="whole">\/devflow:<\/span><wbr class="joint"><span class="whole">plan<\/span><\/code>/);
  assert.match(html, /<code><span class="whole">@mdscript\/webpack-loader<\/span><\/code>/);
  assert.match(html, /<code><span class="whole">\.townhall\/agents\/<\/span><\/code>/);
});

test('the lines of a diff break, and other code keeps its long lines', async () => {
  const draw = (lang: string) => codeToHtml('-Never do it.\n+Never do it --dry-run.', { lang, theme: codeTheme, transformers: [codeTransformer] });
  const diff = await draw('diff');
  assert.match(diff, /<figure class="code num wrap">/);
  assert.match(diff, /<span class="l del">/);
  assert.match(diff, /<span class="whole">--dry-run<\/span>/);
  assert.match(await draw('text'), /<figure class="code num">/);
});

test('the sign of a changed line stays with the start of its text', async () => {
  const html = await codeToHtml('-  expect(total).toBe(30.5);\n+  --dry-run\n+  a\n+Text', { lang: 'diff', theme: codeTheme, transformers: [codeTransformer] });
  assert.match(html, /<span class="start">  e<\/span>xpect\(total\)/);
  assert.match(html, /<span class="start">  <span class="whole">--dry-run<\/span><\/span>/);
  assert.match(html, /<span class="start">  a<\/span><\/span>/);
  assert.match(html, /<\/span>Text<\/span>/);
});

/** The parts of a title that keep their letters. */
const exact = (title: string): readonly string[] => {
  const textOf = (node: ElementContent): string => (node.type === 'text' ? node.value : node.type === 'element' ? node.children.map(textOf).join('') : '');
  const nodes = titleNodes(title);
  assert.equal(nodes.map(textOf).join(''), title);
  return nodes.filter((node) => node.type === 'element').map(textOf);
};

test('code in a title keeps its letters, and the other words do not', () => {
  const titles: readonly (readonly [string, ...string[]])[] = [
    ['The same file, with {{tol}} in the loop', '{{tol}}'],
    ["The fields of the error for 'Hello {{name}}'", "'Hello {{name}}'"],
    ['Dear {{name}}, hello.  with name: undefined', 'Dear {{name}}, hello.', 'name: undefined'],
    ['~/.zshrc or ~/.bashrc', '~/.zshrc', '~/.bashrc'],
    ['CLAUDE.md, shortened', 'CLAUDE.md'],
    ['townhall log --graph (the same example data)', 'townhall log --graph'],
    ['devflow design --status, 3.32.0', 'devflow design --status'],
    ['After /clear', '/clear'],
    ['gateLevel is Lean', 'gateLevel'],
    ['skim 3.16.0, subswitch v0.15.1, December 2026'],
    ['A Claude Code session on macOS'],
    ['Example data, shortened'],
  ];
  for (const [title, ...code] of titles) assert.deepEqual(exact(title), code, title);
});


