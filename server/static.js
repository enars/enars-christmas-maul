import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2',
};

/** `/shared/*`, `/data/*` and `/client/*` map to their folders; every other path is looked up in client/. */
function resolvePath(url) {
  let path;
  try {
    path = decodeURIComponent(url.split(/[?#]/)[0]);
  } catch {
    return null;
  }
  if (!path.startsWith('/') || /[\\\0]/.test(path)) return null;
  const parts = path.split('/').filter(Boolean);
  if (parts.some((p) => p.startsWith('.'))) return null;
  if (!parts.length) return { folder: 'client', file: 'index.html' };
  const folder = ['shared', 'data', 'client'].includes(parts[0]) ? parts.shift() : 'client';
  return { folder, file: parts.join(sep) || 'index.html' };
}

async function locate(url, root) {
  const target = resolvePath(url);
  if (!target) return null;
  try {
    const base = await realpath(join(root, target.folder));
    const file = await realpath(join(base, target.file));
    const info = await stat(file);
    return file.startsWith(base + sep) && info.isFile() ? { file, info } : null;
  } catch {
    return null;
  }
}

const plain = (res, status, body, headers = {}) =>
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache', ...headers }).end(body);

export const createStaticHandler = (root = ROOT) => async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return plain(res, 405, 'method not allowed', { allow: 'GET, HEAD' });
  if (req.url.split('?')[0] === '/healthz') return plain(res, 200, 'ok');
  const found = await locate(req.url, root);
  if (!found) return plain(res, 404, 'not found');
  const { file, info } = found;
  const etag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
  const headers = {
    'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', etag,
  };
  if (req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();
  res.writeHead(200, { ...headers, 'content-length': info.size });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
};
