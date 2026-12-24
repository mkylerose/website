import { getCollection, getEntry } from 'astro:content';
import { photoFiles } from './site';

export const getPosts = async () =>
  (await getCollection('posts', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf()
  );

/** Projects grouped by category, in the order the files ask for. */
export const getProjectGroups = async () => {
  const projects = (await getCollection('projects', ({ data }) => !data.draft)).sort(
    (a, b) => a.data.order - b.data.order
  );
  return [...new Set(projects.map((p) => p.data.category))].map((category) => ({
    category,
    projects: projects.filter((p) => p.data.category === category),
  }));
};

// "2024-06_mount-hood.jpg" becomes "mount hood".
const caption = (file: string) =>
  file
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/^[\d_-]+(?=[a-z])/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();

/** Photos in filename order. The folder is the category. */
export const getPhotos = () =>
  Object.entries(photoFiles)
    .map(([path, mod]) => {
      const [category, file] = path.split('/').slice(-2);
      return { category, file, caption: caption(file), image: mod.default };
    })
    .sort((a, b) => a.file.localeCompare(b.file));

/** The "currently" lines, split at the first colon. */
export const getNow = async () => {
  const body = (await getEntry('now', 'now'))?.body ?? '';
  return [...body.matchAll(/^\s*[-*]\s+([^:\n]+):\s*(.+)$/gm)].map(([, label, value]) => ({
    label: label.trim(),
    value: value.trim(),
  }));
};
