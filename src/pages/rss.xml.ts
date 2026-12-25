import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { listPosts, publishedOn } from '@/lib/posts';
import { absolute, postPath } from '@/lib/urls';
import { site } from '@/site.config';

export const GET: APIRoute = async () => {
  const posts = (await listPosts()).toSorted((a, b) => publishedOn(b).getTime() - publishedOn(a).getTime());
  return rss({
    title: site.title,
    description: site.description,
    site: absolute('/'),
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    customData: `<language>${site.language}</language><atom:link href="${absolute('/rss.xml')}" rel="self" type="application/rss+xml"/>`,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: publishedOn(post),
      categories: post.data.tags,
      link: absolute(postPath(post.id)),
    })),
  });
};
