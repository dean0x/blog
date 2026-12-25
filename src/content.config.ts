import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { defineCollection } from 'astro:content';
import { isEarly, PROJECTS } from './lib/projects';
import { isThemeSlug } from './lib/theme-slugs';

// Unknown or missing fields stop the build, so a typo never reaches the site.
const project = z.enum(PROJECTS);
const version = z.string().regex(/^\d+\.\d+\.\d+(-[0-9a-z.]+)?$/, 'write the version without "v", for example 2.9.0');

/** A short title for search results and link previews. The page shows its full title. */
const seoTitle = z.string().min(1).max(60).optional();

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '*.{md,mdx}' }),
  schema: z
    .strictObject({
      title: z.string().min(1).max(90),
      description: z.string().min(50).max(200),
      /** The day that the post is about. It sets the order on the index. */
      date: z.date(),
      /** The day that the post was really written, if that is a later day. */
      written: z.date().optional(),
      updated: z.date().optional(),
      theme: z.string().refine(isThemeSlug, { error: ({ input }) => `unknown theme ${JSON.stringify(input)}` }).optional(),
      related: z.array(z.string()).min(1).max(3)
        .refine((ids) => new Set(ids).size === ids.length, 'use different post addresses').optional(),
      checkAgain: z.date().optional(),
      seoTitle,
      kind: z.enum(['feature', 'essay', 'recap', 'guide']).optional(),
      project: project.optional(),
      version: version.optional(),
      tags: z.array(z.string().regex(/^[a-z0-9-]+$/, 'use lower case words with hyphens')).min(1).max(6),
      draft: z.boolean(),
    })
    .refine((post) => !post.written || post.written >= post.date, {
      message: '"written" must not be before "date"',
      path: ['written'],
    })
    .refine((post) => !post.updated || post.updated >= (post.written ?? post.date), {
      message: '"updated" must not be before "written" or "date"',
      path: ['updated'],
    })
    .refine((post) => !post.version || (post.project && post.written), {
      message: '"version" needs "project" and "written", so that the page can give both dates',
      path: ['version'],
    })
    .refine((post) => !post.version || !post.project || !isEarly(post.project), {
      message: 'the project is early in src/lib/projects.ts, so it has no "version"',
      path: ['version'],
    }),
});

const line = z.string().min(1).max(160).regex(/^[^\n]*$/, 'write one line');

const releases = defineCollection({
  // The path is the id: the default would drop the dots, and 1.10.0 and 11.0.0 would be the same.
  loader: glob({
    base: './src/content/releases',
    pattern: '*/*.md',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.strictObject({
    project,
    version,
    date: z.date(),
    title: line,
    url: z.string().regex(/^https:\/\/github\.com\/dean0x\/[\w.-]+\/releases\/tag\/[\w.@/-]+$/, 'use the address of the GitHub release'),
    highlights: z.array(line).max(5).default([]),
    post: z.string().optional(),
    draft: z.boolean(),
  }),
});

const themes = defineCollection({
  loader: glob({ base: './src/content/themes', pattern: '*.md', generateId: ({ entry }) => entry.slice(0, -3) }),
  schema: z.strictObject({
    name: line,
    question: line,
    seoTitle,
    description: z.string().min(50).max(200),
    order: z.number().int().positive(),
    updated: z.date().optional(),
  }),
});

export const collections = { posts, releases, themes };
