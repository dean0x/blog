/** Puts a finished drafts build in place at once, so that an open preview never shows half a build. */
import { rename, rm } from 'node:fs/promises';

await rm('dist-old', { recursive: true, force: true });
await rename('dist-drafts', 'dist-old').catch((error) => {
  if (error.code !== 'ENOENT') throw error;
});
await rename('dist-next', 'dist-drafts');
await rm('dist-old', { recursive: true, force: true });
