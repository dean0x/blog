import type { APIRoute } from 'astro';
import { render } from 'astro:content';
import { labelOf, listPosts, typeset, type Post } from '@/lib/posts';
import { isEarly, PROJECTS, projects } from '@/lib/projects';
import { listThemes } from '@/lib/themes';
import { path, postPath, projectPath, themePath } from '@/lib/urls';

const entry = async (post: Post) => {
  const { title, description, tags } = post.data;
  const { headings } = await render(post);
  return {
    href: path(postPath(post.id)),
    title: typeset(title),
    date: labelOf(post),
    description: typeset(description),
    tags,
    headings: headings.filter(({ depth }) => depth === 2 || depth === 3).map(({ depth, text, slug }) => ({ depth, text, slug })),
  };
};

export type Article = Awaited<ReturnType<typeof entry>>;

export const GET: APIRoute = async () => {
  const posts = await listPosts();
  const [articles, themes] = await Promise.all([Promise.all(posts.map(entry)), listThemes(posts)]);
  return Response.json([
    ...articles,
    ...themes.map(({ theme }) => ({
      href: path(themePath(theme.id)), title: theme.data.name, date: 'Theme',
      description: theme.data.description, tags: [], headings: [],
    } satisfies Article)),
    ...PROJECTS.map((key) => ({
      href: path(projectPath(key)), title: projects[key].name, date: isEarly(key) ? 'Early project' : 'Project',
      description: `${projects[key].name} ${projects[key].summary}`, tags: [], headings: [],
    } satisfies Article)),
  ]);
};
