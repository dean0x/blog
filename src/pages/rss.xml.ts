import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { listPosts, publishedOn } from '@/lib/posts';
import { absolute, postPath } from '@/lib/urls';
import { FEED_IDS, site } from '@/site.config';

export const GET: APIRoute = async () => {
  const posts = (await listPosts()).toSorted((a, b) => publishedOn(b).getTime() - publishedOn(a).getTime());
  return rss({
    title: site.title,
    description: site.description,
    site: absolute('/'),
    xmlns: { atom: 'http://www.w3.org/2005/Atom', dc: 'http://purl.org/dc/elements/1.1/' },
    customData: `<language>${site.language}</language><atom:link href="${absolute('/rss.xml')}" rel="self" type="application/rss+xml"/><image><url>${absolute('/icons/96.png')}</url><title>${site.title}</title><link>${absolute('/')}</link></image>`,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: publishedOn(post),
      categories: post.data.tags,
      link: absolute(postPath(post.id)),
      customData: `<guid isPermaLink="false">${FEED_IDS}${postPath(post.id)}</guid><dc:creator>${site.author}</dc:creator>`,
    })),
  });
};
