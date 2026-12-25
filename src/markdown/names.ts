/** Keeps a name in one line: a command option, a package, a file, a rule. A name that is too long breaks where one of its parts ends. */
import type { Element, ElementContent } from 'hast';

/** This many characters fit in one line on the smallest phone, also in a list. */
export const SHORT = 24;
/** This many characters fit in one line at 360px, also in a list. */
const LONG = 32;

/** Part of a text. A part with a class stays in one line. On a phone, the text can break before a part with `joint`. */
export interface Part {
  readonly text: string;
  readonly className?: 'whole' | 'fit';
  readonly joint?: true;
}

/** The browser can break a line at one of these characters. */
const CAN_BREAK = /[^\p{L}\p{N}]/u;
/** The ends of the parts of a long name, the best place first. The `/` that starts a command is not one. */
const ENDS = [/(?<=[^\s/]\/)(?=[^\s/])/, /(?<=\S[:=])(?=[\w<"])/, /(?<=\S_)(?=\w)/];

const oneLine = (text: string): Part => ({ text, className: text.length <= SHORT ? 'whole' : 'fit' });

const splitName = (name: string, max = LONG, level = 0): readonly Part[] => {
  if (name.length <= max) return [CAN_BREAK.test(name) ? oneLine(name) : { text: name }];
  const end = ENDS[level];
  if (!end) return [{ text: name }];
  return name.split(end).flatMap((part, index) => {
    const [first, ...rest] = splitName(part, max, level + 1);
    return first ? [index ? { ...first, joint: true as const } : first, ...rest] : [];
  });
};

const words = (code: string, split: (word: string) => readonly Part[]): readonly Part[] =>
  code.split(/(\s+)/).filter(Boolean).flatMap((word) => (/\s/.test(word) ? [{ text: word }] : split(word)));

/** In code, each word is a name. */
export const codeParts = (code: string): readonly Part[] => words(code, (word) => splitName(word));

/** A column of a table is narrow on a phone, so a command such as `/devflow:plan` can also break after its colon. */
export const cellParts = (code: string): readonly Part[] =>
  words(code, (word) => (/^\/[\w-]+:[\w-]+$/.test(word) ? word.split(/(?<=:)/).map((text, index) => (index ? { ...oneLine(text), joint: true } : oneLine(text))) : splitName(word, SHORT)));

/** In a sentence, these are names: `--an-option`, `CVE-2026-1234`, `name-with-hyphens` and, in a prompt, a path. */
const NAME = /((?<![\w-])--?[a-z][\w-]*|\b[A-Z]+(?:-\d+)+\b|(?<![\w-])[a-z]\w*(?:-\w+){2,}(?![\w-]))/;
const NAME_OR_PATH = /((?<![\w-])--?[a-z][\w=-]*|\b[A-Z]+(?:-\d+)+\b|[^\s`"'(),]*[/_][^\s`"'(),]*[^\s`"'(),.:;]|(?<![\w-])[a-z]\w*(?:-\w+){2,}(?![\w-]))/;

const nameParts = (text: string, names: RegExp): readonly Part[] =>
  text.split(names).flatMap((part, index): readonly Part[] => (index % 2 ? splitName(part) : part ? [{ text: part }] : []));

export const textParts = (text: string): readonly Part[] => nameParts(text, NAME);
export const promptParts = (text: string): readonly Part[] => nameParts(text, NAME_OR_PATH);

const element = (tagName: string, properties: Element['properties'], children: ElementContent[]): Element => ({ type: 'element', tagName, properties, children });

export const partNodes = (parts: readonly Part[]): ElementContent[] =>
  parts.flatMap(({ text, className, joint }): ElementContent[] => [
    ...(joint ? [element('wbr', { className: ['joint'] }, [])] : []),
    className ? element('span', { className: [className] }, [{ type: 'text', value: text }]) : { type: 'text', value: text },
  ]);
