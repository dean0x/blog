/** Turns the body of a post into plain Markdown: no imports, no component tags, no drawings. The values in a component stay. */
import type { CardRef } from '@/lib/cards';

/** Gives the Markdown link for a LinkCard, or nothing for a draft. */
type LinkTo = (ref: CardRef) => string;

const FENCE = /(^`{3,}.*\n[\s\S]*?^`{3,}[ \t]*$)/m;

const quoted = (tag: string, name: string): string | undefined => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;

/** `data={[['Jan', 3, 2]]}` as a table, with one column for each series. */
const chartTable = (tag: string): string => {
  const series = /\sseries=\{\[([^\]]*)\]\}/.exec(tag)?.[1] ?? '';
  const names = [...series.matchAll(/(['"])(.*?)\1/g)].map(([, , name = '']) => name);
  const heads = ['', ...(names.length ? names : [quoted(tag, 'unit') ?? ''])];
  const rows = [...tag.matchAll(/\[\s*(['"])(.*?)\1((?:\s*,\s*-?[\d.]+)+)\s*,?\s*\]/g)].map(([, , name = '', values = '']) =>
    row([name, ...values.split(',').slice(1).map((value) => value.trim())]),
  );
  return [row(heads), row(heads.map((_, index) => (index ? '---:' : '---'))), ...rows].join('\n');
};

const meterList = (tag: string): string =>
  [...tag.matchAll(/name:\s*(['"])(.*?)\1,\s*value:\s*(-?[\d.]+)/g)]
    .map(([, , name, value]) => `- ${name}: ${value} ${quoted(tag, 'unit') ?? ''}`.trimEnd())
    .join('\n');

const stepList = (tag: string): string =>
  [...tag.matchAll(/title:\s*(['"])(.*?)\1,\s*text:\s*(['"])(.*?)\3/g)]
    .map(([, , title, , text], index) => `${index + 1}. **${title}.** ${text}`)
    .join('\n');

/** What a component says in its attributes: its title, its values, and what a picture shows. */
const describe = (tag: string, linkTo: LinkTo): string => {
  const name = /^<(\w+)/.exec(tag)?.[1];
  if (name === 'LinkCard') {
    return linkTo({ post: quoted(tag, 'post'), release: quoted(tag, 'release'), project: quoted(tag, 'project') });
  }
  if (name === 'Variant') return `**${quoted(tag, 'name')}** (${quoted(tag, 'value')})`;
  const title = quoted(tag, 'title');
  const prefix = quoted(tag, 'prefix');
  const values = { Steps: stepList, Meter: meterList, Chart: chartTable }[name ?? ''];
  return [
    title && `**${title}**`,
    quoted(tag, 'alt') ?? quoted(tag, 'label'),
    prefix && `\`${prefix}…\``,
    quoted(tag, 'caption'),
    values?.(tag),
  ]
    .filter(Boolean)
    .join('\n\n');
};

const CODE_SPAN = /(`+)(?!`).+?(?<!`)\1(?!`)/;
const COMMENT = /\{\/\*[\s\S]*?\*\/\}/;
const DRAWING = /<svg[\s\S]*?<\/svg>/;
const COMPONENT = /(?<component><[A-Z]\w*(?:"[^"]*"|\{[\s\S]*?\}(?=[\s/>])|[^">{])*>)/;
const TAG = /<\/?[A-Za-z][\w-]*(?:\s[^>]*)?\/?>/;
// One pass from left to right, so a tag inside `code` stays and code inside a tag goes with it.
const MARKUP = new RegExp([CODE_SPAN, COMMENT, DRAWING, COMPONENT, TAG].map(({ source }) => source).join('|'), 'g');

/** Compare marks one column of its table: `<Compare best="2">`. Count from one. */
const markBest = (text: string): string =>
  text.replace(/(<Compare\s[^>]*?best=["{](\d+)["}][^>]*>\s*\n)\|(.+)\|[ \t]*\n/g, (_, tag: string, best: string, heads: string) => {
    const cells = heads.split('|').map((cell, index) => (index + 1 === Number(best) ? `${cell.trimEnd()} (recommended) ` : cell));
    return `${tag}|${cells.join('|')}|\n`;
  });

const withoutComponents = (text: string, linkTo: LinkTo): string =>
  markBest(text.replace(/^import .*\n/gm, '')).replace(MARKUP, (match: string, ...rest: unknown[]) => {
    const { component } = rest.at(-1) as { component?: string };
    if (component) return `\n${describe(component, linkTo)}\n`;
    return match.startsWith('`') ? match : '';
  });

export const toMarkdown = (body: string, home: string, linkTo: LinkTo = () => ''): string =>
  body
    .split(FENCE)
    .map((part) => (part.startsWith('```') ? part : withoutComponents(part, linkTo).replace(/\]\(\/(?!\/)/g, `](${home}`)))
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
