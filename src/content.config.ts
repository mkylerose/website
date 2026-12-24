import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { BLOG_CATEGORIES, POST_ART } from './lib/site';

// A missing or misspelled field fails the build instead of rendering wrong.

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    category: z.enum(BLOG_CATEGORIES),
    description: z.string().default(''),
    art: z.enum(POST_ART).optional(),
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
    link: z.union([z.url(), z.literal('')]).default(''),
    order: z.number().default(99),
    draft: z.boolean().default(false),
  }),
});

// One file, one "Label: thing" bullet per line under Currently on the home page.
const now = defineCollection({
  loader: glob({ base: './src/content/now', pattern: '**/*.md' }),
  schema: z.looseObject({}),
});

export const collections = { posts, projects, now };
