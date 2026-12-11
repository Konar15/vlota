// Serwer odznak VLOTA (Node 18+, bez zależności): launcher wysyła ping z UUID, mod pyta, kto ma VLOTA. Dane w pamięci, bez logowania IP.
// Uruchom: node server/vlota-api.js   (port z PORT, domyślnie 8787)
const http = require('http');
const PORT = +process.env.PORT || 8787, TTL = 3 * 60 * 1000, ID = /^[0-9a-f]{32}$/;
const seen = new Map(), hits = new Map();
setInterval(() => { const n = Date.now(); for (const [k, t] of seen) if (n - t > TTL) seen.delete(k); hits.clear(); }, 60 * 1000).unref();
const body = req => new Promise((ok, no) => { let b = ''; req.on('data', d => { b += d; if (b.length > 512) { req.destroy(); no(new Error('big')); } }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { no(e); } }); req.on('error', no); });
http.createServer(async (req, res) => {
  const ip = req.socket.remoteAddress, c = (hits.get(ip) || 0) + 1; hits.set(ip, c);
  res.setHeader('Content-Type', 'application/json');
  if (c > 120) { res.writeHead(429); return res.end('{}'); }
  const u = new URL(req.url, 'http://x');
  try {
    if (req.method === 'POST' && u.pathname === '/v1/ping') {
      const id = String((await body(req)).uuid || '').toLowerCase();
      if (!ID.test(id)) { res.writeHead(400); return res.end('{}'); }
      seen.set(id, Date.now()); res.writeHead(204); return res.end();
    }
    if (req.method === 'GET' && u.pathname === '/v1/users') {
      const ids = (u.searchParams.get('ids') || '').toLowerCase().split(',').filter(x => ID.test(x)).slice(0, 64), n = Date.now();
      res.writeHead(200); return res.end(JSON.stringify({ users: ids.filter(i => n - (seen.get(i) || 0) < TTL) }));
    }
    res.writeHead(404); res.end('{}');
  } catch { res.writeHead(400); res.end('{}'); }
}).listen(PORT, () => console.log('VLOTA badge API: port ' + PORT));
