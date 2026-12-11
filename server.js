import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const portArg = process.argv.indexOf('--port');
const port = Number(portArg >= 0 ? process.argv[portArg + 1] : process.env.PORT || 5173);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const hostArg = process.argv.indexOf('--host');
const host = hostArg >= 0 ? process.argv[hostArg + 1] || '0.0.0.0' : '127.0.0.1';
createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(resolve(root) + sep)) throw new Error('Invalid path');
    const data = await readFile(file);
    response.writeHead(200, { 'Content-Type': (types[extname(file)] || 'text/plain') + (['.html','.js','.css'].includes(extname(file)) ? '; charset=utf-8' : '') });
    response.end(data);
  } catch {
    response.writeHead(404);
    response.end('Page not found');
  }
}).listen(port, host, () => console.log('Snowball Showdown is ready at http://' + host + ':' + port));
