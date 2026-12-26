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
category: Security            # or School, Projects, Personal
description: "One line shown in the list and in link previews."
art: campfire                 # or tent, computer, stones, bridge, bigfoot
draft: true                   # remove when it's ready
---
```

`category` picks the shelf on the blog page. A shelf shows once it has a post, and the
one with the newest post comes first. Longer posts make thicker books. To add a shelf,
add its name to `BLOG_CATEGORIES` in `src/lib/site.ts` and draw its bookend in
`src/components/Bookend.astro`.

`art` picks the small poster shown with the post. Leave it out and the post takes
the next one in turn. They are drawn in `src/components/PostArt.astro`.

**Project:** `src/content/projects/my-app.md`. Type any category. A new one gets
its own color panel. Projects joins the menu once there is one to show.

```yaml
---
name: My App
category: Personal            # or School, or anything else
blurb: "One line on what it does."
link: https://example.com     # optional
order: 1                      # lowest first
---
```

**Photos:** make a folder for the trip, like `src/assets/photos/Iceland/`, and drop
the images in. The folder name is the title, each trip gets its own page, and
photos appear in filename order. A filename like `01-black-sand-beach.jpg` becomes
the caption "Black sand beach"; camera names like `IMG_1234.jpg` show no caption.
Photos joins the menu, and the home page, once the first one is added.

The Photos page shows a map per trip. To put a photo on its map, add where it was
taken to `src/content/places.yaml` (the first one replaces the `{}` there):

```yaml
Trip folder/file-name.jpg:
  at: 12.345, -67.890         # right-click the spot in Google Maps to copy this
  name: Name of the place
```

A photo that isn't listed there doesn't show on the Photos page. It is only on the
trip's own page, like `/photos/iceland/`, which nothing links to when the trip has a
map. A name that doesn't match a photo fails the build. The places are public, so pick a landmark or town, not a
home address.

Iceland, Philippines, Korea, Portland, Hawaii, Canadian Rockies and Pacific
Northwest have maps, in `src/maps/`, and drawn posters, in
`src/components/TripArt.astro`. A new trip works without either: it shows its first
photo and opens as a page of photos. To draw it a map, add it to `scripts/maps.py`
and run that.

This repository is public, so strip location data from originals before adding
them. The copies on the site have it removed, but the files here would not.

To bring back the strip of all photos under each map, and the button to the trip's
own page, set `SHOW_ALL` to `true` in `src/components/PhotoMap.astro`.

**About:** the text is `src/content/about.md` and the photo is `src/assets/kyle.jpg`.

**Home page:** the one-liner, menu, social links and analytics ID are in `src/lib/site.ts`.

Map data is from [Natural Earth](https://www.naturalearthdata.com), and Portland's
neighborhoods are from [Click That 'Hood](https://github.com/codeforgermany/click_that_hood).

**Look:** colors and fonts are at the top of `src/styles/global.css`. The poster
drawing and its opening animation are `src/components/PosterArt.astro`. The
opening plays on a first visit, or from the Replay button.
