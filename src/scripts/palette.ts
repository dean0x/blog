import { isThemeSlug } from '@/lib/theme-slugs';
import { path } from '@/lib/urls';
import type { Article } from '@/pages/search.json';
import { profiles, site } from '@/site.config';
import css from '@/styles/palette.css?inline';

export interface PaletteActions {
  readonly toggleTheme: () => void;
}

const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 512;
const heading = (v: unknown): boolean =>
  record(v) && (v['depth'] === 2 || v['depth'] === 3) && text(v['text']) && text(v['slug']) &&
  !/[\ud800-\udfff]/u.test(v['slug']);

const article = (v: unknown): v is Article => {
  if (!record(v)) return false;
  const { title, date, href, description, tags, headings } = v;
  const posts = path('/posts/');
  const themes = path('/themes/');
  const projects = path('/projects/');
  const safePath = text(href) && (
    (href.startsWith(posts) && /^[\p{L}\p{N}_-]+\/$/u.test(href.slice(posts.length))) ||
    (href.startsWith(themes) && href.endsWith('/') && isThemeSlug(href.slice(themes.length, -1))) ||
    (href.startsWith(projects) && /^[a-z0-9-]+\/$/.test(href.slice(projects.length)))
  );
  return text(title) && text(date) && text(description) && safePath &&
    Array.isArray(tags) && tags.length <= 6 && tags.every(text) &&
    Array.isArray(headings) && headings.length <= 256 && headings.every(heading);
};

const load = async (): Promise<Article[] | null> => {
  try {
    const response = await fetch(path('/search.json'), { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const body = await response.text();
    if (body.length > 2_000_000) return null;
    const data: unknown = JSON.parse(body);
    return Array.isArray(data) && data.length <= 2000 && data.every(article) ? data : null;
  } catch {
    return null;
  }
};

const icons = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  article: 'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3',
  section: 'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
  home: 'M3 10l9-7 9 7v10h-7v-6h-4v6H3z',
  about: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
  theme: 'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18v18',
  copy: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  link: 'M9 4h11v11M20 4 4 20',
  rss: 'M4 4a16 16 0 0 1 16 16M4 11a9 9 0 0 1 9 9M6 19a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
};

const icon = (name: keyof typeof icons) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(ns, 'path');
  line.setAttribute('d', icons[name]);
  svg.append(line);
  return svg;
};

type Item = {
  readonly title: string;
  readonly icon: keyof typeof icons;
  readonly date?: string;
  readonly detail?: string;
  readonly rank?: number;
} & ({ readonly href: string } | { readonly run: () => void });

const lower = (s: string) => s.toLowerCase().replaceAll('’', "'");
const containsAll = (title: string, words: string[]) => {
  const value = lower(title);
  return words.every(word => value.includes(word));
};
const section = (post: Article, slug: string) => `${post.href}#${encodeURIComponent(slug)}`;

const search = (post: Article, words: string[]): Item[] => {
  const { title, tags, headings, description, date, href } = post;
  const item = { title, date, href, icon: 'article' } as const;
  const name = lower(title);
  const rest = words.filter(word => !name.includes(word));
  if (!rest.length) return [{ ...item, rank: name.startsWith(words.join(' ')) ? 0 : 1 }];

  const labels = tags.filter(tag => rest.some(word => lower(tag).includes(word)));
  const other = rest.filter(word => !lower(labels.join(' ')).includes(word));
  if (!other.length) return [{ ...item, detail: labels.join(' · '), rank: 2 }];

  const sections = headings.filter(h => other.some(word => lower(h.text).includes(word)));
  const missing = other.filter(word => !sections.some(h => lower(h.text).includes(word)));
  if (!containsAll(description, missing)) return [];
  const details = missing.length ? [...labels, description] : labels;
  if (!sections.length) return [{ ...item, detail: details.join(' · '), rank: 4 }];

  const complete = sections.filter(h => containsAll(h.text, other.filter(word => !missing.includes(word))));
  return (complete.length ? complete : sections).map(h => ({
    ...item, href: section(post, h.slug), detail: [h.text, ...details].join(' · '), rank: missing.length ? 4 : 3,
  }));
};

const node = <K extends keyof HTMLElementTagNameMap>(tag: K, label = '') => {
  const el = document.createElement(tag);
  el.textContent = label;
  return el;
};

const highlight = (label: string, words: string[]) => {
  const span = node('span');
  const source = lower(label);
  let start = 0;
  for (let i = 0; i < label.length; i++) {
    const word = words.find(w => source.startsWith(w, i));
    if (!word) continue;
    span.append(label.slice(start, i), node('mark', label.slice(i, i + word.length)));
    start = i + word.length;
    i = start - 1;
  }
  span.append(label.slice(start));
  return span;
};

const dialog = node('dialog');
dialog.className = 'palette';
dialog.ariaLabel = 'Command menu';
const bar = node('div');
const field = node('input');
const close = node('button', 'Esc');
const results = node('div');
const message = node('p');
const status = node('span');
const rows: HTMLElement[] = [];
let active = 0;
// Undefined means the request is in progress. Retry a failed request on the next open.
let posts: Article[] | null | undefined = null;

const select = (index: number, scroll = false) => {
  const row = rows[index];
  if (!row) return;
  rows[active]?.setAttribute('aria-selected', 'false');
  active = index;
  row.ariaSelected = 'true';
  field.setAttribute('aria-activedescendant', row.id);
  if (scroll) row.scrollIntoView({ block: 'nearest' });
};

const control = (item: Item) => {
  if ('run' in item) {
    const button = node('button');
    button.onclick = item.run;
    return button;
  }
  const link = node('a');
  const url = new URL(item.href, location.origin);
  const isProfile = profiles.includes(url.href);
  if (url.origin === location.origin || isProfile) link.href = url.href;
  link.rel = isProfile ? 'me noopener' : 'noopener';
  link.onclick = () => dialog.close();
  return link;
};

