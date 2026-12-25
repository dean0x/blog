/** Small changes to the HTML of each post: heading links, wide tables, names and links to other sites. */
import { satteriHeadingIdsPlugin } from '@astrojs/markdown-satteri';
import type { Element } from 'hast';
import { defineHastPlugin, type HastPluginEntry } from 'satteri';

import { site } from '../site.config.ts';
import { cellParts, codeParts, partNodes, SHORT, textParts } from './names.ts';

const headingLinks = defineHastPlugin({
  name: 'heading-links',
  element: {
    filter: ['h2', 'h3', 'h4'],
    visit(node, ctx) {
      const id = node.properties['id'];
      // The footnotes heading is only for screen readers.
      if (typeof id !== 'string' || id === 'footnote-label') return;
      const anchor: Element = {
        type: 'element',
        tagName: 'a',
        properties: { className: ['anchor'], href: `#${id}`, ariaLabel: `Link to section: ${ctx.textContent(node)}` },
        children: [],
      };
      // One box for the whole text: the heading is a flex row, and each piece of code would be an item with a gap of its own.
      const text: Element = { type: 'element', tagName: 'span', properties: {}, children: [...node.children] };
      ctx.replaceNode(node, { type: 'element', tagName: node.tagName, properties: { ...node.properties }, children: [text, anchor] });
    },
  },
});

const scrollingTables = defineHastPlugin({
  name: 'scrolling-tables',
  element: {
    filter: ['table'],
    visit(node, ctx) {
      // The names of the columns tell two tables on one page apart.
      const cells = (element: Element): readonly Element[] =>
        element.children.flatMap((child) => (child.type !== 'element' ? [] : child.tagName === 'th' ? [child] : cells(child)));
      const columns = cells(node).map((cell) => ctx.textContent(cell).trim()).filter(Boolean);
      ctx.wrapNode(node, {
        type: 'element',
        tagName: 'div',
        properties: { className: ['table'], tabIndex: 0, role: 'region', ariaLabel: ['Table', columns.join(', ')].filter(Boolean).join(': ') },
        children: [],
      });
    },
  },
});

/** Marks links to other sites, and puts the base path in front of links inside this site: `/about/`. */
const links = defineHastPlugin({
  name: 'links',
  element: {
    filter: ['a'],
    visit(node, ctx) {
      const href = node.properties['href'];
      if (typeof href !== 'string') return;
      if (/^https?:/.test(href)) ctx.setProperty(node, 'className', ['out']);
      else if (/^\/(?!\/)/.test(href)) ctx.setProperty(node, 'href', site.base + href);
    },
  },
});

const NOT_PROSE: ReadonlySet<string> = new Set(['code', 'pre', 'script', 'style', 'svg']);

/** A command option and a name never break in the middle. A short value such as `a = 1` stays in one line too, but not in a table, because a phone has little space there. */
const names = defineHastPlugin({
  name: 'names',
  element: {
    filter: ['code'],
    visit(node, ctx) {
      const parent = ctx.parent(node);
      if (parent?.type === 'element' && parent.tagName === 'pre') return;
      const code = ctx.textContent(node);
      const inCell = parent?.type === 'element' && parent.tagName === 'td';
      if (!inCell && code.length <= SHORT) ctx.setProperty(node, 'className', ['whole']);
      else ctx.setField(node, 'children', partNodes(inCell ? cellParts(code) : codeParts(code)));
    },
  },
  text(node, ctx) {
    const parts = textParts(node.value);
    if (!parts.some(({ className }) => className)) return;
    let parent: ReturnType<typeof ctx.parent> = ctx.parent(node);
    while (parent && parent.type !== 'root') {
      if (parent.type === 'element' && NOT_PROSE.has(parent.tagName)) return;
      parent = ctx.parent(parent);
    }
    ctx.replaceNode(node, partNodes(parts));
  },
});

export const prosePlugins: HastPluginEntry[] = [satteriHeadingIdsPlugin(), headingLinks, scrollingTables, names, links];
