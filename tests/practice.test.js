// node tests/practice.test.js
const assert = require('assert');
const P = require('../practice.js');
const buy = (s, y, q, p) => P.record(s, { side: 'buy', symbol: y, qty: q, price: p });
const sell = (s, y, q, p) => P.record(s, { side: 'sell', symbol: y, qty: q, price: p });

// The example on the home page
let s = buy(P.fresh(), 'demo', 50, 100);
assert.equal(P.summary(s).cash, 95000);
s = P.setFloor(s, 'DEMO', 10); assert.equal(s.floors.DEMO.floor, 90);
s = P.setPrice(s, 'DEMO', 104); assert.equal(s.floors.DEMO.floor, 93.6);
s = P.setPrice(s, 'DEMO', 110); assert.equal(s.floors.DEMO.floor, 99);
s = P.setPrice(s, 'DEMO', 107); assert.equal(s.floors.DEMO.floor, 99); assert.equal(s.floors.DEMO.broken, null);
s = P.setPrice(s, 'DEMO', 99); assert.equal(s.floors.DEMO.broken, null, 'exactly at the floor still holds');
assert.throws(() => P.setFloor(s, 'DEMO', 20), /only moves up/);
s = P.setPrice(s, 'DEMO', 98.5); assert.equal(s.floors.DEMO.broken.price, 98.5);
s = P.setPrice(s, 'DEMO', 120); assert.equal(s.floors.DEMO.floor, 99, 'a broken floor stays broken'); assert.ok(s.floors.DEMO.broken);
assert.equal(s.trades.length, 1, 'a broken floor never records a trade by itself');
s = sell(s, 'DEMO', 50, 98.5);
assert.equal(P.summary(s).cash, 99925); assert.equal(P.summary(s).results[1], -75); assert.deepEqual(s.floors, {});

