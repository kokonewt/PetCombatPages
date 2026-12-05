// Bot-vs-bot simulator for combat.html. It runs the page's own NPC bot (npcRun) for both seats.
//   node bot.js <games> [rule=value ...]     e.g.  node bot.js 600 lobLanding=start hp=30
// Movesets use the page's smart random (playable decks); add trueRandom=true for fully random movesets.
// Writes a summary to the console and simout-<landing>-<shape>-<hp>.json next to this file.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'combat.html'), 'utf8').split('\r').join('');
let src = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
src = src.replace("showSetup();\nif (location.hash === '#demo') document.getElementById('go').click();", '');
const el = () => ({ textContent:'', innerHTML:'', checked:false, value:'', classList:{ add(){}, remove(){} }, onclick:null });
const els = {};
global.document = { getElementById: id => els[id] || (els[id] = el()), querySelectorAll: () => [], addEventListener(){} };
global.location = { protocol:'file:', hash:'', reload(){} };
global.alert = () => {}; global.confirm = () => true;
const G = new Function(src + `
return { get S(){return S}, set S(v){S=v}, newPlayer, startTurn, npcRun, smartMoveset, botDraftMoveset, botPersonaMoveset, PERSONAS, NPC, MOVES, CARDS, OPENERS, TRAITS, RULES, shuffle, buildDeck, rnd, rc, ix, inb, KING };`)();
const errors = []; process.on('unhandledRejection', e => errors.push(String(e && e.stack || e)));
const args = process.argv.slice(2); const N = +args[0] || 200;
G.RULES.fx = false;
args.slice(1).forEach(a => { const [k, v] = a.split('='); G.RULES[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) || v === '' ? v : +v; });

