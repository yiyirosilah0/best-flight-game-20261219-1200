// Local play-test server for Arus Langit.
// Usage: node serve.ts [port]   then open the printed address.
// Screenshot poses live at /?shot=1 through /?shot=4.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const gameDir = join(new URL('.', import.meta.url).pathname, 'game');
const chosenPort = Number(process.argv[2] ?? 8141);

const mimeByExtension = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.svg', 'image/svg+xml'],
]);

async function answer(request, response) {
  const address = new URL(request.url ?? '/', 'http://127.0.0.1');
  const wanted = address.pathname === '/' ? '/index.html' : decodeURIComponent(address.pathname);
  const fileOnDisk = normalize(join(gameDir, wanted));
  if (!fileOnDisk.startsWith(gameDir)) {
    response.writeHead(403, { 'content-type': 'text/plain' });
    response.end('outside the game folder');
    return;
  }
  try {
    const bytes = await readFile(fileOnDisk);
    response.writeHead(200, {
      'content-type': mimeByExtension.get(extname(fileOnDisk)) ?? 'application/octet-stream',
    });
    response.end(bytes);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('no such file in game/');
  }
}

createServer(answer).listen(chosenPort, '127.0.0.1', () => {
  console.log(`Arus Langit serving game/ at http://127.0.0.1:${chosenPort}/`);
});
