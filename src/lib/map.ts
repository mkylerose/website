import { createViewer } from './viewer';

type Label = [name: string, x: number, y: number];

/** What the detailed map needs. Shapes are SVG paths on a grid 1000 units long. */
export interface MapDetail {
  width: number;
  height: number;
  land: string;
  around: string;
  borders: string;
  rivers: string;
  lakes: string;
  roads: string;
  ice: string;
  towns: Label[];
  peaks: Label[];
  /** Left, top, right, bottom of the part to open on. */
  focus?: number[];
  /** Labels are neighborhoods, and the rivers are wide. */
  city?: boolean;
}

/** One file in src/maps/, made by scripts/maps.py. */
export interface TripMap extends MapDetail {
  simple: string;
  simpleBorders?: string;
  /** West edge, north edge, then grid units per degree east and south. */
  origin: number[];
}

interface View {
  k: number;
  x: number;
  y: number;
}
interface Point {
  x: number;
  y: number;
  /** Position in the photo strip. */
  photo: number;
}

const LAYERS = ['around', 'land', 'ice', 'borders', 'roads', 'rivers', 'lakes'] as const;
/** How big a map is when it takes over from its simple version, next to filling the screen. */
const HANDOVER = 0.62;
const ZOOM_MS = 950;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const smooth = (n: number) => n * n * (3 - 2 * n);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The Photos page: simple maps that zoom into detailed ones. Without JS each
 *  one links to the trip's own page instead. */
