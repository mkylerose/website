# kylerose.me

Personal site, built with [Astro](https://astro.build) and served by GitHub Pages.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # writes the site to dist/
npm run check     # type check
```

Needs Node 22.23.4 or newer. Pushing to `main` publishes the site. Pull requests
are built and checked but not published.

## Adding things

Everything lives in `src/content/` as markdown. A missing or misspelled field
fails the build, so a mistake never reaches the live site.

**Blog post:** `src/content/posts/my-post.md`. The filename becomes the address,
`/posts/my-post/`.

```yaml
---
title: "My post"
date: 2027-01-15
category: Security Research   # or Human Computer Interaction, or Side Content
description: "One line shown in the list and in link previews."
draft: true                   # remove when it's ready
---
```

**Project:** `src/content/projects/my-app.md`. Type any category. A new one gets
its own filter.

```yaml
---
name: My App
category: iOS
blurb: "One line on what it does."
link: https://example.com     # optional
order: 1                      # lowest first
---
```

**Photos:** drop images into `src/assets/photos/<Category>/`. The folder is the
category and the filename is the caption. The menu links to
photography.kylerose.me until the first photo is added, then switches to
`/photos/` by itself.

This repository is public, so strip location data from originals before adding
them. The copies on the site have it removed, but the files here would not.

**About:** the text is `src/content/about.md`. Each scene is one picture in
`src/assets/chapters/` and one file in `src/content/chapters/`. Copy an existing
one to start. Positions are percentages of the picture: `left top width height`.

**Home page:** the "currently" lines are `src/content/now/now.md`. The one-liner,
menu, social links and analytics ID are in `src/lib/site.ts`.
