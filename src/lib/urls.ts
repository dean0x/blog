import { site } from '@/site.config';

/** A path on this site, with the base path of the site in front. */
export const path = (to: `/${string}`): string => site.base + to;

/** The full public address, for canonical links, feeds and structured data. */
export const absolute = (to: `/${string}`): string => site.origin + path(to);

export const postPath = (id: string): `/${string}` => `/posts/${id}/`;
export const themePath = (id: string): `/${string}` => `/themes/${id}/`;
export const markdownPath = (id: string): `/${string}` => `/posts/${id}.md`;
export const projectPath = (key: string): `/${string}` => `/projects/${key}/`;
