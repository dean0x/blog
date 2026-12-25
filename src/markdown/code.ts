/**
 * Build-time code blocks. Shiki finds the tokens; this file turns them into short class names
 * and wraps the block in a figure. The colors live in src/styles/code.css.
 *
 * Fence options, after the language:
 *   title="src/app.ts"   caption
 *   {2,5-7}              marked lines
 *   ins={3} del={4}      added and removed lines
 *   nonum                no line numbers
 *   wrap                 long lines break, for prose in a code block. A diff always has this.
 * The language `console` is terminal output: a line that starts with "$ " is a command.
 * The language `diff` reads the + and - at the start of each line.
 * A title is in capitals, but a file, a command or other code in it keeps its letters.
 */
import type { Element, ElementContent, Text } from 'hast';
import type { ShikiTransformer, ThemeRegistrationRaw } from 'shiki';

import { codeParts, partNodes, promptParts } from './names.ts';

// Each color is only a key: the transformer replaces it with a class name.
const CLASS_BY_COLOR: Readonly<Record<string, string>> = {
  '#000001': 'c', // comment
  '#000002': 'k', // keyword
  '#000003': 's', // string
  '#000004': 'n', // number, constant
  '#000005': 'f', // function
  '#000006': 't', // type
  '#000007': 'p', // punctuation, operator
};

const rule = (scope: string[], foreground: string) => ({ scope, settings: { foreground } });

export const codeTheme: ThemeRegistrationRaw = {
  name: 'blog',
  type: 'dark',
  fg: '#000000',
  bg: '#ffffff',
  settings: [
    { settings: { foreground: '#000000', background: '#ffffff' } },
    rule(['punctuation', 'meta.brace', 'keyword.operator'], '#000007'),
    rule(['variable', 'variable.other', 'variable.parameter', 'support.variable', 'meta.embedded', 'meta.template.expression'], '#000000'),
    rule(['keyword', 'storage', 'keyword.operator.new', 'keyword.operator.expression', 'entity.name.tag', 'markup.heading', 'entity.name.section'], '#000002'),
    rule(['string', 'punctuation.definition.string', 'markup.inline.raw', 'markup.fenced_code'], '#000003'),
    rule(['constant', 'constant.numeric', 'constant.language', 'support.constant', 'constant.other.option'], '#000004'),
    rule(['entity.name.function', 'support.function', 'meta.function-call entity.name.function', 'entity.name.command'], '#000005'),
    rule(['entity.name.type', 'entity.name.class', 'support.type', 'support.class', 'entity.other.attribute-name', 'support.type.property-name'], '#000006'),
    rule(['comment', 'punctuation.definition.comment'], '#000001'),
  ],
};

interface FenceOptions {
  readonly title: string | undefined;
  readonly marked: ReadonlySet<number>;
  readonly inserted: ReadonlySet<number>;
  readonly deleted: ReadonlySet<number>;
  readonly numbered: boolean;
  readonly wrapped: boolean;
}

const MAX_LINE = 5000;

const parseLines = (list: string | undefined): ReadonlySet<number> => {
  const lines = new Set<number>();
  for (const part of list?.split(',') ?? []) {
    const [from = 0, to = from] = part.split('-').map(Number);
    for (let line = from; line > 0 && line <= Math.min(to, MAX_LINE); line++) lines.add(line);
  }
  return lines;
};

export const parseFence = (meta: string): FenceOptions => {
  const title = /(?:^|\s)title="([^"]*)"/.exec(meta)?.[1];
  const rest = meta.replace(/title="[^"]*"/, '');
  return {
    title,
    marked: parseLines(/(?:^|\s)\{([\d,\s-]+)\}/.exec(rest)?.[1]),
    inserted: parseLines(/(?:^|\s)ins=\{([\d,\s-]+)\}/.exec(rest)?.[1]),
    deleted: parseLines(/(?:^|\s)del=\{([\d,\s-]+)\}/.exec(rest)?.[1]),
    numbered: !/(?:^|\s)nonum(?:\s|$)/.test(rest),
    wrapped: /(?:^|\s)wrap(?:\s|$)/.test(rest),
  };
};

const text = (value: string): Text => ({ type: 'text', value });
const element = (tagName: string, properties: Element['properties'], children: ElementContent[]): Element => ({
  type: 'element',
  tagName,
  properties,
  children,
});
const isElement = (node: ElementContent): node is Element => node.type === 'element';
const plainText = (node: ElementContent): string =>
  node.type === 'text' ? node.value : isElement(node) ? node.children.map(plainText).join('') : '';

const lineClass = (line: Element, number: number, lang: string, fence: FenceOptions): string => {
  const start = plainText(line)[0];
  if (fence.inserted.has(number) || (lang === 'diff' && start === '+')) return 'l ins';
  if (fence.deleted.has(number) || (lang === 'diff' && start === '-')) return 'l del';
  return fence.marked.has(number) ? 'l mark' : 'l';
};

const terminalLine = (line: Element): Element => {
  const value = plainText(line);
  return value.startsWith('$ ')
    ? element('span', { class: 'l cmd' }, [text(value.slice(2))])
    : element('span', { class: 'l out' }, [text(value)]);
};

