// Site-wide settings. Most day-to-day edits happen in src/content/ instead.

export const SITE = {
  name: 'Kyle Rose',
  oneLiner:
    'I break things for fun (bug bounty) and build things on purpose (indie apps).',
  description: 'Notes, projects, and photos—quietly opinionated from my corner of the internet.',
  analyticsId: 'G-WVMQC74810',
};

export const SOCIAL = [
  { label: 'bluesky', href: 'https://bsky.app/profile/kylerose.me' },
  { label: 'linkedin', href: 'https://www.linkedin.com/in/mkylerose/' },
  { label: 'github', href: 'https://github.com/mkylerose' },
  { label: 'rss', href: '/index.xml' },
];

export const BLOG_CATEGORIES = [
  'Security Research',
  'Human Computer Interaction',
  'Side Content',
] as const;

// Photos sit in src/assets/photos/<Category>/<file>.
export const photoFiles = import.meta.glob<{ default: ImageMetadata }>(
  '../assets/photos/*/*.{jpg,jpeg,png,webp,avif,gif}',
  { eager: true }
);

// The menu points at the photography site until there are photos in this repo.
export const hasPhotos = Object.keys(photoFiles).length > 0;

// Projects joins the menu once one is published.
const projectFiles = import.meta.glob<{ frontmatter: { draft?: boolean } }>(
  '../content/projects/*.md',
  { eager: true }
);
export const hasProjects = Object.values(projectFiles).some((p) => !p.frontmatter.draft);

export const NAV = [
  { href: '/about/', label: 'about' },
  { href: '/posts/', label: 'blog' },
  ...(hasProjects ? [{ href: '/projects/', label: 'projects' }] : []),
  { href: hasPhotos ? '/photos/' : 'https://photography.kylerose.me', label: 'photos' },
];

// Dates are written without a time, so read them back in UTC. Local time would
// show the previous day anywhere west of Greenwich.
export const formatDate = (d: Date, sep = '.') => d.toISOString().slice(0, 10).replaceAll('-', sep);
