import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';

import { codeTheme, codeTransformer } from './src/markdown/code';
import { prosePlugins } from './src/markdown/prose';
import { oldAddresses } from './src/old-addresses';
import { site } from './src/site.config';

export default defineConfig({
  site: site.origin,
  base: site.base || '/',
  trailingSlash: 'ignore',
  // Not in node_modules: the tests build in copies that share that folder, at the same time.
  cacheDir: './.astro/cache',
  integrations: [mdx(), oldAddresses()],
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
  prefetch: false,
  markdown: {
    processor: satteri({
      features: { smartPunctuation: { quotes: true, dashes: false, ellipses: false } },
      hastPlugins: prosePlugins,
    }),
    shikiConfig: {
      theme: codeTheme,
      langAlias: { console: 'plaintext' },
      transformers: [codeTransformer],
    },
  },
});
