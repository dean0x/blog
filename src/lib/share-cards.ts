/** Which share image each page has. The page and the image file both read it here. */
import { createHash } from 'node:crypto';
import { listPosts, typeset } from '@/lib/posts';
import { PROJECTS, projects } from '@/lib/projects';
import { shareImage } from '@/lib/share-image';
import { listThemes } from '@/lib/themes';
import { site } from '@/site.config';

/** The part of a summary that can stand as a title: up to the first full stop or colon. */
const opening = (text: string): string => text.replace(/[.:](\s.*)?$/s, '');

/** The name of each image below `/og/`, with the title on it. A page without its own image has the one of the index. */
export const shareTitles = async (): Promise<ReadonlyMap<string, string>> => {
  const [posts, themes] = await Promise.all([listPosts(), listThemes()]);
  const titles: readonly (readonly [name: string, title: string])[] = [
    ['index', 'Building software with coding agents.'],
    ['about', `About ${site.author}`],
    ['releases', 'Releases of my open-source tools'],
    ...themes.map(({ theme }) => [`themes/${theme.id}`, theme.data.question] as const),
    ...PROJECTS.map((key) => [`projects/${key}`, `${projects[key].name} ${opening(projects[key].summary)}`] as const),
    ...posts.map((post) => [post.id, post.data.title] as const),
  ];
  return new Map(titles.map(([name, title]) => [name, typeset(title)] as const));
};

export interface ShareCard {
  /** The path of the image, with a mark that changes when the image changes, so that a network loads it again. */
  readonly image: `/${string}`;
  readonly alt: string;
}

export const shareCard = async (name: string): Promise<ShareCard> => {
  const title = (await shareTitles()).get(name);
  if (title === undefined) throw new Error(`There is no share image named ${JSON.stringify(name)}`);
  const mark = createHash('sha256').update(await shareImage(title)).digest('hex').slice(0, 8);
  return { image: `/og/${name}.png?v=${mark}`, alt: title };
};
