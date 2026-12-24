import { getCollection, getEntry } from 'astro:content';
import { POST_ART, photoFiles } from './site';

/** Posts, newest first. One without "art:" takes the next poster in turn, counted
 *  from the oldest post so that adding a new one doesn't change the others. */
export const getPosts = async () =>
  (await getCollection('posts', ({ data }) => !data.draft))
    .sort((a, b) => a.data.date.valueOf() - b.data.date.valueOf())
    .map((post, i) => ({ ...post, art: post.data.art ?? POST_ART[i % POST_ART.length] }))
    .reverse();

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

// "2024-06_mount-hood.jpg" becomes "mount hood". Camera names like IMG_1234 are
// not captions, so those photos go without one.
const caption = (file: string) => {
  const name = file.replace(/\.[a-z0-9]+$/i, '');
  if (/^(img|dsc[fn]?|pxl|mvimg|dji|gopr|p)?[\d_\-()\s]*$/i.test(name)) return '';
  return name
    .replace(/^[\d_-]+(?=[a-z])/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
};

// Trips with a drawing in components/TripArt.astro.
const TRIP_ART = ['iceland', 'philippines', 'korea', 'portland'];

/** One trip per folder in src/assets/photos/, A to Z, photos in filename order. */
export const getTrips = () => {
  const names = [...new Set(Object.keys(photoFiles).map((path) => path.split('/').at(-2)!))].sort();
  return names.map((name) => {
    const slug = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return {
      name,
      slug,
      art: TRIP_ART.find((place) => slug.split('-').includes(place)),
      photos: Object.entries(photoFiles)
        .filter(([path]) => path.split('/').at(-2) === name)
        .map(([path, mod]) => ({ file: path.split('/').at(-1)!, image: mod.default }))
        .sort((a, b) => a.file.localeCompare(b.file, 'en', { numeric: true }))
        .map((p) => ({ ...p, caption: caption(p.file) })),
    };
  });
};
export type Trip = ReturnType<typeof getTrips>[number];

export const countPhotos = ({ photos }: Trip) =>
  photos.length === 1 ? '1 photo' : `${photos.length} photos`;

/** The "currently" lines, split at the first colon. */
export const getNow = async () => {
  const body = (await getEntry('now', 'now'))?.body ?? '';
  return [...body.matchAll(/^\s*[-*]\s+([^:\n]+):\s*(.+)$/gm)].map(([, label, value]) => ({
    label: label.trim(),
    value: value.trim(),
  }));
};