const option = (item: Item, words: string[]) => {
  const row = control(item);
  row.tabIndex = -1;
  const index = rows.length;
  row.id = `result-${index}`;
  row.role = 'option';
  row.ariaSelected = 'false';
  const label = highlight(item.title, words);
  if (item.detail) {
    const detail = node('small');
    detail.append(highlight(item.detail, words));
    label.append(detail);
  }
  row.append(icon(item.icon), label);
  if (item.date) {
    const date = node('span', item.date);
    date.className = 'pixel';
    row.append(date);
  }
  row.onpointermove = e => {
    if (e.pointerType !== 'touch' && active !== index) select(index);
  };
  row.onmousedown = e => e.preventDefault();
  rows.push(row);
  return row;
};

const group = (name: string, items: Item[], words: string[]) => {
  if (!items.length) return;
  const list = node('div');
  list.role = 'group';
  list.ariaLabel = name;
  const heading = node('div', name);
  heading.className = 'pixel';
  heading.ariaHidden = 'true';
  list.append(heading, ...items.map(item => option(item, words)));
  results.append(list);
};

const copy = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    message.textContent = 'Link copied.';
  } catch {
    message.textContent = 'Could not copy the link. Copy it from the address bar.';
  }
};

const render = ({ toggleTheme }: PaletteActions) => {
  const words = lower(field.value).split(/\s+/).filter(Boolean);
  rows.length = 0;
  results.replaceChildren();
  results.scrollTop = 0;
  field.removeAttribute('aria-activedescendant');
  const articles = (posts ?? []).flatMap(post => search(post, words)).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const titleMatch = (articles[0]?.rank ?? 0) < 2;
  const marks = words.toSorted((a, b) => b.length - a.length);
  if (titleMatch) group('Articles', articles, marks);
  const here = posts?.find(post => post.href === location.pathname.replace(/\/?$/, '/'));
  if (here && !words.length) {
    group('Contents', here.headings.filter(h => h.depth === 2).map(h => ({
      title: h.text, icon: 'section', href: section(here, h.slug),
    })), words);
  }
  const local = (name: string, items: Item[]) => group(name, items.filter(i => containsAll(i.title, words)), words);
  local('Pages', [
    { title: 'Index', icon: 'home', href: path('/') },
    { title: 'About', icon: 'about', href: path('/about/') },
  ]);
  local('Actions', [
    { title: 'Change theme', icon: 'theme', run: () => { dialog.close(); toggleTheme(); } },
    { title: 'Copy page link', icon: 'copy', run: copy },
  ]);
  local('Links', [
    { title: `${site.x.handle} on X`, icon: 'link', href: site.x.url },
    { title: 'GitHub', icon: 'link', href: site.github },
    { title: 'LinkedIn', icon: 'link', href: site.linkedin },
    { title: 'RSS', icon: 'rss', href: path('/rss.xml') },
  ]);
  if (!titleMatch) group('Articles', articles, marks);
  select(0);
  status.textContent = `${rows.length} result${rows.length === 1 ? '' : 's'}`;
  message.textContent = rows.length ? '' : 'No results. Try another word.';
  if (posts === null) message.textContent = 'Article search is not available now.';
  if (posts === undefined) message.textContent = 'Search will be ready soon.';
};

const navigate = (e: KeyboardEvent) => {
  if (e.isComposing || !rows.length) return;
  const n = rows.length;
  switch (e.key) {
    case 'ArrowDown': select((active + 1) % n, true); break;
    case 'ArrowUp': select((active + n - 1) % n, true); break;
    case 'Home': select(0, true); break;
    case 'End': select(n - 1, true); break;
    case 'Enter': {
      const row = rows[active];
      if (row instanceof HTMLAnchorElement && (e.metaKey || e.ctrlKey)) row.target = '_blank';
      row?.click();
      break;
    }
    default: return;
  }
  e.preventDefault();
};

const fit = () => {
  if (!dialog.open || !visualViewport) return;
  dialog.style.setProperty('--available', `${visualViewport.height}px`);
  dialog.style.top = `${visualViewport.offsetTop}px`;
};

const setup = () => {
  document.head.append(node('style', css));
  results.id = 'palette-results';
  results.role = 'listbox';
  results.ariaLabel = 'Results';
  field.role = 'combobox';
  field.ariaLabel = 'Search articles and commands';
  field.ariaExpanded = 'true';
  field.ariaAutoComplete = 'list';
  field.setAttribute('aria-controls', results.id);
  field.placeholder = 'Search or run a task';
  field.autofocus = true;
  field.autocomplete = 'off';
  field.spellcheck = false;
  field.maxLength = 128;
  field.onkeydown = navigate;
  close.ariaLabel = 'Esc, close the menu';
  close.onclick = () => dialog.close();
  bar.append(icon('search'), field, close);
  status.className = 'sr';
  status.role = message.role = 'status';
  dialog.append(bar, message, results, status);
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  };
  visualViewport?.addEventListener('resize', fit);
  visualViewport?.addEventListener('scroll', fit);
  document.body.append(dialog);
};

export const open = (actions: PaletteActions): void => {
  if (dialog.open) return dialog.close();
  if (!dialog.isConnected) setup();
  field.value = '';
  field.oninput = () => render(actions);
  dialog.classList.toggle('gutter', innerWidth > document.documentElement.clientWidth);
  dialog.showModal();
  fit();
  if (posts === null) {
    posts = undefined;
    void load().then(data => {
      posts = data;
      if (dialog.open) render(actions);
    });
  }
  render(actions);
};
