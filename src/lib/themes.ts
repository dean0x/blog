import { getCollection, type CollectionEntry } from 'astro:content';
import { lastChange, listPosts, type Post } from '@/lib/posts';
import { isThemeSlug, THEME_SLUGS } from '@/lib/theme-slugs';

export type Theme = CollectionEntry<'themes'>;

export interface ThemePage {
  readonly theme: Theme;
  readonly posts: readonly Post[];
  readonly updated: Date | undefined;
}

export const listThemes = async (posts?: readonly Post[]): Promise<readonly ThemePage[]> => {
  const [themes, visible] = await Promise.all([getCollection('themes'), posts ?? listPosts()]);
  const unknown = themes.find(({ id }) => !isThemeSlug(id));
  if (unknown) throw new Error(`${unknown.filePath ?? unknown.id}: unknown theme ${JSON.stringify(unknown.id)}`);
  const group = Map.groupBy(visible, ({ data }) => data.theme);
  const pages: ThemePage[] = [];
  for (const slug of THEME_SLUGS) {
    const articles = group.get(slug);
    if (!articles?.length) continue;
    const theme = themes.find(({ id }) => id === slug);
    if (!theme) throw new Error(`src/content/themes/${slug}.md: a post has this theme, so the file is required`);
    const updated = articles.reduce<Date | undefined>((latest, post) => {
      const changed = lastChange(post);
      return latest && latest > changed ? latest : changed;
    }, theme.data.updated);
    pages.push({ theme, posts: articles, updated });
  }
  return pages.toSorted((a, b) => a.theme.data.order - b.theme.data.order);
};

export const themeOf = (post: Post, pages: readonly ThemePage[]): Theme | undefined =>
  pages.find(({ theme }) => theme.id === post.data.theme)?.theme;