/** The programs whose commands appear in titles. */
const PROGRAMS = ['bash', 'cargo', 'claude', 'codex', 'decided', 'devflow', 'factory', 'git', 'mds', 'npm', 'npx', 'skim', 'subswitch', 'tokenmeter', 'townhall'];

/** The code in a title. Each line finds one kind. */
const CODE_IN_TITLE = new RegExp(
  [
    /'[^']*\{\{[^']*'/, // a quoted template: 'Hello {{name}}'
    /^.*\{\{\w+\}\}.*?(?= {2})/, // a template before two spaces
    /\{\{[^}]*\}\}/, // {{name}}
    /\b[a-z]\w*: undefined\b/, // name: undefined
    new RegExp(`(?<![\\w-])(?:${PROGRAMS.join('|')}) (?!v\\d)[a-z][^,(]*[^\\s,(]`), // townhall log --graph
    /[^\s,()']*\/[^\s,()']+/, // src/app.ts, /clear
    /[\w.-]*\.[a-z]\w*/, // CLAUDE.md
    /(?<![\w-])--?[a-z][\w-]*/, // --graph
    /\b(?=[a-f]*\d)[\da-f]{7,}\b/, // the id of a commit
    /\b[a-z]+[A-Z][a-z]\w*/, // gateLevel
  ].map(({ source }) => source).join('|'),
  'g',
);

export const titleNodes = (title: string): ElementContent[] => {
  const nodes: ElementContent[] = [];
  let end = 0;
  for (const { 0: code, index } of title.matchAll(CODE_IN_TITLE)) {
    if (index > end) nodes.push(text(title.slice(end, index)));
    nodes.push(element('span', { class: 'exact' }, partNodes(codeParts(code))));
    end = index + code.length;
  }
  return end < title.length ? [...nodes, text(title.slice(end))] : nodes;
};

const wholeNames = (nodes: readonly ElementContent[]): ElementContent[] =>
  nodes.flatMap((node) => (node.type === 'text' ? partNodes(promptParts(node.value)) : isElement(node) ? [{ ...node, children: wholeNames(node.children) }] : [node]));

/** The sign of a changed line, its indentation and the start of its text stay together. A line could break after the indentation, and then the sign stands alone. */
const withSign = (line: Element): Element => {
  const [sign, start, next, ...rest] = line.children;
  if (!sign || !isElement(sign) || start?.type !== 'text') return line;
  const [, indent, first = ''] = /^(\s+)(\S?)/u.exec(start.value) ?? [];
  if (!indent || (!first && !next)) return line;
  const after = start.value.slice(indent.length + first.length);
  const children = first
    ? [element('span', { class: 'start' }, [text(indent + first)]), ...(after ? [text(after)] : []), ...(next ? [next] : [])]
    : [element('span', { class: 'start' }, [text(indent), ...(next ? [next] : [])])];
  return { ...line, children: [sign, ...children, ...rest] };
};

const copyButton = (): Element =>
  element('button', { type: 'button', class: 'copy', 'aria-label': 'Copy code' }, [element('span', { class: 'copy-icon' }, [])]);

export const codeTransformer: ShikiTransformer = {
  name: 'blog-code',
  span(node) {
    const color = /color:(#\w{6})/i.exec(String(node.properties['style'] ?? ''))?.[1]?.toLowerCase();
    const name = color && CLASS_BY_COLOR[color];
    delete node.properties['style'];
    if (name) node.properties['class'] = name;
  },
  root(root) {
    const lang = this.options.lang;
    const fence = parseFence(String(this.options.meta?.__raw ?? ''));
    const terminal = lang === 'console';
    // The two sides of a change must both be in view.
    const wrapped = fence.wrapped || lang === 'diff';
    const pre = root.children.find((node): node is Element => node.type === 'element' && node.tagName === 'pre');
    const code = pre?.children.find((node): node is Element => isElement(node) && node.tagName === 'code');
    if (!pre || !code) return;

    // Each line is a block of its own, so the line breaks between them are not needed.
    const lines = code.children.filter(isElement).map((line, index) => {
      if (terminal) return terminalLine(line);
      // Tokens without a class need no element around them.
      const children = line.children.map((node) => (isElement(node) && !node.properties['class'] ? text(plainText(node)) : node));
      return element('span', { class: lineClass(line, index + 1, lang, fence) }, children);
    });
    const whole = wrapped ? wholeNames(lines) : lines;
    code.children = lang === 'diff' ? whole.map((line) => (isElement(line) ? withSign(line) : line)) : whole;
    pre.properties = { tabindex: '0', 'data-lang': lang };

    const kind = terminal ? 'code term' : fence.numbered && code.children.length > 1 ? 'code num' : 'code';
    const caption = fence.title ?? (terminal ? 'Terminal' : undefined);
    const children = caption
      ? [element('figcaption', {}, [element('span', {}, titleNodes(caption)), copyButton()]), pre]
      : [pre, copyButton()];
    root.children = [element('figure', { class: wrapped ? `${kind} wrap` : kind }, children)];
  },
};
