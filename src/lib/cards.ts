/** What a LinkCard points to. The card on the page and the Markdown export both read it here. */
import { getCollection } from 'astro:content';
import { fullDate } from '@/lib/dates';
import { listPosts, publishedOn, showDrafts } from '@/lib/posts';
import { PROJECTS, projects } from '@/lib/projects';
import { listReleases, releaseAnchor } from '@/lib/releases';
import { postPath, projectPath } from '@/lib/urls';

export interface CardRef {
  readonly post?: string | undefined;
  readonly release?: string | undefined;
  readonly project?: string | undefined;
}

export interface Card {
  readonly to: `/${string}`;
  readonly kind: 'Post' | 'Release' | 'Project';
  readonly meta: string;
  readonly title: string;
  readonly text: string | undefined;
}

/** A name that does not exist stops the build. A draft gives no card in the public build. */
export const cardFinder = async (): Promise<(ref: CardRef) => Card | undefined> => {
  const [posts, releases, openPosts, openReleases] = await Promise.all([
    getCollection('posts'),
    getCollection('releases'),
    listPosts(),
    listReleases(),
  ]);
  const shown = ({ data }: { data: { draft: boolean } }) => showDrafts || !data.draft;

  return ({ post, release, project }) => {
    if ([post, release, project].filter((name) => name !== undefined).length !== 1) {
      throw new Error('LinkCard needs exactly one post, release or project.');
    }
    if (post !== undefined) {
      const entry = posts.find(({ id }) => id === post);
      if (!entry) throw new Error(`LinkCard: no post named "${post}".`);
      if (!shown(entry)) return undefined;
      const { title, description } = entry.data;
      return { to: postPath(entry.id), kind: 'Post', meta: fullDate(publishedOn(entry)), title, text: description };
    }
    if (release !== undefined) {
      const entry = releases.find(({ id }) => id === release);
      if (!entry) throw new Error(`LinkCard: no release named "${release}".`);
      if (!shown(entry)) return undefined;
      const { project: key, version, title, highlights } = entry.data;
      const to = `${projectPath(key)}#${releaseAnchor(version)}` as const;
      return { to, kind: 'Release', meta: `${projects[key].name} ${version}`, title, text: highlights[0] };
    }
    const key = PROJECTS.find((name) => name === project);
    if (!key) throw new Error(`LinkCard: no project named "${project}".`);
    const { name, summary, language, stage } = projects[key];
    const latest = openReleases.find(({ data }) => data.project === key)?.data.version;
    const recent = openPosts.find(({ data }) => data.project === key);
    const meta = stage ? 'Early' : latest ?? (recent ? fullDate(publishedOn(recent)) : language);
    return { to: projectPath(key), kind: 'Project', meta, title: name, text: `${name} ${summary}` };
  };
};
