import { site } from '@/site.config';

const base = site.base.replace(/\/$/, '');

/** A path on this site, with the base path in front: `path('/about/')` gives `/blog/about/`. */
export const path = (to: `/${string}`): string => base + to;

/** The full public address, for canonical links, feeds and structured data. */
export const absolute = (to: `/${string}`): string => site.origin + path(to);

export const postPath = (id: string): `/${string}` => `/posts/${id}/`;
export const themePath = (id: string): `/${string}` => `/themes/${id}/`;
export const markdownPath = (id: string): `/${string}` => `/posts/${id}.md`;
export const projectPath = (key: string): `/${string}` => `/projects/${key}/`;
export const shareImagePath = (id: string): `/${string}` => `/og/${id}.png`;
