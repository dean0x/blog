/** Reading progress, contents, copy buttons and heading links of a post or a theme. */
const root = document.documentElement;
const island = document.querySelector<HTMLDetailsElement>('[data-island]');
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-island] ol a')];
const sections = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
const count = document.querySelector('[data-count]');
const SHOW_AFTER = 250;
const NEAR_END = 100;
const CURRENT_LINE = 140;

let queued = false;
const update = (): void => {
  queued = false;
  const end = root.scrollHeight - innerHeight;
  const inText = scrollY > SHOW_AFTER && scrollY < end - NEAR_END;
  // The contents marker does not go away under a reader who is in it with the keyboard.
  const reading = inText || island?.querySelector(':focus-visible') != null;
  root.toggleAttribute('data-reading', reading);
  if (!reading && island) island.open = false;
  root.style.setProperty('--progress', String(Math.min(1, scrollY / Math.max(1, end))));
  const current = sections.findLastIndex((section) => section !== null && section.getBoundingClientRect().top < CURRENT_LINE);
  if (count) count.textContent = `${current + 1}/${sections.length}`;
  links.forEach((link, index) => {
    if (index === current) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
};
const queue = (): void => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(update);
};

if (island) {
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  island.addEventListener('focusout', queue);
  queue();
}

const copy = async (text: string, control: HTMLElement): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    return; // No permission: the button does not claim success.
  }
  const label = control.getAttribute('aria-label') ?? '';
  control.dataset['done'] = '';
  control.setAttribute('aria-label', 'Copied');
  setTimeout(() => {
    delete control.dataset['done'];
    control.setAttribute('aria-label', label);
  }, 2500);
};

/** A terminal block gives its commands. Other blocks give their lines, without the removed ones. */
const codeText = (figure: Element): string => {
  const lines = figure.classList.contains('term') ? '.cmd' : '.l:not(.del)';
  return [...figure.querySelectorAll(lines)].map((line) => line.textContent).join('\n');
};

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const button = target?.closest<HTMLElement>('.copy');
  const figure = button?.closest('.code');
  if (button && figure) void copy(codeText(figure), button);

  const anchor = target?.closest<HTMLAnchorElement>('.anchor');
  if (anchor) void copy(anchor.href, anchor);

  if (island?.open && (!island.contains(target) || target?.closest('ol a'))) island.open = false;
});

if (document.querySelector('[data-footnote-ref]') && matchMedia('(hover: hover)').matches) {
  void import('@/scripts/notes').then(({ showNotes }) => showNotes());
}

island?.addEventListener('focusout', ({ relatedTarget }) => {
  if (relatedTarget instanceof Node && !island.contains(relatedTarget)) island.open = false;
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !island?.open) return;
  island.open = false;
  island.querySelector('summary')?.focus();
});
