/** Shows photo links one at a time in a PhotoViewer. Each link points at the
 *  large photo, with its caption in data-photo and its alt text on the image. */
export const createViewer = (viewer: HTMLDialogElement, onClose?: (index: number) => void) => {
  const img = viewer.querySelector('img')!;
  const caption = viewer.querySelector<HTMLElement>('[data-caption]')!;
  const count = viewer.querySelector<HTMLElement>('[data-count]')!;
  let links: HTMLAnchorElement[] = [];
  let current = 0;

  const show = (i: number) => {
    current = (i + links.length) % links.length;
    const link = links[current];
    img.src = link.href;
    img.alt = link.querySelector('img')!.alt;
    caption.textContent = link.dataset.photo ?? '';
    count.textContent = `${current + 1} of ${links.length}`;
  };

  viewer.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest('button');
    if (button?.dataset.step) show(current + Number(button.dataset.step));
    else if (button) viewer.close();
  });
  viewer.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowRight') show(current + 1);
    if (e.key === 'ArrowLeft') show(current - 1);
  });
  viewer.addEventListener('close', () => onClose?.(current));

  return {
    open(list: HTMLAnchorElement[], i: number) {
      links = list;
      show(i);
      viewer.showModal();
    },
  };
};