export const startPhotoMap = (page: HTMLElement) => {
  const find = <T extends Element>(selector: string, from: ParentNode = page) => from.querySelector<T>(selector)!;
  const places = find<HTMLElement>('[data-places]');
  const dialog = find<HTMLDialogElement>('[data-detail]');
  const world = find<SVGGElement>('[data-world]');
  const labelBox = find<HTMLElement>('[data-labels]');
  const pointBox = find<HTMLElement>('[data-points]');
  const card = find<HTMLButtonElement>('[data-card]');
  const strip = find<HTMLElement>('[data-strip]');
  const zoomButtons = find<HTMLElement>('[data-zoom]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const viewer = createViewer(find('[data-viewer]'));

  let map: MapDetail;
  let view: View = { k: 1, x: 0, y: 0 };
  let photos: HTMLAnchorElement[] = [];
  let points: Point[] = [];
  let labels: { el: HTMLElement; x: number; y: number; width: number; centered: boolean }[] = [];
  let selected = -1; // position in points
  let hovering = false;
  let hoverEnd = 0;
  let frame = 0;

  // ---- Size and position ----

  const isPhone = () => innerWidth < 760;
  /** Screen space, and how much of it the title, and the photo strip if it's on, take. */
  const space = () => ({
    w: document.documentElement.clientWidth,
    h: innerHeight,
    top: isPhone() ? 100 : 68,
    bottom: strip.offsetHeight || 28,
  });
  const fit = ([left, top, right, bottom]: number[] = [0, 0, map.width, map.height]): View => {
    const s = space();
    const high = s.h - s.top - s.bottom - 24;
    const k = Math.min((s.w - (isPhone() ? 30 : 120)) / (right - left), high / (bottom - top));
    return {
      k,
      x: s.w / 2 - ((left + right) / 2) * k,
      y: s.top + 12 + high / 2 - ((top + bottom) / 2) * k,
    };
  };
  const handover = (): View => {
    const s = space();
    const k = fit().k * HANDOVER;
    return { k, x: (s.w - map.width * k) / 2, y: (s.h - map.height * k) / 2 };
  };
  const closest = () => fit().k * 60;

  // ---- Drawing ----

  const paint = () => {
    const s = space();
    world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
    const taken: number[][] = [];

    // Photos that would overlap at this zoom share one numbered point.
    const reach = isPhone() ? 34 : 30;
    const groups: { x: number; y: number; members: number[] }[] = [];
    points.forEach((p, i) => {
      const x = p.x * view.k + view.x;
      const y = p.y * view.k + view.y;
      const group = groups.find((g) => Math.hypot(g.x - x, g.y - y) < reach);
      if (group) group.members.push(i);
      else groups.push({ x, y, members: [i] });
    });
    while (pointBox.children.length < groups.length) {
      const button = document.createElement('button');
      button.type = 'button';
      pointBox.append(button);
    }
    while (pointBox.children.length > groups.length) pointBox.lastChild!.remove();
    groups.forEach(({ members }, i) => {
      const button = pointBox.children[i] as HTMLElement;
      const mean = (axis: 'x' | 'y') => members.reduce((sum, m) => sum + points[m][axis], 0) / members.length;
      const x = mean('x') * view.k + view.x;
      const y = mean('y') * view.k + view.y;
      const many = members.length > 1;
      if (button.dataset.members !== members.join()) {
        button.dataset.members = members.join();
        button.textContent = many ? String(members.length) : '';
        button.setAttribute('aria-label', many ? `${members.length} photos here` : altOf(members[0]));
      }
      button.classList.toggle('many', many);
      button.classList.toggle('on', members.includes(selected));
      button.style.transform = `translate(${x}px, ${y}px)`;
      taken.push([x - 24, y - 24, x + 24, y + 24]);
    });

    // Names, biggest places first, as long as they fit.
    let room = Math.max(6, Math.round((view.k / fit().k) * 7) * 2);
    for (const l of labels) {
      const x = l.x * view.k + view.x - (l.centered ? l.width / 2 : 3);
      const y = l.y * view.k + view.y - 8;
      const fits =
        room > 0 &&
        x > 4 &&
        x + l.width < s.w - 4 &&
        y > s.top &&
        y < s.h - s.bottom - 20 &&
        !taken.some(([left, top, right, bottom]) => x < right && x + l.width > left && y < bottom && y + 16 > top);
      l.el.style.visibility = fits ? '' : 'hidden';
      if (!fits) continue;
      room -= 1;
      taken.push([x - 6, y - 6, x + l.width + 6, y + 22]);
      l.el.style.transform = `translate(${x}px, ${y}px)`;
    }
    placeCard();
  };

  /** Beside its point, or along the bottom on a phone (that part is CSS). */
  const placeCard = () => {
    card.hidden = selected < 0;
    zoomButtons.classList.toggle('away', selected >= 0);
    card.style.visibility = '';
    if (selected < 0 || isPhone()) return;
    const s = space();
    const x = points[selected].x * view.k + view.x;
    const y = points[selected].y * view.k + view.y;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    if (x < 0 || x > s.w || y < 0 || y > s.h - s.bottom) card.style.visibility = 'hidden';
    const left = x + 30 + w < s.w - 10 ? x + 30 : x - 30 - w;
    card.style.left = `${Math.max(8, left)}px`;
    card.style.top = `${clamp(y - h / 2, s.top, Math.max(s.top, s.h - s.bottom - h - 8))}px`;
  };

  const glide = (to: View, ms = 700) => {
    cancelAnimationFrame(frame);
    if (calm.matches || !ms) {
      view = to;
      paint();
      return;
    }
    const s = space();
    const from = view;
    const center = (v: View) => [(s.w / 2 - v.x) / v.k, (s.h / 2 - v.y) / v.k];
    const [x0, y0] = center(from);
    const [x1, y1] = center(to);
    const start = performance.now();
    const step = (now: number) => {
      const t = smooth(clamp((now - start) / ms, 0, 1));
      const k = from.k * (to.k / from.k) ** t;
      // Zooming and moving together, so the target drifts straight to its spot.
      const moved = Math.abs(to.k / from.k - 1) < 0.01 ? t : (((k - from.k) / (to.k - from.k)) * to.k) / k;
      view = {
        k,
        x: s.w / 2 - (x0 + (x1 - x0) * moved) * k,
        y: s.h / 2 - (y0 + (y1 - y0) * moved) * k,
      };
      paint();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(start);
  };

  const zoomAt = (factor: number, x: number, y: number, ms = 0) => {
    const k = clamp(view.k * factor, fit().k * 0.8, closest());
    const ratio = k / view.k;
    glide({ k, x: x - (x - view.x) * ratio, y: y - (y - view.y) * ratio }, ms);
  };

  // ---- Choosing a photo ----

  const altOf = (point: number) => photos[points[point].photo].querySelector('img')!.alt;
  const openPhoto = (photo: number) => viewer.open(photos, photo);

  const mark = () =>
    photos.forEach((a, i) => a.classList.toggle('on', selected >= 0 && points[selected].photo === i));

  const unselect = () => {
    selected = -1;
    hovering = false;
    mark();
    paint();
  };

  const select = (point: number, travel: boolean) => {
    selected = point;
    hovering = false;
    clearTimeout(hoverEnd);
    const { x, y, photo } = points[point];
    const link = photos[photo];
    const img = find<HTMLImageElement>('img', card);
    const ratio = Number(link.dataset.ratio);
    img.src = link.dataset.preview!;
    img.width = Math.round(Math.min(360, 270 * ratio));
    img.height = Math.round(img.width / ratio);
    find('[data-name]', card).textContent = link.dataset.photo!;
    find('[data-place]', card).textContent = link.dataset.place!;
    find('[data-count]', card).textContent = `${photo + 1} of ${photos.length}`;
    card.hidden = false;
    mark();
    paint();
    if (!travel) return;

    strip.scrollTo({
      left: link.offsetLeft - strip.clientWidth / 2 + link.offsetWidth / 2,
      behavior: calm.matches ? 'auto' : 'smooth',
    });
    // Close enough to stand apart from its nearest neighbor.
    const gaps = points.map((p) => Math.hypot(p.x - x, p.y - y)).filter((gap) => gap > 0.5);
    const k = Math.max(view.k, gaps.length ? Math.min(closest() / 2, 40 / Math.min(...gaps)) : 0);
    const s = space();
    const open = s.h - s.bottom - s.top;
    glide({
      k,
      x: s.w / 2 - (isPhone() ? 0 : 120) - x * k,
      y: s.top + open * (isPhone() ? 0.2 : 0.5) - y * k,
    });
  };

  /** The next photo that is on the map, in strip order. */
  const step = (by: number) => {
    if (!points.length) return;
    select(selected < 0 ? (by > 0 ? 0 : points.length - 1) : (selected + by + points.length) % points.length, true);
  };

  pointBox.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button');
    if (!button || dragged) return;
    const members = button.dataset.members!.split(',').map(Number);
    if (members.length === 1) {
      if (selected === members[0]) openPhoto(points[selected].photo);
      else select(members[0], isPhone());
      return;
    }
    const xs = members.map((m) => points[m].x);
    const ys = members.map((m) => points[m].y);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const spread = Math.hypot(box[2] - box[0], box[3] - box[1]);
    // Taken at the same spot: zooming can't split them, so step through them.
    if (spread * closest() * 0.6 < 44) {
      select(members[(members.indexOf(selected) + 1) % members.length], true);
      return;
    }
    unselect();
    const margin = spread * 0.35 + 0.6;
    const to = fit([box[0] - margin, box[1] - margin, box[2] + margin, box[3] + margin]);
    const limit = closest() * 0.7;
    if (to.k > limit) {
      const s = space();
      to.k = limit;
      to.x = s.w / 2 - ((box[0] + box[2]) / 2) * limit;
      to.y = s.h * 0.45 - ((box[1] + box[3]) / 2) * limit;
    }
    glide(to);
  });

  // A mouse previews a photo only while it is over the point.
  pointBox.addEventListener('pointerover', (e) => {
    const button = (e.target as Element).closest('button');
    if (e.pointerType !== 'mouse' || !button || fingers.size) return;
    clearTimeout(hoverEnd);
    const members = button.dataset.members!;
    if (members.includes(',')) {
      if (hovering) unselect();
    } else if (selected !== Number(members)) {
      select(Number(members), false);
      hovering = true;
    }
  });
  pointBox.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse' || !hovering) return;
    clearTimeout(hoverEnd);
    hoverEnd = window.setTimeout(() => hovering && unselect(), 90);
  });

  strip.addEventListener('click', (e) => {
    const link = (e.target as Element).closest('a');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const photo = photos.indexOf(link);
    const point = points.findIndex((p) => p.photo === photo);
    if (point < 0 || point === selected) openPhoto(photo);
    else select(point, true);
  });

  // The card opens the photo. On a phone, swiping it moves to the next one.
  let swipeFrom: number | undefined;
  let swiped = false;
  card.addEventListener('pointerdown', (e) => {
    swipeFrom = e.clientX;
    swiped = false;
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', (e) => {
    if (swipeFrom !== undefined && isPhone()) card.style.transform = `translateX(${(e.clientX - swipeFrom) * 0.7}px)`;
  });
  const endSwipe = (e: PointerEvent) => {
    const moved = e.type === 'pointerup' && swipeFrom !== undefined ? e.clientX - swipeFrom : 0;
    swipeFrom = undefined;
    card.style.transform = '';
    if (!isPhone() || Math.abs(moved) < 45) return;
    swiped = true;
    step(moved < 0 ? 1 : -1);
  };
  card.addEventListener('pointerup', endSwipe);
  card.addEventListener('pointercancel', endSwipe);
  card.addEventListener('click', () => {
    if (!swiped) openPhoto(points[selected].photo);
    swiped = false;
  });

  // ---- Moving around: drag, pinch, wheel, buttons, keys ----

  const fingers = new Map<number, { x: number; y: number; startX: number; startY: number }>();
  let dragged = false;
  dialog.addEventListener('pointerdown', (e) => {
    dragged = false;
    if ((e.target as Element).closest('[data-fixed]')) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY });
  });
  addEventListener('pointermove', (e) => {
    const finger = fingers.get(e.pointerId);
    if (!finger || busy) return;
    if (!dragged && Math.hypot(e.clientX - finger.startX, e.clientY - finger.startY) < 6) return;
    dragged = true;
    cancelAnimationFrame(frame);
    const spread = () => {
      const [a, b = a] = [...fingers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    const before = spread();
    finger.x = e.clientX;
    finger.y = e.clientY;
    const after = spread();
    view = { ...view, x: view.x + after.x - before.x, y: view.y + after.y - before.y };
    if (before.size && after.size) zoomAt(after.size / before.size, after.x, after.y);
    else paint();
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    addEventListener(type, (e) => fingers.delete(e.pointerId));
  }
  dialog.addEventListener('click', (e) => {
    if (!dragged && (e.target as Element).closest('svg') && selected >= 0) unselect();
  });
  dialog.addEventListener(
    'wheel',
    (e) => {
      if ((e.target as Element).closest('[data-strip]')) return;
      e.preventDefault();
      if (!busy) zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY);
    },
    { passive: false }
  );
  zoomButtons.addEventListener('click', (e) => {
    const factor = Number((e.target as Element).closest('button')?.value);
    const s = space();
    if (factor) zoomAt(factor, s.w / 2, (s.h - s.bottom + s.top) / 2, 350);
  });
  dialog.addEventListener('keydown', (e) => {
    if (busy) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  addEventListener('resize', () => dialog.open && paint());

  // ---- Opening and closing ----

  const maps = new Map<string, Promise<MapDetail>>();
  const load = (slug: string) => {
    if (!maps.has(slug)) {
      const request = fetch(`/maps/${slug}.json`).then((r) => {
        if (!r.ok) throw new Error(`No map for ${slug}`);
        return r.json() as Promise<MapDetail>;
      });
      request.catch(() => maps.delete(slug));
      maps.set(slug, request);
    }
    return maps.get(slug)!;
  };

  const fill = (link: HTMLAnchorElement) => {
    find('[data-title]').textContent = link.dataset.trip!;
    find<HTMLAnchorElement>('[data-grid]').href = link.href;
    strip.replaceChildren(find<HTMLTemplateElement>('template', link.parentElement!).content.cloneNode(true));
    strip.scrollLeft = 0;
    photos = [...strip.querySelectorAll('a')];
    points = photos.flatMap(({ dataset: { x, y } }, photo) => (x && y ? [{ x: Number(x), y: Number(y), photo }] : []));
    for (const layer of LAYERS) find(`.${layer}`, world).setAttribute('d', map[layer]);
    world.classList.toggle('city', !!map.city);
    const label = (kind: string) => ([name, x, y]: Label) => {
      const el = document.createElement('span');
      el.className = kind;
      el.textContent = name;
      return { el, x, y, width: 0, centered: kind === 'hood' };
    };
    labels = [...map.peaks.map(label('peak')), ...map.towns.map(label(map.city ? 'hood' : 'town'))];
    labelBox.replaceChildren(...labels.map((l) => l.el));
    selected = -1;
  };

  /** The page moved and scaled so one simple map sits exactly where the detailed one starts. */
  const zoomedIn = (link: HTMLAnchorElement) => {
    const now = find<SVGPathElement>('.simple', link).getScreenCTM()!;
    const box = places.getBoundingClientRect();
    const to = handover();
    const scale = to.k / now.a;
    return {
      transform: `translate(${to.x - box.x - (now.e - box.x) * scale}px, ${to.y - box.y - (now.f - box.y) * scale}px) scale(${scale})`,
      stroke: `${1.6 / scale}px`,
    };
  };
  const setZoom = (link: HTMLAnchorElement, zoom?: ReturnType<typeof zoomedIn>) => {
    document.body.classList.toggle('zooming', !!zoom);
    link.classList.toggle('chosen', !!zoom);
    places.style.transform = zoom?.transform ?? '';
    places.style.setProperty('--line', zoom?.stroke ?? '');
  };

  let current: HTMLAnchorElement | undefined;
  let busy = false;

  const open = async (link: HTMLAnchorElement, animate: boolean) => {
    const loading = load(link.dataset.slug!);
    if (animate) {
      map = { width: Number(link.dataset.width), height: Number(link.dataset.height) } as MapDetail;
      places.classList.add('moving');
      setZoom(link, zoomedIn(link));
      await wait(ZOOM_MS + 40);
    }
    map = await loading;
    fill(link);
    dialog.classList.toggle('plain', animate);
    dialog.showModal();
    for (const l of labels) l.width = l.el.offsetWidth;
    view = animate ? handover() : fit();
    paint();
    void dialog.offsetWidth; // lets the detail fade in from here
    dialog.classList.remove('plain');
    places.classList.remove('moving');
    setZoom(link);
    glide(fit(map.focus), animate ? 900 : 0);
    current = link;
  };

  const close = async (animate: boolean) => {
    const link = current!;
    current = undefined;
    unselect();
    if (animate) {
      const to = handover();
      const ms = Math.min(1100, 450 + Math.abs(Math.log(view.k / to.k)) * 170);
      dialog.classList.add('plain');
      glide(to, ms);
      await wait(ms + 60);
      setZoom(link, zoomedIn(link));
      void places.offsetWidth; // starts from here without animating to it
    }
    cancelAnimationFrame(frame);
    dialog.close();
    if (animate) {
      places.classList.add('moving');
      void places.offsetWidth;
      setZoom(link);
      link.classList.add('chosen');
      await wait(ZOOM_MS + 40);
      link.classList.remove('chosen');
      places.classList.remove('moving');
    }
    link.focus({ preventScroll: true });
  };

  // The address holds the open trip, so the back button closes it and links to it work.
  const wanted = () => page.querySelector<HTMLAnchorElement>(`a[data-slug="${CSS.escape(location.hash.slice(1))}"]`) ?? undefined;
  const sync = async (animate = !calm.matches) => {
    if (busy) return;
    busy = true;
    try {
      while (wanted() !== current) {
        if (current) await close(animate);
        else await open(wanted()!, animate);
      }
    } catch {
      // The map didn't load: show the photos on their own page.
      const link = wanted();
      if (link) location.replace(link.href);
    }
    busy = false;
  };

  const leave = () => {
    if (busy) return;
    if (history.state?.fromMap) history.back();
    else {
      history.replaceState(null, '', location.pathname);
      sync();
    }
  };

  page.querySelectorAll<HTMLAnchorElement>('a[data-slug]').forEach((link) => {
    link.addEventListener('pointerenter', () => load(link.dataset.slug!).catch(() => {}));
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (busy) return;
      history.pushState({ fromMap: true }, '', `#${link.dataset.slug}`);
      sync();
    });
  });
  find('[data-back]').addEventListener('click', leave);
  dialog.addEventListener('cancel', (e) => {
    if (e.target !== dialog) return;
    e.preventDefault();
    leave();
  });
  addEventListener('popstate', () => sync());
  sync(false);
};
