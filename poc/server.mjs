import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const __dirname = path.dirname(new URL(import.meta.url).pathname);
const inkRoot = path.join(__dirname, 'node_modules/@shapeshift-labs/ink-studio');
const threeRoot = path.resolve(__dirname, '../web/node_modules/three');
const port = Number(process.env.PORT || 5199);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath;
  if (urlPath.startsWith('/ink-studio/')) {
    filePath = path.resolve(inkRoot, urlPath.slice('/ink-studio/'.length));
    if (!filePath.startsWith(inkRoot)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
  } else if (urlPath.startsWith('/vendor/three/')) {
    filePath = path.resolve(threeRoot, urlPath.slice('/vendor/three/'.length));
    if (!filePath.startsWith(threeRoot)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
  } else {
    let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    if (rel.endsWith('/')) rel += 'index.html';
    filePath = path.resolve(__dirname, rel);
    if (!filePath.startsWith(__dirname)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found: ' + urlPath);
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Ink Studio Art-Style Gallery running at http://127.0.0.1:${port}`);
});
