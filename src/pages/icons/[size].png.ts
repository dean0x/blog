import type { APIRoute, GetStaticPaths } from 'astro';
import { drawIcon, ICON_SIZES } from '@/lib/icons';

export const getStaticPaths = (() => ICON_SIZES.map((size) => ({ params: { size: String(size) } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) =>
  new Response(await drawIcon(Number(params['size'])), { headers: { 'Content-Type': 'image/png' } });
