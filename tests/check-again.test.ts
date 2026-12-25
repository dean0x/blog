import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const copy = mkdtempSync(join(tmpdir(), 'blog-check-again-'));
after(() => rmSync(copy, { recursive: true, force: true }));
for (const name of ['package.json', 'tools']) cpSync(join(root, name), join(copy, name), { recursive: true });
symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));
const posts = join(copy, 'src/content/posts');
mkdirSync(posts, { recursive: true });

const run = (...args: string[]) => spawnSync('npm', ['--silent', 'run', 'check:again', '--', ...args], {
  cwd: copy,
  encoding: 'utf8',
  timeout: 10_000,
  killSignal: 'SIGKILL',
});

test('lists each overdue file, check date, and days late, and exits zero', () => {
  writeFileSync(join(posts, 'first.md'), '---\ncheckAgain: 2026-12-01\n---\n');
  writeFileSync(join(posts, 'draft.mdx'), '---\ndraft: true\ncheckAgain: 2026-12-21\n---\n');
  writeFileSync(join(posts, 'today.md'), '---\ncheckAgain: 2026-12-23\n---\n');
  writeFileSync(join(posts, 'future.md'), '---\ncheckAgain: 2026-12-24\n---\n');
  writeFileSync(join(posts, 'no-date.md'), '---\ntitle: Text\n---\n\ncheckAgain: 2026-01-01\n');
  const { status, stdout, stderr } = run('--today=2026-12-23');
  assert.equal(status, 0, stderr);
  assert.equal(stdout, 'src/content/posts/first.md\t2026-12-01\t22 days late\nsrc/content/posts/draft.mdx\t2026-12-21\t2 days late\n');
});

test('rejects a day that does not exist', () => {
  const { status, stderr } = run('--today=2026-02-30');
  assert.notEqual(status, 0);
  assert.match(stderr, /--today=YYYY-MM-DD/);
});

test('names the file and value of an invalid check date', () => {
  const file = join(posts, 'bad.md');
  writeFileSync(file, '---\ncheckAgain: soon\n---\n');
  const { status, stderr } = run('--today=2026-12-23');
  rmSync(file);
  assert.notEqual(status, 0);
  assert.match(stderr, /bad\.md.*soon/);
});
