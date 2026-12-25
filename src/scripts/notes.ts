/** Shows a footnote beside its number while the pointer or the focus is on it. Loads only on a post with notes. */
const DELAY_MS = 200;
const EDGE = 16;
const GAP = 10;

/** The text of the note without links and the way back: the preview is only to look at, the number still goes to the note. */
const copyOf = (note: Element): DocumentFragment => {
  const content = document.createDocumentFragment();
  content.append(...[...note.childNodes].map((node) => node.cloneNode(true)));
  content.querySelectorAll('[data-footnote-backref]').forEach((link) => link.remove());
  content.querySelectorAll('a').forEach((link) => {
    const text = document.createElement('span');
    text.append(...link.childNodes);
    link.replaceWith(text);
  });
  return content;
};

export const showNotes = (): void => {
  const preview = document.createElement('div');
  preview.className = 'note-preview';
  // A screen reader follows the link to the note, so it does not need the copy.
  preview.setAttribute('aria-hidden', 'true');
  document.querySelector('.prose')?.append(preview);
  let timer = 0;

  const hide = (): void => {
    clearTimeout(timer);
    preview.removeAttribute('data-open');
  };
  const show = (link: HTMLAnchorElement): void => {
    const note = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if (!note) return;
    preview.replaceChildren(copyOf(note));
    const at = link.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = preview;
    const left = Math.max(EDGE, Math.min(at.left + at.width / 2 - width / 2, document.documentElement.clientWidth - width - EDGE));
    const above = at.top - height - GAP > 72;
    preview.style.left = `${left}px`;
    preview.style.top = `${above ? at.top - height - GAP : at.bottom + GAP}px`;
    preview.setAttribute('data-open', '');
  };

  document.querySelectorAll<HTMLAnchorElement>('[data-footnote-ref]').forEach((link) => {
    link.addEventListener('pointerenter', () => {
      timer = window.setTimeout(show, DELAY_MS, link);
    });
    link.addEventListener('pointerleave', hide);
    link.addEventListener('focus', () => link.matches(':focus-visible') && show(link));
    link.addEventListener('blur', hide);
  });
  addEventListener('scroll', hide, { passive: true });
  addEventListener('keydown', ({ key }) => key === 'Escape' && hide());
};
