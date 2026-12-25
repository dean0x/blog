import { getCollection, type CollectionEntry } from 'astro:content';
import { isoDate } from '@/lib/dates';
import { showDrafts, type Post } from '@/lib/posts';
import { isEarly } from '@/lib/projects';

export type Release = CollectionEntry<'releases'>;

const compareVersions = new Intl.Collator('en', { numeric: true }).compare;

/** A wrong path, a link to a post that does not exist, or two dates for one release stop the build. */
const check = (release: Release, posts: readonly Post[]): void => {
  const { project, version, post, date } = release.data;
  const file = `src/content/releases/${release.id}.md`;
  if (release.id !== `${project}/${version}`) throw new Error(`${file}: the path must be ${project}/${version}.md, like its front matter`);
  if (post && !posts.some(({ id }) => id === post)) throw new Error(`${file}: there is no post with the name "${post}"`);
  if (isEarly(project)) throw new Error(`${file}: ${project} is early in src/lib/projects.ts, so it has no release`);
  const other = posts.find(({ data }) => data.project === project && data.version === version && isoDate(data.date) !== isoDate(date));
  if (other) throw new Error(`${file}: the date is ${isoDate(date)}, but the post "${other.id}" has ${isoDate(other.data.date)}`);
};

/** All visible releases, newest first. */
export const listReleases = async ({ drafts = showDrafts } = {}): Promise<readonly Release[]> => {
  const [releases, posts] = await Promise.all([getCollection('releases'), getCollection('posts')]);
  releases.forEach((release) => check(release, posts));
  return releases
    .filter(({ data }) => drafts || !data.draft)
    .toSorted((a, b) => b.data.date.getTime() - a.data.date.getTime() || compareVersions(b.data.version, a.data.version));
};

export interface MonthGroup {
  readonly month: Date;
  readonly releases: readonly Release[];
}

export const groupByMonth = (releases: readonly Release[]): readonly MonthGroup[] =>
  [...Map.groupBy(releases, ({ data }) => Date.UTC(data.date.getUTCFullYear(), data.date.getUTCMonth()))].map(
    ([month, group]) => ({ month: new Date(month), releases: group }),
  );

/** The name of the part of a project page that holds one release. */
export const releaseAnchor = (version: string): string => `v${version}`;

/** The post about a release, if the reader can open it. */
export const postOf = (release: Release, posts: readonly Post[]): Post | undefined =>
  posts.find(({ id }) => id === release.data.post) ??
  posts.find(({ data }) => data.project === release.data.project && data.version === release.data.version);
