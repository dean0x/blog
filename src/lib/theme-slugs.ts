export const THEME_SLUGS = ['limits-and-cost', 'context', 'agents-together', 'review-and-quality', 'safety', 'prompts-as-code'] as const;

export type ThemeSlug = (typeof THEME_SLUGS)[number];

export const isThemeSlug = (slug: string): slug is ThemeSlug => THEME_SLUGS.some((key) => slug === key);
