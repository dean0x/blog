import { getCollection, type CollectionEntry } from 'astro:content';
import { fullDate } from '@/lib/dates';
import { projects } from '@/lib/projects';

export type Post = CollectionEntry<'posts'>;

/** Drafts show in `npm run dev` and in the drafts build, never in the production build. */
export const showDrafts: boolean = import.meta.env.DEV || import.meta.env.MODE === 'drafts';

const relatedError = (post: Post, ids: ReadonlySet<string>): string | undefined => {
  const file = post.filePath ?? post.id;
  for (const id of post.data.related ?? []) {
    if (id === post.id) return `${file}: related must not link to the post itself (${JSON.stringify(id)})`;
    if (!ids.has(id)) return `${file}: related has no post named ${JSON.stringify(id)}`;
  }
  return undefined;
};

/** All visible posts, newest first by the day that they are about. */
export const listPosts = async ({ drafts = showDrafts } = {}): Promise<readonly Post[]> => {
  const posts = await getCollection('posts');
  const ids = new Set(posts.map(({ id }) => id));
  for (const post of posts) {
    const error = relatedError(post, ids);
    if (error) throw new Error(error);
  }
  return posts.filter(({ data }) => drafts || !data.draft)
    .toSorted((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id));
};

export const relatedPosts = (post: Post, visible: readonly Post[]): readonly Post[] =>
  (post.data.related ?? []).flatMap((key) => visible.filter(({ id }) => id === key));

export interface YearGroup {
  readonly year: number;
  readonly posts: readonly Post[];
}

export const groupByYear = (posts: readonly Post[]): readonly YearGroup[] =>
  [...Map.groupBy(posts, (post) => post.data.date.getUTCFullYear())].map(([year, group]) => ({ year, posts: group }));

const WORDS_PER_MINUTE = 220;

export const countWords = (markdown: string): number =>
  markdown
    .replace(/^import .*$/gm, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\]\([^)]*\)/g, ']')
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

export const readingMinutes = (markdown: string): number => Math.max(1, Math.round(countWords(markdown) / WORDS_PER_MINUTE));

/** Front matter is plain text: this gives it the same apostrophes as the Markdown body. */
export const typeset = (text: string): string => text.replace(/(\p{L})'(?=\p{L})/gu, '$1’');

/** The true day of the text. "date" can be the day of an old release, so only this one goes to search engines and feeds. */
export const publishedOn = (post: Post): Date => post.data.written ?? post.data.date;

export const lastChange = (post: Post): Date => post.data.updated ?? publishedOn(post);

/** The release that the post is about, for example "skim 2.9.0". */
export const releaseName = ({ data: { project, version } }: Post): string | undefined =>
  project && version ? `${projects[project].name} ${version}` : undefined;

/** The small mark on the index: the project, or else the kind. */
export const markOf = ({ data: { project, kind } }: Post): string | undefined => (project ? projects[project].name : kind);

/** One short label for a share image or a search result. It never shows an old date alone. */
export const labelOf = (post: Post): string => releaseName(post) ?? fullDate(publishedOn(post));
