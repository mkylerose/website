import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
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

// Where each photo was taken, "latitude, longitude".
const places = defineCollection({
  loader: file('./src/content/places.yaml'),
  schema: z.object({
    at: z
      .string()
      .regex(/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/, 'Write it as latitude, longitude, like 63.53, -19.35')
      .transform((s) => s.split(',').map(Number) as [number, number]),
    name: z.string(),
  }),
});

export const collections = { posts, projects, places };
