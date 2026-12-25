import { execFileSync } from 'node:child_process';
import astro from 'astro/package.json';

const readCommit = (): string | undefined => {
  try {
    const output = execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return output.trim();
  } catch {
    // A copy of the source without git history still builds.
    return undefined;
  }
};

export const commit: string | undefined = readCommit();
export const generator = `Astro ${astro.version}`;
