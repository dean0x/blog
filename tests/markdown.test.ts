import assert from 'node:assert/strict';
import { test } from 'node:test';

import { markdownToHtml } from 'satteri';

import { toMarkdown } from '../src/lib/markdown.ts';
import { parseFence } from '../src/markdown/code.ts';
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

test('an option and a short value with a hyphen stay in one line, and a long name can break', async () => {
  const command = await toHtml('Run `kimi login --region mainland-cn`.');
  assert.match(command, /<span class="whole">--region<\/span> <span class="whole">mainland-cn<\/span>/);
  const quoted = await toHtml('Add `"kimi": { "region": "mainland-cn" }`.');
  assert.match(quoted, /<span class="whole">mainland-cn<\/span>/);
  const long = await toHtml('Read `run-a-claude-code-subagent-on-an-openai-model`.');
  assert.doesNotMatch(long, /whole/);
});

test('a command in a table can break after the colon, but not after its first slash', async () => {
  const html = await toHtml('| A | B |\n| --- | --- |\n| `/devflow:plan` | `src/markdown` |');
  assert.match(html, /<code>\/devflow:<wbr>plan<\/code>/);
  assert.match(html, /<code>src\/<wbr>markdown<\/code>/);
});
