/**
 * The one place that holds the public address of the site.
 *
 * To move to your own domain, change SITE_URL, for example to "https://example.com".
 * The base path, canonical links, feed, sitemap and share images all follow from it.
 */
export const SITE_URL = 'https://dean0x.github.io/blog';

const address = new URL(SITE_URL);

export const site = {
  origin: address.origin,
  base: address.pathname,
  title: 'Dean Sharon',
  description:
    'Dean Sharon writes about building software with AI coding agents: running engineering with agents, what context costs, and agent config as code.',
  author: 'Dean Sharon',
  github: 'https://github.com/dean0x',
  x: { handle: '@Deanshrn', url: 'https://x.com/deanshrn' },
  repository: 'https://github.com/dean0x/blog',
  /** For the articles. The code has the MIT license. */
  articleLicense: { name: 'CC BY-NC 4.0', url: 'https://creativecommons.org/licenses/by-nc/4.0/' },
  language: 'en',
} as const;
