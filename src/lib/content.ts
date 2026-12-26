import { getCollection } from 'astro:content';
import type { TripMap } from './map';
import { POST_ART, photoFiles } from './site';

/** Posts, newest first. One without "art:" takes the next poster in turn, counted
 *  from the oldest post so that adding a new one doesn't change the others. */
export const getPosts = async () =>
  (await getCollection('posts', ({ data }) => !data.draft))
    .sort((a, b) => a.data.date.valueOf() - b.data.date.valueOf())
    .map((post, i) => {
      const words = (post.body ?? '').split(/\s+/).length;
      return {
        ...post,
        art: post.data.art ?? POST_ART[i % POST_ART.length],
        words,
        minutes: `${Math.max(1, Math.round(words / 230))}\u00a0min\u00a0read`,
      };
    })
    .reverse();

export type Post = Awaited<ReturnType<typeof getPosts>>[number];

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
const TRIP_ART = ['iceland', 'philippines', 'korea', 'portland', 'rockies', 'hawaii', 'northwest'];

const toMap = ({ origin: [west, north, x, y] }: TripMap, [lat, lon]: [number, number]) =>
  [(lon - west) * x, (north - lat) * y] as const;

// Maps are drawn by scripts/maps.py and named after the trip's address.
const maps = import.meta.glob<{ default: TripMap }>('../maps/*.json', { eager: true });

/** One trip per folder in src/assets/photos/, A to Z, photos in filename order. */
export const getTrips = async () => {
  const places = new Map((await getCollection('places')).map(({ id, data }) => [id, data]));
  const files = new Set(Object.keys(photoFiles).map((path) => path.split('/').slice(-2).join('/')));
  for (const id of places.keys()) {
    if (!files.has(id)) throw new Error(`src/content/places.yaml lists "${id}", but there is no such photo.`);
  }

  const names = [...new Set(Object.keys(photoFiles).map((path) => path.split('/').at(-2)!))].sort();
  return names.map((name) => {
    const slug = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const map = maps[`../maps/${slug}.json`]?.default;
    return {
      name,
      slug,
      map,
      art: TRIP_ART.find((place) => slug.split('-').includes(place)),
      photos: Object.entries(photoFiles)
        .filter(([path]) => path.split('/').at(-2) === name)
        .map(([path, mod]) => ({ file: path.split('/').at(-1)!, image: mod.default }))
        .sort((a, b) => a.file.localeCompare(b.file, 'en', { numeric: true }))
        .map((p) => {
          const place = places.get(`${name}/${p.file}`);
          return { ...p, caption: caption(p.file), place: place?.name, spot: map && place && toMap(map, place.at) };
        }),
    };
  });
};
export type Trip = Awaited<ReturnType<typeof getTrips>>[number];
