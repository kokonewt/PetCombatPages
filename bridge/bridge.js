// Local bridge so Claude (in Claude Code) can play a seat in combat.html.
//   node bridge/bridge.js      (from the Playtest folder)
//   then open http://localhost:8765 and tick "🤖 Player 2 is Claude".
// The page POSTs Claude's view to /state; Claude answers with move.js;
// the page polls /move and presses the chosen control.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8765;
const PAGE = path.join(__dirname, '..', 'combat.html');
const STATE = path.join(__dirname, 'state.txt');
const SEQ = path.join(__dirname, 'state.seq');
let move = null;

const body = req => new Promise(res => { let b = ''; req.on('data', d => (b += d)); req.on('end', () => res(b)); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/combat.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(fs.readFileSync(PAGE));
    }
    if (req.method === 'POST' && url.pathname === '/state') {
      const s = JSON.parse(await body(req));
      fs.writeFileSync(STATE, `#${s.seq}\n${s.text}\n`);
      fs.writeFileSync(SEQ, String(s.seq));
      move = null;
      console.log(`[bridge] state #${s.seq}`);
      res.writeHead(200); return res.end('ok');
    }
    if (req.method === 'GET' && url.pathname === '/move') {
      if (move && String(move.seq) === url.searchParams.get('seq')) {
        res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(move));
      }
      res.writeHead(204); return res.end();
    }
    if (req.method === 'POST' && url.pathname === '/move') {
      move = JSON.parse(await body(req));
      console.log(`[bridge] move #${move.seq}: ${move.act}${move.values ? ' ' + move.values : ''}`);
      res.writeHead(200); return res.end('ok');
    }
    res.writeHead(404); res.end();
  } catch (e) {
    res.writeHead(500); res.end(String(e));
  }
}).listen(PORT, () => console.log(`[bridge] open http://localhost:${PORT}`));
