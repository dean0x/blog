/**
 * The open-source projects that posts and releases belong to. The key is the name in the front matter.
 * To add a project, add one entry. Each page that lists our tools reads this list, and `tools/check-projects.ts` proves it.
 */
import { site } from '../site.config.ts';

interface Named {
  readonly name: string;
  /** One to three sentences without the name in front, for the About page and for search results. */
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
    summary: 'powers your enterprise-grade dark factory. The state-of-the-art meta harness for Claude Code, with quality and compliance built in. It knows your code better after every iteration, learns from its mistakes and remembers.',
  },
  skim: {
    name: 'skim',
    repository: github('skim'),
    language: 'Rust',
    summary: 'shows your agents the shape of a whole codebase at a fraction of the tokens. By far the most advanced context optimization engine: code, search, call graphs, command output and git history.',
  },
  mds: {
    name: 'Markdown Script',
    repository: github('markdown-script'),
    language: 'Rust',
    summary: 'turns plain English into a programming language. The evolution of Markdown: prompts you can compose, compile and maintain like software.',
  },
  subswitch: {
    name: 'subswitch',
    repository: github('subswitch'),
    language: 'TypeScript',
    summary: 'puts Codex, Kimi, Grok, Devin, Antigravity and GLM on your Claude Code team. The most powerful model router, on the subscriptions you already pay for.',
  },
  tokenmeter: {
    name: 'tokenmeter',
    repository: github('tokenmeter'),
    language: 'TypeScript',
    summary: 'lets your agents estimate the cost of a job before they start it. The smartest token analytics for coding agents: where your limits stand, what each task used, and where your week will end.',
  },
  townhall: {
    name: 'townhall',
    repository: github('townhall'),
    language: 'TypeScript',
    summary: 'sets the protocol for agents that argue, vote and agree. The toughest debate floor for AI today, and the road to one protocol for whole swarms.',
  },
  factory: {
    name: 'factory',
    repository: github('factory'),
    language: 'TypeScript',
    summary: 'runs a whole team of agents from one conversation. The most efficient way to run your factory: one lead hands out the work, and one command shows it the whole team for almost no tokens.',
  },
  archive: {
    name: 'archive',
    repository: github('archive'),
    language: 'TypeScript',
    summary: 'gives Claude Code a memory that lasts. Every session of your project, with its fixes and its lessons, stays on your machine, searchable and ready for the next one.',
  },
  curation: {
    name: 'curation',
    repository: github('archive'),
    language: 'JavaScript',
    summary: 'teaches Claude Code your project from its own sessions. Built into archive: a correction you repeat becomes a lesson that the next session starts with.',
  },
  mesh: {
    name: 'mesh',
    stage: 'early',
    summary: 'unlocks peer-to-peer communication between agents, across machines and networks. Create self-evolving swarms.',
  },
  decided: {
    name: 'decided',
    stage: 'early',
    summary: 'hands every agent your judgment. Decide once, and they all know what you chose and why.',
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
