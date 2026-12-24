import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { BLOG_CATEGORIES } from './lib/site';

// A missing or misspelled field fails the build instead of rendering wrong.

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    category: z.enum(BLOG_CATEGORIES),
    description: z.string().default(''),
    draft: z.boolean().default(false),
  }),
});

// Project categories are free text: type a new one and its filter appears.
const projects = defineCollection({
  loader: glob({ base: './src/content/projects', pattern: '**/*.md' }),
  schema: z.object({
    name: z.string(),
    category: z.string(),
    blurb: z.string().default(''),
    link: z.string().default(''),
    order: z.number().default(99),
    draft: z.boolean().default(false),
  }),
});

// "left top width height", each a percentage of the scene image.
const box = z
  .string()
  .regex(/^\s*[\d.]+(\s+[\d.]+){3}\s*$/, 'use four numbers: left top width height');

const chapters = defineCollection({
  // "01-teen-bedroom.md" is served at /about/teen-bedroom/, so chapters can be
  // renumbered without changing their address.
  loader: glob({
    base: './src/content/chapters',
    pattern: '**/*.md',
    generateId: ({ entry }) => entry.replace(/\.md$/, '').replace(/^\d+-/, ''),
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      order: z.number(),
      scene: image(),
      sceneAlt: z.string(),
      intro: z.string(),
      // Light sources in the picture that flicker. "flame" is warm and slow,
      // "screen" is cool and quick.
      lights: z
        .array(z.object({ box, kind: z.enum(['flame', 'screen']).default('flame') }))
        .default([]),
      // "left top" of something hot, as percentages. Leave out for no steam.
      steam: z.string().regex(/^\s*[\d.]+\s+[\d.]+\s*$/).optional(),
      hotspots: z.array(z.object({ tag: z.string(), box, text: z.string() })).default([]),
    }),
});

// One file, one bullet per ticker line on the home page.
const now = defineCollection({
  loader: glob({ base: './src/content/now', pattern: '**/*.md' }),
  schema: z.looseObject({}),
});

export const collections = { posts, projects, chapters, now };