const stats = { games:0, len:[], moveIn:{}, moveWin:{}, trait:{}, traitWin:{}, timeouts:0, bricked:0, brickBy:{ ownTowers:0, hazards:0, edge:0 }, burst:[], lobDmg:0, instDmg:0, firstWin:0, stanceTurns:{}, pops:0, cards:{}, drawn:{}, per:{}, perWin:{} };
(async () => {
  const ids = Object.keys(G.MOVES); const traits = Object.keys(G.TRAITS);
  for (let g = 0; g < N; g++) {
    G.NPC.levels = [+(G.RULES.lv0 || 1), +(G.RULES.lv1 || 1)];
    const pf = !G.RULES.trueRandom && G.RULES.personaFirst !== false, pers = [0, 1].map(() => Object.keys(G.PERSONAS)[G.rnd(6)]); // Q47: like the page, bots pick a personality, then a deck
    const pl = [0, 1].map(s => G.newPlayer('P' + s, traits[G.rnd(3)], pf ? G.botPersonaMoveset(pers[s], G.NPC.levels[s]) : (G.RULES.trueRandom ? G.shuffle([...ids]).slice(0, 5) : G.NPC.levels[s] >= 2 && G.RULES.draft !== false ? G.botDraftMoveset(5, G.NPC.levels[s] >= 3 ? 400 : 6) : G.smartMoveset(5)), s, null));
    if (pf) pl.forEach((q, s) => { q.persona = pers[s]; });
    G.S = { players:pl, cur:G.rnd(2), turn:1, deck:G.buildDeck(), discard:[], lobbed:[], arena:null, log:[], winner:null };
    const first = G.S.cur;
    G.startTurn();
    while (G.S.winner == null && G.S.turn < 80 && !errors.length) {
      const cur = G.S.players[G.S.cur]; (cur.pt && cur.pt.drawn || []).forEach(id => { const nmC = G.CARDS[id].name; stats.drawn[nmC] = (stats.drawn[nmC] || 0) + 1; }); if (cur.stance) stats.stanceTurns[cur.stance] = (stats.stanceTurns[cur.stance] || 0) + 1;
      await G.npcRun(true);
    }
    if (errors.length) { console.log('ERROR', errors[0]); console.log(G.S.log.slice(-12).join('\n')); return; }
    const drop = { P0:0, P1:0 }; let maxDrop = 0;
    G.S.log.forEach((l, i) => {
      const t = l.match(/^── Turn \d+: (P\d)/); if (t) { maxDrop = Math.max(maxDrop, drop.P0, drop.P1); drop[t[1]] = 0; }
      const m = l.match(/^💥 (P\d) takes (\d+) damage/); if (m) { drop[m[1]] += +m[2];
        if (/lands!/.test(G.S.log.slice(Math.max(0, i - 4), i).join(' '))) stats.lobDmg += +m[2]; else stats.instDmg += +m[2]; }
      if (l.startsWith('🎆')) stats.pops++;
      const cp = l.match(/^\S+ P\d plays (.+)\.$/); if (cp) stats.cards[cp[1]] = (stats.cards[cp[1]] || 0) + 1;
    });
    stats.burst.push(Math.max(maxDrop, drop.P0, drop.P1));
    stats.games++; stats.len.push(Math.ceil(G.S.turn / 2));
    if (G.S.winner == null) { stats.timeouts++; continue; }
    if (G.S.log.some(l => l.includes('BRICKED'))) { stats.bricked++; const lo = pl[1 - G.S.winner]; const [r, c] = G.rc(lo.pos);
      G.KING.forEach(([dr, dc]) => { if (!G.inb(r + dr, c + dc)) stats.brickBy.edge++; else if (lo.towers[G.ix(r + dr, c + dc)]) stats.brickBy.ownTowers++; else stats.brickBy.hazards++; }); }
    if (G.S.winner === first) stats.firstWin++;
    stats.seatWin = stats.seatWin || [0, 0]; stats.seatWin[G.S.winner]++;
    pl.forEach((p, s) => { const w = G.S.winner === s ? 1 : 0;
      p.moves.forEach(id => { stats.moveIn[id] = (stats.moveIn[id] || 0) + 1; stats.moveWin[id] = (stats.moveWin[id] || 0) + w; });
      if (p.persona) { stats.per[p.persona] = (stats.per[p.persona] || 0) + 1; stats.perWin[p.persona] = (stats.perWin[p.persona] || 0) + w; }
      stats.trait[p.trait] = (stats.trait[p.trait] || 0) + 1; stats.traitWin[p.trait] = (stats.traitWin[p.trait] || 0) + w; });
  }
  const med = a => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const decided = stats.games - stats.timeouts;
  const out = { seatWin:(stats.seatWin || [0, 0]).map(w => pct(w, decided) + '%'), rules:['hp','lobLanding','lobShape','lobOncePerTurn'].map(k => `${k}=${G.RULES[k]}`).join(' '), games:stats.games, timeouts:stats.timeouts,
    medianRounds:med(stats.len), firstPlayerWin:pct(stats.firstWin, decided) + '%', bricked:pct(stats.bricked, decided) + '%', brickBy:stats.brickBy,
    medianBurst:med(stats.burst), p90Burst:[...stats.burst].sort((a, b) => a - b)[Math.floor(stats.burst.length * 0.9)], lobShare:pct(stats.lobDmg, stats.lobDmg + stats.instDmg) + '%', popsPerGame:+(stats.pops / stats.games).toFixed(2),
    traits:Object.fromEntries(Object.keys(stats.trait).map(t => [t, pct(stats.traitWin[t], stats.trait[t]) + '%'])),
    moves:Object.keys(stats.moveIn).map(id => [id, pct(stats.moveWin[id], stats.moveIn[id])]).sort((a, b) => b[1] - a[1]), stanceTurns:stats.stanceTurns };
  fs.writeFileSync(path.join(__dirname, `simout-${G.RULES.lobLanding}-${G.RULES.lobShape || 'pershape'}-${G.RULES.hp}.json`), JSON.stringify(out, null, 1));
  const { moves, stanceTurns, ...head } = out;
  console.log(JSON.stringify(head));
  console.log('  best:', moves.slice(0, 6).map(m => m.join(' ')).join(', '));
  console.log('  worst:', moves.slice(-6).map(m => m.join(' ')).join(', '));
  console.log('  cards per 100 games:', Object.entries(stats.cards).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(100 * v / stats.games)}`).join(', '));
  if (G.RULES.cardRates) console.log('  played when drawn:', Object.keys(stats.drawn).map(k => [k, Math.round(100 * (stats.cards[k] || 0) / stats.drawn[k])]).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}%`).join(', '));
  console.log('  personalities (games, win%):', Object.keys(stats.per).sort((a, b) => stats.per[b] - stats.per[a]).map(k => `${k} ${stats.per[k]} ${pct(stats.perWin[k], stats.per[k])}%`).join(', '));
  console.log('  stance turns:', Object.entries(stanceTurns).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', '));
})();
