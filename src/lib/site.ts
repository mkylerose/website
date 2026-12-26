// Site-wide settings. Most day-to-day edits happen in src/content/ instead.

export const SITE = {
  name: 'Kyle Rose',
  oneLiner:
    'I break things for fun (bug bounty) and build things on purpose (indie apps).',
  description: 'Notes, projects, and photos—quietly opinionated from my corner of the internet.',
  analyticsId: 'G-WVMQC74810',
};

export const SOCIAL = [
  { label: 'Bluesky', href: 'https://bsky.app/profile/kylerose.me' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/mkylerose/' },
  { label: 'GitHub', href: 'https://github.com/mkylerose' },
  { label: 'RSS', href: '/index.xml' },
];

// The shelves on the blog page. A shelf shows once it has a post. Each has a bookend
// in components/Bookend.astro.
export const BLOG_CATEGORIES = ['Security', 'School', 'Projects', 'Personal'] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

// The small posters a post can use. They are drawn in components/PostArt.astro.
export const POST_ART = ['tent', 'computer', 'campfire', 'stones', 'bridge', 'bigfoot'] as const;
export type PostArtName = (typeof POST_ART)[number];

// Each drawing's sky, and the text color that reads on it.
export const POST_SKY: Record<PostArtName, [sky: string, text: string]> = {
  stones: ['var(--leaf)', 'var(--night)'],
  campfire: ['var(--night)', 'var(--pale)'],
  computer: ['var(--night)', 'var(--pale)'],
  tent: ['var(--slate)', 'var(--pale)'],
  bridge: ['var(--accent)', 'var(--night)'],
  bigfoot: ['var(--moss)', 'var(--night)'],
};

// Photos sit in src/assets/photos/<Trip>/<file>.
export const photoFiles = import.meta.glob<{ default: ImageMetadata }>(
  '../assets/photos/*/*.{jpg,jpeg,png,webp,avif,gif}',
  { eager: true }
);

// Photos joins the menu once there are photos in this repo.
export const hasPhotos = Object.keys(photoFiles).length > 0;

// Projects joins the menu once one is published.
const projectFiles = import.meta.glob<{ frontmatter: { draft?: boolean } }>(
  '../content/projects/*.md',
  { eager: true }
);
export const hasProjects = Object.values(projectFiles).some((p) => !p.frontmatter.draft);

export const NAV = [
  { href: '/posts/', label: 'Blog' },
  ...(hasProjects ? [{ href: '/projects/', label: 'Projects' }] : []),
  ...(hasPhotos ? [{ href: '/photos/', label: 'Photos' }] : []),
  { href: '/about/', label: 'About' },
];

// Dates are written without a time, so read them back in UTC. Local time would
// show the previous day anywhere west of Greenwich.
export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });
