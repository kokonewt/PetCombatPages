// Claude's side: send one control press to the page.
//   node move.js <seq> <control> [values] [-- say text]
//   node move.js 4 b2_4
//   node move.js 5 sel:play 2 -- Bonk time
//   node move.js 6 sel:discard 0,3
const http = require('http');
const args = process.argv.slice(2);
const dash = args.indexOf('--');
const say = dash >= 0 ? args.slice(dash + 1).join(' ') : '';
const [seq, act, vals] = dash >= 0 ? args.slice(0, dash) : args;
const payload = JSON.stringify({ seq: Number(seq), act, values: vals ? vals.split(',').map(Number) : undefined, say });
const req = http.request({ host: 'localhost', port: 8765, path: '/move', method: 'POST', headers: { 'Content-Type': 'application/json' } },
  res => { console.log(`sent #${seq} ${act}${vals ? ' ' + vals : ''} (${res.statusCode})`); });
req.on('error', e => console.error('bridge not running:', e.message));
req.end(payload);
