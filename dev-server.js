// Tiny local web server for previewing the game: node dev-server.js
// (Opening index.html directly also works; this is just for the preview pane.)
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

http
  .createServer((req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent(req.url.split('?')[0]);
    } catch (err) {
      // A broken address like "/%" would otherwise crash the server.
      res.writeHead(400).end('Bad request');
      return;
    }
    // The level editor (editor.html) saves its levels here: the whole text of js/custom-levels.js.
    if (req.method === 'POST' && urlPath === '/save-custom') {
      const chunks = [];
      let size = 0;
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size < 5e6) chunks.push(chunk);
      });
      req.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (size >= 5e6 || !text.startsWith('// Custom levels')) {
          res.writeHead(400).end('Not a custom levels file');
          return;
        }
        fs.writeFile(path.join(ROOT, 'js', 'custom-levels.js'), text, (err) => {
          res.writeHead(err ? 500 : 200).end(err ? 'Could not write the file' : 'Saved');
        });
      });
      return;
    }
    const file = path.normalize(path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath));
    // Only serve files inside the project folder.
    if (!file.startsWith(ROOT + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404).end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  })
  .listen(PORT, '127.0.0.1', () => console.log(`The Circuit running at http://localhost:${PORT}`));
