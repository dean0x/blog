import type { APIRoute } from 'astro';
import { listPosts, labelOf } from '@/lib/posts';
import { isEarly, PROJECTS, projects } from '@/lib/projects';
import { listThemes } from '@/lib/themes';
import { absolute, markdownPath, projectPath, themePath } from '@/lib/urls';
import { site } from '@/site.config';

/** An index for AI readers in the format of llmstxt.org. Article links go to Markdown. */
export const GET: APIRoute = async () => {
  const posts = await listPosts();
  const articles = posts.map(
    (post) => `- [${post.data.title}](${absolute(markdownPath(post.id))}): ${labelOf(post)}. ${post.data.description}`,
  );
  const tools = PROJECTS.map(
    (key) => `- [${projects[key].name}](${absolute(projectPath(key))}): ${isEarly(key) ? 'Not released yet. ' : ''}${projects[key].name} ${projects[key].summary}`,
  );
  const themes = (await listThemes(posts)).map(
    ({ theme }) => `- [${theme.data.name}](${absolute(themePath(theme.id))}): ${theme.data.description}`,
  );
  const sections = [
    `# ${site.title}`,
    `> ${site.description}`,
    ...(articles.length > 0 ? [`## Articles\n\n${articles.join('\n')}`] : []),
    ...(themes.length > 0 ? [`## Themes\n\n${themes.join('\n')}`] : []),
    `## Projects, each with its releases\n\n${tools.join('\n')}`,
    `## More\n\n- [About](${absolute('/about/')}): who writes this blog\n- [RSS](${absolute('/rss.xml')}): new articles\n- [X](${site.x.url}): ${site.x.handle}\n- [GitHub](${site.github}): the open-source tools\n- [LinkedIn](${site.linkedin}): the profile of ${site.author}`,
  ];
  return new Response(`${sections.join('\n\n')}\n`);
};
