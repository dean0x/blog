/**
 * Finds places in a finished build that do not name each project. Usage: node tools/check-projects.ts <folder>
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECTS, projects, RELEASED, type ProjectKey } from '../src/lib/projects.ts';
import { site } from '../src/site.config.ts';

const main = (html: string): string => html.slice(html.indexOf('<main'), html.lastIndexOf('</main>'));
const filter = (html: string): string => /<nav[^>]*aria-label="Filter by project"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';

/** Each place where a reader or an agent looks for our tools: the part of the file, and the projects that it must name. */
const PLACES: readonly (readonly [file: string, part: (text: string) => string, keys: readonly ProjectKey[]])[] = [
  ['index.html', main, PROJECTS],
  ['about/index.html', main, PROJECTS],
  ['releases/index.html', filter, RELEASED],
  ['llms.txt', String, PROJECTS],
  ['search.json', String, PROJECTS],
  ['sitemap.xml', String, PROJECTS],
];

export const missingProjects = (dist: string): readonly string[] => {
  const pages = PROJECTS.filter((key) => !existsSync(join(dist, `projects/${key}/index.html`))).map((key) => `${key} has no page`);
  const places = PLACES.flatMap(([file, part, keys]) => {
    if (!existsSync(join(dist, file))) return [`${file} is not in the build`];
    const text = part(readFileSync(join(dist, file), 'utf8'));
    return keys
      .filter((key) => {
        const link = text.includes(`${site.base}/projects/${key}/`) || text.includes(`href="#${key}"`);
        return !link || (file !== 'sitemap.xml' && !text.includes(projects[key].name));
      })
      .map((key) => `${file} does not list ${projects[key].name}`);
  });
  return [...pages, ...places];
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = process.argv[2];
  const missing = dist ? missingProjects(resolve(dist)) : ['Usage: node tools/check-projects.ts <folder>'];
  missing.forEach((line) => console.error(line));
  if (missing.length === 0) console.log(`All ${PROJECTS.length} projects are in each place.`);
  process.exitCode = missing.length === 0 ? 0 : 1;
}
