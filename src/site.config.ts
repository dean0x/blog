/**
 * The one place that holds the public address of the site.
 *
 * To move to your own domain, change SITE_URL, for example to "https://example.com".
 * The base path, canonical links, feed, sitemap and share images all follow from it.
 */
export const SITE_URL = 'https://dean0x.github.io';

/** The start of each entry id in the feed. Never change it, or a feed reader shows all old articles as new. */
export const FEED_IDS = 'https://dean0x.github.io/blog';

const address = new URL(SITE_URL);

export const site = {
  origin: address.origin,
  /** The path below the host, without a slash at the end. It is empty at the root of a host. */
  base: address.pathname.replace(/\/$/, ''),
  title: 'Dean Sharon',
  description:
    'Dean Sharon writes about building software with AI coding agents: running engineering with agents, what context costs, and agent config as code.',
  author: 'Dean Sharon',
  x: { handle: '@Deanshrn', url: 'https://x.com/deanshrn' },
  github: 'https://github.com/dean0x',
  linkedin: 'https://www.linkedin.com/in/deanshrn/',
  repository: 'https://github.com/dean0x/dean0x.github.io',
  /** For the articles. The code has the MIT license. */
  articleLicense: { name: 'CC BY-NC 4.0', url: 'https://creativecommons.org/licenses/by-nc/4.0/' },
  language: 'en',
  locale: 'en_US',
} as const;

/** The profiles of the author. Each place that links to one links to all, in this order and with rel="me". */
export const profiles: readonly string[] = [site.x.url, site.github, site.linkedin];
