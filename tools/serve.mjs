/**
 * Serves a finished build the way GitHub Pages does: base path, gzip, ten-minute cache, 404 page,
 * byte ranges for video. Usage: node tools/serve.mjs [folder] [port]. Port 0 takes a free one.
 */
import { createReadStream } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const [folder = 'dist-drafts', port = '4321'] = process.argv.slice(2);
const root = resolve(folder);
const source = await readFile(new URL('../src/site.config.ts', import.meta.url), 'utf8');
const base = new URL(/SITE_URL = '([^']+)'/.exec(source)?.[1] ?? 'http://localhost/').pathname.replace(/\/$/, '');
const compress = promisify(gzip);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
};
const isText = (type) => /^text|json|xml/.test(type);

const send = async (request, response, status, file) => {
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': 'max-age=600', 'Accept-Ranges': 'bytes' };
  if (isText(type)) {
    const text = await readFile(file);
    const zipped = /\bgzip\b/.test(request.headers['accept-encoding'] ?? '');
    response.writeHead(status, { ...headers, Vary: 'Accept-Encoding', ...(zipped && { 'Content-Encoding': 'gzip' }) });
    response.end(zipped ? await compress(text) : text);
    return;
  }
  const { size } = await stat(file);
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end) {
    response.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
    return;
  }
  response.writeHead(range ? 206 : status, {
    ...headers,
    'Content-Length': end - start + 1,
    ...(range && { 'Content-Range': `bytes ${start}-${end}/${size}` }),
  });
  createReadStream(file, { start, end }).pipe(response);
};

/** The built files by address. The lookup below can answer only with a file from this list. */
const listFiles = async () => {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => ({ file, address: `${base}/${relative(root, file).split(sep).join('/')}` }));
};

const handle = async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  if (base && (pathname === '/' || pathname === base)) {
    response.writeHead(301, { Location: `${base}/` }).end();
    return;
  }
  const files = await listFiles();
  const page = files.find(({ address }) => address === `${pathname.replace(/\/$/, '')}/index.html`);
  if (page && !pathname.endsWith('/')) {
    response.writeHead(301, { Location: page.address.replace(/index\.html$/, '') }).end();
    return;
  }
  const found = page ?? files.find(({ address }) => address === pathname);
  if (found) return send(request, response, 200, found.file);
  return send(request, response, 404, join(root, '404.html'));
};

createServer((request, response) => {
  handle(request, response).catch(() => {
    if (!response.headersSent) response.writeHead(400);
    response.end();
  });
}).listen(Number(port), '127.0.0.1', function () {
  console.log(`http://127.0.0.1:${this.address().port}${base}/`);
});
