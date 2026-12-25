/** Small changes to the HTML of each post: heading links, wide tables, short code and links to other sites. */
import { satteriHeadingIdsPlugin } from '@astrojs/markdown-satteri';
import type { Element, ElementContent } from 'hast';
import { defineHastPlugin, type HastPluginEntry } from 'satteri';

import { site } from '../site.config.ts';

/** This many characters fit in one line on a phone, also in a list. */
export const SHORT_CODE = 24;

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
      else if (/^\/(?!\/)/.test(href)) ctx.setProperty(node, 'href', site.base.replace(/\/$/, '') + href);
    },
  },
});

const BREAK_AFTER = /(?<=\S[/:_])(?=\w)/;

/** Text that can break after `/`, `:` and `_`, but not after the `/` that starts a command. */
const breakable = (value: string): ElementContent[] =>
  value.split(BREAK_AFTER).flatMap((part, index): ElementContent[] => [
    ...(index ? [{ type: 'element' as const, tagName: 'wbr', properties: {}, children: [] }] : []),
    { type: 'text', value: part },
  ]);

/** A command option never breaks between its two hyphens, and a short value such as `mainland-cn` stays in one line. A long name in a table can break, because a phone has little space there. */
const shortCode = defineHastPlugin({
  name: 'short-code',
  element: {
    filter: ['code'],
    visit(node, ctx) {
      const parent = ctx.parent(node);
      if (parent?.type === 'element' && parent.tagName === 'pre') return;
      const code = ctx.textContent(node);
      const inCell = parent?.type === 'element' && parent.tagName === 'td';
      if (!inCell && code.length <= SHORT_CODE) {
        ctx.setProperty(node, 'className', ['whole']);
        return;
      }
      const parts = code.split(/((?<=^|[\s"])(?:--?[\w-]+|\w+(?:-\w+)+(?=[\s"]|$)))/);
      const whole = (part: string) => /^--?\w/.test(part) || (!inCell && part.length <= SHORT_CODE && /^\w+(?:-\w+)+$/.test(part));
      if (parts.length === 1 && !(inCell && BREAK_AFTER.test(code))) return;
      ctx.setField(
        node,
        'children',
        parts.filter(Boolean).flatMap((value): ElementContent[] => {
          if (whole(value)) return [{ type: 'element', tagName: 'span', properties: { className: ['whole'] }, children: [{ type: 'text', value }] }];
          return inCell ? breakable(value) : [{ type: 'text', value }];
        }),
      );
    },
  },
});

export const prosePlugins: HastPluginEntry[] = [satteriHeadingIdsPlugin(), headingLinks, scrollingTables, shortCode, links];
