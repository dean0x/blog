import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from 'astro';
import { labelOf, listPosts } from '@/lib/posts';
import { shareImage } from '@/lib/share-image';

export const getStaticPaths = (async () => [
  { params: { name: 'index' }, props: { title: 'Building software with coding agents.', label: 'Blog' } },
  ...(await listPosts()).map((post) => ({
    params: { name: post.id },
    props: { title: post.data.title, label: labelOf(post) },
  })),
]) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = async ({ props }) =>
  new Response(await shareImage(props), { headers: { 'Content-Type': 'image/png' } });
