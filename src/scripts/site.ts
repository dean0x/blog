/**
 * The only script of every page: theme, command menu, footer focus. It is deferred and about 1 KB.
 * The palette loads after the reader asks for it.
 */
const root = document.documentElement;

const toggleTheme = (): void => {
  const light = root.dataset['theme'] !== 'light';
  if (light) root.dataset['theme'] = 'light';
  else delete root.dataset['theme'];
  try {
    localStorage.setItem('theme', light ? 'light' : 'dark');
  } catch {
    // The browser blocks storage: the choice holds for this page only.
  }
};

const openPalette = async (): Promise<void> => {
  const { open } = await import('@/scripts/palette');
  open({ toggleTheme });
};

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest('[data-toggle-theme]')) toggleTheme();
  if (target?.closest('[data-open-palette]')) void openPalette();
});

document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    void openPalette();
  }
});

// On larger screens the page covers the footer. Keyboard focus in it scrolls it into view.
const footer = document.querySelector('body > footer');
footer?.addEventListener('focusin', () => {
  if (getComputedStyle(footer).position === 'sticky') scrollTo({ top: root.scrollHeight });
});
