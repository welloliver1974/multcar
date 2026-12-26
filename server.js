const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3030;
const WWW_DIR = path.join(__dirname, 'multcar-app', 'www');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml'
};

const server = http.createServer(async (req, res) => {
  let reqPath = req.url.split('?')[0];

  if (reqPath === '/api/ai-proxy' && req.method === 'POST') {
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', async () => {
      try {
        const { endpoint, method, headers, body } = JSON.parse(raw || '{}');
        if (!endpoint || !/^https?:\/\//i.test(endpoint)) {
          res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Endpoint inválido.');
          return;
        }
        const httpMethod = (method || 'POST').toUpperCase() === 'GET' ? 'GET' : 'POST';
        const fetchOpts = {
          method: httpMethod,
          headers: headers || { 'Content-Type': 'application/json' }
        };
        if (httpMethod !== 'GET') fetchOpts.body = JSON.stringify(body || {});
        const upstream = await fetch(endpoint, fetchOpts);
        const text = await upstream.text();
        res.writeHead(upstream.status, {
          'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(text);
      } catch (err) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Erro no proxy IA: ${err.message}`);
      }
    });
    return;
  }

  if (reqPath === '/') reqPath = '/index.html';
  const filePath = path.join(WWW_DIR, reqPath);

  // Prevenir path traversal
  if (!filePath.startsWith(WWW_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Service-Worker-Allowed': '/'
    });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Multcar PWA] Servidor local ativo em http://localhost:${PORT}`);
});
