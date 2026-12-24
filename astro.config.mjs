import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Category and tag pages from the old Hugo site. They have no equivalent here,
// so they forward to the blog instead of breaking.
const oldCategories = ['culture', 'essays', 'internet', 'life', 'reflections', 'welcome'];
const oldTags = [
  'balance', 'family', 'fatherhood', 'health', 'life', 'meta', 'projects',
  'reflection', 'school', 'security', 'self-reflection', 'systems', 'work',
];

export default defineConfig({
  site: 'https://kylerose.me',
  trailingSlash: 'always',
  // Keeps the spaces between inline elements; Astro 7's default drops some.
  compressHTML: true,
  integrations: [sitemap()],
  build: { format: 'directory' },
  redirects: {
    '/categories/': '/posts/',
    '/tags/': '/posts/',
    ...Object.fromEntries(oldCategories.map((c) => [`/categories/${c}/`, '/posts/'])),
    ...Object.fromEntries(oldTags.map((t) => [`/tags/${t}/`, '/posts/'])),
  },
});
