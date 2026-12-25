# dean0x.github.io

The source of [Dean Sharon's blog](https://dean0x.github.io/): a static [Astro](https://astro.build) site on GitHub Pages.

This repo has the code of the site and the published articles. GitHub builds and publishes the site after each push to `main`.

## Run it

You need Node 22.23.4 or newer.

| Command | What it does |
| --- | --- |
| `npm ci` | Installs the packages. |
| `npm run dev` | Opens the blog on http://127.0.0.1:4321/. |
| `npm run build` | Builds the site into `dist`. |
| `npm run check` | Finds type errors. |
| `npm test` | Checks the colors, the Markdown export, the links and the build. |

## Where things are

- `src/content/posts/`: the articles. The file name is the address: `my-post.mdx` is `/posts/my-post/`.
- `src/content/themes/`: the text of the theme pages.
- `src/components/post/`: the parts that an article can use, for example a chart or a terminal session.
- `src/site.config.ts`: the public address and the name of the site.
- `src/old-addresses.json`: the pages and files that were below `/blog/` before the site moved to the root. The build keeps these addresses.

Is something wrong in an article? Open an issue.

## License

- **Code:** [MIT](LICENSE).
- **Articles:** [CC BY-NC 4.0](src/content/LICENSE). This is the text in `src/content/`, with the pictures and clips of the articles, also those in `src/assets/figures/` and `src/assets/clips/`. You can share and adapt it, but not for business use. Name Dean Sharon, link to the original and to the license, and say what you changed.
- **Fonts:** see [THIRD_PARTY.md](THIRD_PARTY.md).

The name Dean Sharon and the D+S logo are not part of either license.
