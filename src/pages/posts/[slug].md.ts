import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from 'astro';
import { cardFinder, type CardRef } from '@/lib/cards';
import { isoDate } from '@/lib/dates';
import { toMarkdown } from '@/lib/markdown';
import { listPosts, publishedOn, releaseName } from '@/lib/posts';
import { absolute, postPath } from '@/lib/urls';
import { site } from '@/site.config';

export const getStaticPaths = (async () =>
  (await listPosts()).map((post) => ({ params: { slug: post.id }, props: { post } }))) satisfies GetStaticPaths;

/** The post as plain Markdown, for AI readers and for people who like it. */
export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = async ({ props: { post } }) => {
  const find = await cardFinder();
  const link = (ref: CardRef): string => {
    const card = find(ref);
    return card ? `[${card.title}](${absolute(card.to)})${card.text ? `: ${card.text}` : ''}` : '';
  };
  const { title, description, date, written, updated } = post.data;
  const release = releaseName(post);
  const facts = [
    `Author: ${site.author}`,
    ...(release ? [`About: ${release}, released ${isoDate(date)}`] : written ? [`About: ${isoDate(date)}`] : []),
    `Published: ${isoDate(publishedOn(post))}`,
    ...(updated ? [`Updated: ${isoDate(updated)}`] : []),
    `Source: ${absolute(postPath(post.id))}`,
  ];
  return new Response(`# ${title}\n\n> ${description}\n\n${facts.join('  \n')}\n\n${toMarkdown(post.body ?? '', absolute('/'), link)}\n`, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
