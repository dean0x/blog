import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from 'astro';
import { shareTitles } from '@/lib/share-cards';
import { shareImage } from '@/lib/share-image';

export const getStaticPaths = (async () =>
  [...(await shareTitles())].map(([name, title]) => ({ params: { name }, props: { title } }))) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = async ({ props }) =>
  new Response(await shareImage(props.title), { headers: { 'Content-Type': 'image/png' } });
