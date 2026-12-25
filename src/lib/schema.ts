/** Structured data (schema.org) for search and answer engines. */
import { isoDate } from '@/lib/dates';
import { countWords, lastChange, publishedOn, type Post } from '@/lib/posts';
import { projects, type Project } from '@/lib/projects';
import type { Theme, ThemePage } from '@/lib/themes';
import { absolute, postPath, projectPath, shareImagePath, themePath } from '@/lib/urls';
import { site } from '@/site.config';

type Node = Readonly<Record<string, unknown>>;

const home = absolute('/');
const personId = `${home}#person`;
const blogId = `${home}#blog`;

const person: Node = {
  '@type': 'Person',
  '@id': personId,
  name: site.author,
  url: absolute('/about/'),
  sameAs: [site.github, site.x.url],
};

type Crumb = readonly [name: string, url: string];

const breadcrumbs = (...items: readonly Crumb[]): Node => {
  const trail: readonly Crumb[] = [[site.title, home], ...items];
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
  };
};

const themeCrumb = (theme: Theme): Crumb => [theme.data.name, absolute(themePath(theme.id))];

const graph = (...nodes: Node[]): Node => ({ '@context': 'https://schema.org', '@graph': nodes });

export const indexSchema = (): Node =>
  graph(person, {
    '@type': 'Blog',
    '@id': blogId,
    url: home,
    name: site.title,
    description: site.description,
    inLanguage: site.language,
    author: { '@id': personId },
  });

export const aboutSchema = (): Node =>
  graph(
    { '@type': 'ProfilePage', url: absolute('/about/'), name: `About ${site.author}`, mainEntity: { '@id': personId } },
    person,
    breadcrumbs(['About', absolute('/about/')]),
  );

const software = ({ key, name, summary, repository, language }: Project): Node => ({
  '@type': 'SoftwareSourceCode',
  '@id': `${absolute(projectPath(key))}#project`,
  name,
  description: `${name} ${summary}`,
  url: absolute(projectPath(key)),
  ...(repository && { codeRepository: repository, programmingLanguage: language, license: 'https://spdx.org/licenses/MIT.html' }),
  author: { '@id': personId },
});

export const projectSchema = (project: Project, latest?: { version: string; date: Date }): Node =>
  graph(
    { ...software(project), ...(latest && { version: latest.version, dateModified: isoDate(latest.date) }) },
    person,
    breadcrumbs([project.name, absolute(projectPath(project.key))]),
  );

export const releasesSchema = (description: string): Node => {
  const url = absolute('/releases/');
  return graph(
    { '@type': 'CollectionPage', url, name: 'Releases', description, inLanguage: site.language, author: { '@id': personId } },
    person,
    breadcrumbs(['Releases', url]),
  );
};

export const themeSchema = ({ theme, posts, updated }: ThemePage): Node => {
  const [name, url] = themeCrumb(theme);
  return graph(
    {
      '@type': 'CollectionPage', url, name, description: theme.data.description, inLanguage: site.language,
      ...(updated && { dateModified: isoDate(updated) }),
      hasPart: posts.map((post) => {
        const address = absolute(postPath(post.id));
        return { '@id': `${address}#post`, '@type': 'BlogPosting', url: address, headline: post.data.title };
      }),
    },
    breadcrumbs([name, url]),
  );
};

export const postSchema = (post: Post, theme?: Theme): Node => {
  const url = absolute(postPath(post.id));
  const { kind, project } = post.data;
  return graph(
    {
      '@type': 'BlogPosting',
      '@id': `${url}#post`,
      mainEntityOfPage: url,
      url,
      headline: post.data.title,
      description: post.data.description,
      image: { '@type': 'ImageObject', url: absolute(shareImagePath(post.id)), width: 1200, height: 630 },
      datePublished: publishedOn(post).toISOString(),
      dateModified: lastChange(post).toISOString(),
      ...(kind && { articleSection: kind }),
      ...(project && { about: software(projects[project]) }),
      keywords: post.data.tags,
      wordCount: countWords(post.body ?? ''),
      inLanguage: site.language,
      isPartOf: { '@type': 'Blog', '@id': blogId, name: site.title, url: home },
      author: person,
      publisher: { '@id': personId },
    },
    theme ? breadcrumbs(themeCrumb(theme), [post.data.title, url]) : breadcrumbs([post.data.title, url]),
  );
};
