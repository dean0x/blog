/**
 * The open-source projects that posts and releases belong to. The key is the name in the front matter.
 * To add a project, add one entry. Each page that lists our tools reads this list, and `tools/check-projects.ts` proves it.
 */
import { site } from '../site.config.ts';

interface Named {
  readonly name: string;
  /** One or two sentences without the name in front, for the About page and for search results. */
  readonly summary: string;
}

interface Released extends Named {
  readonly stage?: undefined;
  readonly repository: string;
  readonly language: string;
}

/** Not released yet: the site shows the name, the summary and a label. There is no link to a repo, no version and no release. */
interface Early extends Named {
  readonly stage: 'early';
  readonly repository?: undefined;
  readonly language?: undefined;
}

const github = (repository: string): string => `${site.github}/${repository}`;

const entries = {
  devflow: {
    name: 'devflow',
    repository: github('devflow'),
    language: 'TypeScript',
    summary: 'is a toolkit for Claude Code. It takes a change through plan, build, review and pull request.',
  },
  skim: {
    name: 'skim',
    repository: github('skim'),
    language: 'Rust',
    summary: 'is a context optimization engine. It shows coding agents the structure of code and prose in place of the full text.',
  },
  mds: {
    name: 'mdscript',
    repository: github('markdown-script'),
    language: 'Rust',
    summary: 'is a template language for prompts, rules and skills. It compiles to clean Markdown.',
  },
  subswitch: {
    name: 'subswitch',
    repository: github('subswitch'),
    language: 'TypeScript',
    summary: 'is a local relay for Claude Code. It sends a subagent to the model you name, at OpenAI, Kimi or Cursor for example, on the subscriptions you have.',
  },
  tokenmeter: {
    name: 'tokenmeter',
    repository: github('tokenmeter'),
    language: 'TypeScript',
    summary: 'counts the tokens of Claude Code and Codex on your own machine. It shows how much of your limits you used and gives a forecast.',
  },
  townhall: {
    name: 'townhall',
    repository: github('townhall'),
    language: 'TypeScript',
    summary: 'is a command line tool for structured debates between agents. It stores each argument by its content, the way Git does.',
  },
  factory: {
    name: 'factory',
    repository: github('factory'),
    language: 'TypeScript',
    summary: 'runs many Claude Code sessions as one team. A coordinator gives work to the workers, and each worker has its own copy of the project.',
  },
  archive: {
    name: 'archive',
    repository: github('archive'),
    language: 'TypeScript',
    summary: 'keeps your Claude Code sessions on your own machine, with secrets redacted. You and your agents can search them later.',
  },
  curation: {
    name: 'curation',
    repository: github('archive'),
    language: 'JavaScript',
    summary: 'is a library that keeps what a project learned from its agent sessions. The archive command has it built in.',
  },
  mesh: {
    name: 'mesh',
    stage: 'early',
    summary: 'lets Claude Code and Codex sessions on one Mac write to each other and wake each other.',
  },
  decided: {
    name: 'decided',
    stage: 'early',
    summary: 'keeps a log of the decisions that you make with your agents: the question, the options, your answer and your reason.',
  },
} as const satisfies Readonly<Record<string, Released | Early>>;

export type ProjectKey = keyof typeof entries;

export type Project = (Released | Early) & { readonly key: ProjectKey };

export const PROJECTS = Object.keys(entries) as [ProjectKey, ...ProjectKey[]];

export const projects = Object.fromEntries(PROJECTS.map((key) => [key, { key, ...entries[key] }])) as Readonly<Record<ProjectKey, Project>>;

export const isEarly = (key: ProjectKey): boolean => projects[key].stage === 'early';
export const RELEASED = PROJECTS.filter((key) => !isEarly(key));
export const EARLY = PROJECTS.filter(isEarly);

/** The names of the released projects in one line of text: "devflow, skim and archive". */
export const releasedNames = new Intl.ListFormat('en-GB').format(RELEASED.map((key) => projects[key].name));