// Refusals leave the account untouched
const f = P.fresh();
assert.throws(() => buy(f, 'DEMO', 1001, 100), /practice cash/);
assert.throws(() => sell(f, 'DEMO', 1, 1), /don't hold/);
assert.throws(() => sell(buy(f, 'DEMO', 1, 1), 'DEMO', 2, 1), /more than that/);
assert.throws(() => P.setFloor(f, 'DEMO', 10), /practice buy/);
for (const bad of ['', '<b>', '1A', 'TOOLONGNAME']) assert.throws(() => buy(f, bad, 1, 1));
for (const bad of ['', 'x', 0, -1, Infinity, null]) { assert.throws(() => buy(f, 'A', bad, 1)); assert.throws(() => buy(f, 'A', 1, bad)); }
for (const bad of [0, 51, '']) assert.throws(() => P.setFloor(buy(f, 'A', 1, 1), 'A', bad));
assert.deepEqual(f, P.fresh());

// The ladder example on the home page: average cost about $95.83
s = buy(buy(P.fresh(), 'DEMO', 500 / 100, 100), 'DEMO', 500 / 92, 92);
assert.equal(P.summary(s).positions[0].avg.toFixed(2), '95.83');
s = P.addLadder(P.fresh(), 'DEMO', [{ price: 100, dollars: 500 }, { price: 92, dollars: 500 }, { price: '', dollars: '' }]);
assert.equal(P.rungStatus(s, s.ladders[0], 0), 'waiting');
s = P.setPrice(s, 'DEMO', 100);
assert.equal(P.rungStatus(s, s.ladders[0], 0), 'reached'); assert.equal(P.rungStatus(s, s.ladders[0], 1), 'waiting');
s = P.record(s, { side: 'buy', symbol: 'DEMO', qty: 5, price: 100 }, { ladder: 1, index: 0 });
assert.equal(P.rungStatus(s, s.ladders[0], 0), 'done');
assert.throws(() => P.addLadder(P.fresh(), 'DEMO', [{ price: 90, dollars: 1 }, { price: 95, dollars: 1 }]), /lower price/);
assert.throws(() => P.addLadder(P.fresh(), 'DEMO', [{ price: 90, dollars: 100001 }]), /needs/);

// Saved copies round-trip, and bad ones are refused
s = P.setFloor(s, 'DEMO', 8);
assert.deepEqual(P.load(JSON.parse(JSON.stringify(s))), s);
for (const bad of [null, {}, { v: 1 }, { v: 1, trades: [{ side: 'sell', symbol: 'A', qty: 1, price: 1 }] }, { v: 1, trades: [{ side: 'buy', symbol: '<img>', qty: 1, price: 1 }] }]) assert.throws(() => P.load(bad));

// Market hours, New York time
const m = (t) => P.market(new Date(t));
assert.equal(m('2026-12-24T17:59:00Z'), 'open'); assert.equal(m('2026-12-24T18:00:00Z'), 'closed'); // early close
assert.equal(m('2026-12-25T16:00:00Z'), 'closed'); assert.equal(m('2026-12-28T14:29:00Z'), 'closed'); assert.equal(m('2026-12-28T14:30:00Z'), 'open');
assert.equal(m('2027-07-06T13:30:00Z'), 'open'); assert.equal(m('2027-07-04T16:00:00Z'), 'closed'); assert.equal(m('2028-01-04T16:00:00Z'), 'unknown');
assert.match(P.snapshot(s), /DEMO: 8% trail, high \$100\.00, floor \$92\.00, holding/);

// Several prices at once: all or none
s = P.setPrices(buy(buy(P.fresh(), 'A', 1, 10), 'B', 1, 10), [{ symbol: 'A', price: 11 }, { symbol: 'b', price: '9' }]);
assert.equal(s.prices.A.price, 11); assert.equal(s.prices.B.price, 9);
assert.throws(() => P.setPrices(s, [{ symbol: 'A', price: 12 }, { symbol: 'B', price: '' }]), /price for B/); assert.equal(s.prices.A.price, 11);
assert.throws(() => P.setPrices(s, []), /at least one/);
assert.equal(s.days.length, 1, 'one point a day'); assert.equal(s.days[0].value, 100000);

// Whether each sale followed the floor is kept with the trade
const floored = () => P.setFloor(buy(P.fresh(), 'DEMO', 10, 100), 'DEMO', 10);
s = sell(floored(), 'DEMO', 4, 95); assert.equal(s.trades[1].rule, 'early');
s = sell(s, 'DEMO', 6, 89); assert.equal(s.trades[2].rule, 'floor', 'selling below the floor follows it');
assert.deepEqual(P.summary(s).exits, { floor: 1, early: 1, none: 0 }); assert.equal(P.summary(s).closed, -86);
assert.match(P.snapshot(s), /sold after the \$90\.00 floor broke/); assert.match(P.snapshot(s), /sold before the \$90\.00 floor broke/);
assert.equal(sell(buy(P.fresh(), 'A', 1, 1), 'A', 1, 1).trades[1].rule, 'none');
s = P.setFloor(P.setPrice(floored(), 'DEMO', 80), 'DEMO', 10); assert.equal(s.bent[0].what, 'reset'); assert.equal(s.floors.DEMO.floor, 72);
s = P.removeFloor(s, 'DEMO'); assert.equal(s.bent.length, 2);
s = P.record(s, { side: 'buy', symbol: 'DEMO', qty: 1, price: 80, note: '  why\n not  ' }); assert.equal(s.trades[1].note, 'why not');
assert.deepEqual(P.load(JSON.parse(JSON.stringify(s))), s);
s = sell(floored(), 'DEMO', 10, 89); assert.deepEqual(P.load(JSON.parse(JSON.stringify(s))), s);
// A copy saved before these fields existed still loads
const older = JSON.parse(JSON.stringify(s)); delete older.bent; delete older.days; delete older.trades[1].rule; delete older.trades[1].floor;
assert.equal(P.summary(P.load(older)).cash, 99890); assert.equal(P.summary(P.load(older)).exits.none, 1);

// A price is old once the market has opened on a newer day
const old = (at, now) => P.stale(at, new Date(now));
assert.equal(old('2026-12-28T15:00:00Z', '2026-12-28T23:00:00Z'), false); assert.equal(old('2026-12-28T15:00:00Z', '2026-12-29T14:00:00Z'), false);
assert.equal(old('2026-12-28T15:00:00Z', '2026-12-29T14:30:00Z'), true); assert.equal(old('2026-12-24T15:00:00Z', '2026-12-27T20:00:00Z'), false, 'holiday and weekend');
assert.equal(old('2026-12-28T13:00:00Z', '2026-12-28T15:00:00Z'), true, 'typed before the open');

// What the rules say
const now = new Date('2026-12-29T16:00:00Z'), ex = P.example(now);
assert.deepEqual(P.today(ex, now).map((x) => x.kind + ':' + (x.symbol || x.symbols)), ['broken:DEMO-B', 'step:DEMO-C', 'stale:DEMO-C', 'nofloor:DEMO-C']);
assert.deepEqual(P.today(P.fresh(), now), []);
assert.equal(ex.days[ex.days.length - 1].value, P.summary(ex).value);

// The dashboard copies the same house rules and prompts the Harness page shows
const vm = require('vm'), fs = require('fs'), box = { window: {} };
vm.runInNewContext(fs.readFileSync(__dirname + '/../prompts.js', 'utf8'), box);
const page = fs.readFileSync(__dirname + '/../harness.html', 'utf8').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
[box.window.FPPrompts.rules].concat(box.window.FPPrompts.questions.map((q) => q.text)).forEach((x) => assert.ok(page.includes('>' + x + '<'), 'differs from harness.html: ' + x.slice(0, 60)));
console.log('practice.js: all checks passed');
