import type { APIRoute } from 'astro';
import { path } from '@/lib/urls';
import { site } from '@/site.config';

/** The name and the icon for the home screen of an Android phone. The blog opens in the browser, as before. */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      name: `${site.title}: the blog`,
      short_name: site.title,
      description: site.description,
      lang: site.language,
      start_url: path('/'),
      scope: path('/'),
      display: 'browser',
      background_color: '#070a10',
      theme_color: '#070a10',
      icons: [192, 512].map((size) => ({ src: path(`/icons/${size}.png`), sizes: `${size}x${size}`, type: 'image/png', purpose: 'any maskable' })),
    }),
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
