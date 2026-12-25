import type { APIRoute } from 'astro';
import { isoDate } from '@/lib/dates';
import { lastChange, listPosts } from '@/lib/posts';
import { PROJECTS } from '@/lib/projects';
import { listReleases } from '@/lib/releases';
import { listThemes } from '@/lib/themes';
import { absolute, postPath, projectPath, themePath } from '@/lib/urls';

/** The addresses hold no characters that XML must escape: ids and paths are lower case words. */
const entry = (address: string, changed?: Date): string =>
  `<url><loc>${address}</loc>${changed ? `<lastmod>${isoDate(changed)}</lastmod>` : ''}</url>`;

export const GET: APIRoute = async () => {
  const publicOnly = { drafts: false };
  const [posts, releases] = await Promise.all([listPosts(publicOnly), listReleases(publicOnly)]);
  const themes = await listThemes(posts);
  const newest = posts.map(lastChange).toSorted((a, b) => b.getTime() - a.getTime())[0];
  const urls = [
    entry(absolute('/'), newest),
    entry(absolute('/about/')),
    ...(releases.length > 0 ? [entry(absolute('/releases/'))] : []),
    ...PROJECTS.map((key) => entry(absolute(projectPath(key)))),
    ...posts.map((post) => entry(absolute(postPath(post.id)), lastChange(post))),
    ...themes.map(({ theme, updated }) => entry(absolute(themePath(theme.id)), updated)),
  ];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
