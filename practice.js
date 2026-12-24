// The practice account: rules and arithmetic only. No network, no brokerage, no page code.
// State is worked out by replaying the trades you recorded, so a saved copy cannot disagree with itself.
(function (root) {
    var START = 100000;
    var SYMBOL = /^[A-Z][A-Z0-9.\-]{0,9}$/;

    function round(n, d) { var f = Math.pow(10, d); return Math.round((n + Number.EPSILON) * f) / f; }
    function money(n) {
        var s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return (n < -0.004 ? '-$' : '$') + s;
    }
    function signed(n) { return (n >= 0.005 ? '+' : '') + money(n); }
    function pct(n) { return (n >= 0.005 ? '+' : '') + (Math.abs(n) < 0.005 ? 0 : n).toFixed(2) + '%'; }
    function clone(o) { return JSON.parse(JSON.stringify(o)); }

    function sym(v) {
        var s = String(v == null ? '' : v).trim().toUpperCase();
        if (!s) throw new Error('Enter a symbol.');
        if (!SYMBOL.test(s)) throw new Error('A symbol starts with a letter and has up to 10 letters, numbers, dots or dashes.');
        return s;
    }
    function num(v, name, min, max, decimals) {
        var raw = typeof v === 'string' ? v.trim() : v;
        var n = raw === '' || raw == null ? NaN : Number(raw);
        if (!isFinite(n)) throw new Error('Enter ' + name + '.');
        n = round(n, decimals);
        if (n < min || n > max) throw new Error('Enter ' + name + ' from ' + min + ' to ' + max.toLocaleString('en-US') + '.');
        return n;
    }
    function price(v, name) { return num(v, name || 'a price', 0.0001, 1000000, 4); }
    function when(v) {
        var t = v == null ? Date.now() : Date.parse(v);
        if (!isFinite(t)) throw new Error('A date in this file is not readable.');
        return new Date(t).toISOString();
    }

    function fresh() { return { v: 1, trades: [], prices: {}, floors: {}, ladders: [], bent: [], days: [] }; }
    function text(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 200); }

    function applyTrade(book, t) {
        var p = book.positions[t.symbol];
        var total = round(t.qty * t.price, 2);
        if (t.side === 'buy') {
            if (total > book.cash + 0.004) {
                throw new Error('That costs ' + money(total) + '. You have ' + money(book.cash) + ' in practice cash.');
            }
            book.cash = round(book.cash - total, 2);
            if (!p) p = book.positions[t.symbol] = { qty: 0, cost: 0 };
            p.qty = round(p.qty + t.qty, 6);
            p.cost += t.qty * t.price;
            return null;
        }
        if (!p) throw new Error('You don\'t hold any ' + t.symbol + ' in this practice account.');
        if (t.qty > p.qty + 1e-9) throw new Error('You hold ' + p.qty + ' ' + t.symbol + '. You can\'t sell more than that.');
        var avg = p.cost / p.qty;
        book.cash = round(book.cash + total, 2);
        p.qty = round(p.qty - t.qty, 6);
        p.cost -= avg * t.qty;
        if (p.qty < 1e-6) delete book.positions[t.symbol];
        return round((t.price - avg) * t.qty, 2);
    }

    // Cash, positions and the result of each sale, from the trade list.
    function book(state) {
        var b = { cash: START, positions: {}, results: [] };
        state.trades.forEach(function (t) { b.results.push(applyTrade(b, t)); });
        return b;
    }

    function touchPrice(s, symbol, p, at) {
        s.prices[symbol] = { price: p, at: at };
        var f = s.floors[symbol];
        if (!f || f.broken) return;
        if (p > f.high) {
            f.high = p;
            f.floor = Math.max(f.floor, round(p * (1 - f.pct / 100), 4)); // only moves up
            f.history.push({ at: at, high: f.high, floor: f.floor });
        } else if (p < f.floor) {
            f.broken = { at: at, price: p };
        }
    }

    // Keeps the account's value once per day, for the chart.
    function mark(s, at) {
        var last = s.days[s.days.length - 1], point = { at: at, value: round(summary(s).value, 2) };
        if (last && new Date(last.at).toDateString() === new Date(at).toDateString()) s.days.pop();
        s.days.push(point);
        return s;
    }

    // list: [{ symbol, price }]. All of them are saved, or none.
    function setPrices(state, list) {
        var s = clone(state), at = when();
        if (!list.length) throw new Error('Enter at least one price.');
        list.forEach(function (x) {
            var y = sym(x.symbol);
            touchPrice(s, y, price(x.price, 'a price for ' + y), at);
        });
        return mark(s, at);
    }
    function setPrice(state, symbol, p) { return setPrices(state, [{ symbol: symbol, price: p }]); }

    function readTrade(t) {
        if (t.side !== 'buy' && t.side !== 'sell') throw new Error('Choose buy or sell.');
        var out = { side: t.side, symbol: sym(t.symbol), qty: num(t.qty, 'a number of shares', 0.000001, 10000000, 6), price: price(t.price), at: when(t.at) };
        if (text(t.note)) out.note = text(t.note);
        return out;
    }

    // rung (optional): { ladder: id, index: n } marks that ladder step as done.
    function record(state, trade, rung) {
        var s = clone(state);
        var t = readTrade(trade);
        applyTrade(book(s), t);
        var f = s.floors[t.symbol];
        // Did this sale follow the floor? Kept with the trade, because the floor goes when the position does.
        if (t.side === 'sell') { t.rule = !f ? 'none' : f.broken || t.price < f.floor ? 'floor' : 'early'; if (f) t.floor = f.floor; }
        s.trades.push(t);
        touchPrice(s, t.symbol, t.price, t.at);
        if (!book(s).positions[t.symbol]) delete s.floors[t.symbol];
        if (rung) s.ladders.forEach(function (l) {
            if (l.id === rung.ladder && l.symbol === t.symbol && t.side === 'buy' && l.rungs[rung.index]) l.rungs[rung.index].done = true;
        });
        return mark(s, t.at);
    }

    function setFloor(state, symbol, trail) {
        var s = clone(state), y = sym(symbol), at = when();
        var p = num(trail, 'a trail %', 1, 50, 2);
        if (!book(s).positions[y]) throw new Error('Record a practice buy of ' + y + ' first. A floor protects something you hold.');
        var last = s.prices[y].price, old = s.floors[y];
        var high = old && !old.broken ? Math.max(old.high, last) : last;
        var floor = round(high * (1 - p / 100), 4);
        if (old && !old.broken && floor < old.floor) {
            throw new Error('That would lower the ' + y + ' floor from ' + money(old.floor) + ' to ' + money(floor) + '. A floor only moves up.');
        }
        if (old && old.broken) s.bent.push({ at: at, symbol: y, what: 'reset' });
        var history = old && !old.broken ? old.history : [];
        history.push({ at: at, high: high, floor: floor });
        s.floors[y] = { pct: p, high: high, floor: floor, broken: null, history: history };
        if (last < floor) s.floors[y].broken = { at: at, price: last };
        return s;
    }
    function removeFloor(state, symbol) {
        var s = clone(state);
        if (s.floors[symbol]) s.bent.push({ at: when(), symbol: symbol, what: 'removed' });
        delete s.floors[symbol];
        return s;
    }

    function readRungs(rungs) {
        var out = [];
        rungs.forEach(function (r, i) {
            var a = String(r.price == null ? '' : r.price).trim(), b = String(r.dollars == null ? '' : r.dollars).trim();
            if (!a && !b) return;
            var label = 'for step ' + (i + 1);
            out.push({ price: price(a, 'a price ' + label), dollars: num(b, 'a dollar amount ' + label, 1, START * 10, 2), done: r.done === true });
        });
        if (!out.length) throw new Error('Enter at least one step: a price and a dollar amount.');
        for (var i = 1; i < out.length; i++) if (out[i].price >= out[i - 1].price) throw new Error('Each step needs a lower price than the one before it.');
        return out;
    }
    function addLadder(state, symbol, rungs) {
        var s = clone(state), y = sym(symbol), r = readRungs(rungs);
        var need = r.reduce(function (t, x) { return t + x.dollars; }, 0), cash = book(s).cash;
        if (need > cash) throw new Error('This ladder needs ' + money(need) + '. You have ' + money(cash) + ' in practice cash.');
        var id = s.ladders.reduce(function (m, l) { return Math.max(m, l.id); }, 0) + 1;
        s.ladders.push({ id: id, symbol: y, rungs: r });
        return s;
    }
    function removeLadder(state, id) {
        var s = clone(state);
        s.ladders = s.ladders.filter(function (l) { return l.id !== id; });
        return s;
    }
    function rungStatus(state, ladder, i) {
        var r = ladder.rungs[i], p = state.prices[ladder.symbol];
        return r.done ? 'done' : p && p.price <= r.price ? 'reached' : 'waiting';
    }

    function summary(state) {
        var b = book(state), held = 0, open = 0;
        var positions = Object.keys(b.positions).sort().map(function (y) {
            var p = b.positions[y], last = state.prices[y];
            var gain = p.qty * last.price - p.cost;
            held += p.qty * last.price; open += gain;
            return { symbol: y, qty: p.qty, avg: p.cost / p.qty, last: last.price, at: last.at, gain: gain, gainPct: gain / p.cost * 100 };
        });
        var value = b.cash + held;
        var exits = { floor: 0, early: 0, none: 0 }, closed = 0;
        state.trades.forEach(function (t, i) { if (t.side === 'sell') { closed += b.results[i]; exits[t.rule || 'none']++; } });
        return { closed: closed, exits: exits, value: value, cash: b.cash, open: open, vsStart: (value - START) / START * 100, positions: positions, results: b.results };
    }

    // Symbols whose price matters: anything held, and any ladder with a step still to go.
    function tracked(state) {
        var all = Object.keys(book(state).positions);
        state.ladders.forEach(function (l) { if (all.indexOf(l.symbol) < 0 && l.rungs.some(function (r) { return !r.done; })) all.push(l.symbol); });
        return all.sort();
    }

    // What the rules you set say right now. It reports them; it never acts on them.
    function today(state, now) {
        var out = [], held = book(state).positions;
        Object.keys(state.floors).sort().forEach(function (y) { if (state.floors[y].broken) out.push({ kind: 'broken', symbol: y, floor: state.floors[y].floor, price: state.floors[y].broken.price }); });
        state.ladders.forEach(function (l) {
            l.rungs.forEach(function (r, i) { if (rungStatus(state, l, i) === 'reached') out.push({ kind: 'step', symbol: l.symbol, ladder: l.id, index: i, price: r.price, dollars: r.dollars }); });
        });
        var old = tracked(state).filter(function (y) { return !state.prices[y] || stale(state.prices[y].at, now); });
        if (old.length) out.push({ kind: 'stale', symbols: old });
        Object.keys(held).sort().forEach(function (y) { if (!state.floors[y]) out.push({ kind: 'nofloor', symbol: y }); });
        return out;
    }

    // Reads a saved copy. Every field is checked and rebuilt; anything unexpected is refused.
    function load(data) {
        if (!data || data.v !== 1 || !Array.isArray(data.trades)) throw new Error('That isn\'t a FloorPricer practice file.');
        var s = fresh();
        s.trades = data.trades.map(function (raw) {
            var t = readTrade(raw);
            if (t.side === 'sell' && ['floor', 'early', 'none'].indexOf(raw.rule) >= 0) {
                t.rule = raw.rule;
                if (raw.floor != null) t.floor = price(raw.floor);
            }
            return t;
        });
        var held = book(s).positions;
        Object.keys(data.prices || {}).forEach(function (k) { s.prices[sym(k)] = { price: price(data.prices[k].price), at: when(data.prices[k].at) }; });
        s.trades.forEach(function (t) { if (!s.prices[t.symbol]) s.prices[t.symbol] = { price: t.price, at: t.at }; });
        Object.keys(data.floors || {}).forEach(function (k) {
            var f = data.floors[k], y = sym(k);
            if (!held[y]) return;
            s.floors[y] = {
                pct: num(f.pct, 'a trail %', 1, 50, 2), high: price(f.high), floor: price(f.floor),
                broken: f.broken ? { at: when(f.broken.at), price: price(f.broken.price) } : null,
                history: (Array.isArray(f.history) ? f.history : []).map(function (h) { return { at: when(h.at), high: price(h.high), floor: price(h.floor) }; })
            };
        });
        (Array.isArray(data.ladders) ? data.ladders : []).forEach(function (l, i) { s.ladders.push({ id: i + 1, symbol: sym(l.symbol), rungs: readRungs(l.rungs) }); });
        // Added later, so an older copy may not have these.
        (Array.isArray(data.bent) ? data.bent : []).forEach(function (x) { s.bent.push({ at: when(x.at), symbol: sym(x.symbol), what: x.what === 'reset' ? 'reset' : 'removed' }); });
        (Array.isArray(data.days) ? data.days : []).forEach(function (x) { s.days.push({ at: when(x.at), value: num(x.value, 'an account value', 0, 1e13, 2) }); });
        return s;
    }

    function ruleText(t) {
        return t.rule === 'floor' ? 'sold after the ' + money(t.floor) + ' floor broke' : t.rule === 'early' ? 'sold before the ' + money(t.floor) + ' floor broke' : 'no floor recorded';
    }

    // Plain text to paste into Claude.
    function snapshot(state) {
        var m = summary(state), out = [];
        function day(iso) { return new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }); }
        out.push('FLOORPRICER PRACTICE ACCOUNT, copied ' + day(when()));
        out.push('Practice money only. I typed in every price myself, so check the dates.');
        out.push('', 'ACCOUNT', 'Value ' + money(m.value) + ' | Cash ' + money(m.cash) + ' | Open gain/loss ' + signed(m.open) + ' | Since the $100,000 start ' + pct(m.vsStart));
        out.push('', 'POSITIONS');
        m.positions.forEach(function (p) {
            out.push(p.symbol + ': ' + p.qty + ' shares, average cost ' + money(p.avg) + ', last price ' + money(p.last) + ' (entered ' + day(p.at) + '), ' + signed(p.gain) + ' (' + pct(p.gainPct) + ')');
        });
        if (!m.positions.length) out.push('None');
        out.push('', 'FLOORS (trailing stops)');
        Object.keys(state.floors).sort().forEach(function (y) {
            var f = state.floors[y];
            out.push(y + ': ' + f.pct + '% trail, high ' + money(f.high) + ', floor ' + money(f.floor) + ', ' + (f.broken ? 'BROKEN at ' + money(f.broken.price) + ' on ' + day(f.broken.at) : 'holding'));
            f.history.forEach(function (h) { out.push('  ' + day(h.at) + ': high ' + money(h.high) + ', floor ' + money(h.floor)); });
        });
        if (!Object.keys(state.floors).length) out.push('None');
        out.push('', 'LADDERS');
        state.ladders.forEach(function (l) {
            out.push(l.symbol + ': ' + l.rungs.map(function (r, i) { return money(r.dollars) + ' at ' + money(r.price) + ' (' + rungStatus(state, l, i) + ')'; }).join('; '));
        });
        if (!state.ladders.length) out.push('None');
        out.push('', 'PRACTICE TRADES, oldest first');
        state.trades.forEach(function (t, i) {
            out.push(day(t.at) + ': ' + t.side + ' ' + t.qty + ' ' + t.symbol + ' at ' + money(t.price) + (t.side === 'sell' ? ', result ' + signed(m.results[i]) + ', ' + ruleText(t) : '') + (t.note ? '. My note: ' + t.note : ''));
        });
        if (!state.trades.length) out.push('None');
        out.push('', 'FLOORS I REMOVED OR RESET');
        state.bent.forEach(function (x) { out.push(day(x.at) + ': ' + (x.what === 'reset' ? 'set a new ' + x.symbol + ' floor after the old one broke' : 'removed the ' + x.symbol + ' floor')); });
        if (!state.bent.length) out.push('None');
        return out.join('\n');
    }

    // US market regular hours, 9:30 to 4:00 New York time. Dates: NYSE calendar for 2026 and 2027.
    var CLOSED = ['2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24'];
    var EARLY = ['2026-12-24', '2027-11-26'];
    function newYork(date) {
        var o = {};
        new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
            .formatToParts(date).forEach(function (p) { o[p.type] = p.value; });
        var d = o.year + '-' + o.month + '-' + o.day;
        return { year: Number(o.year), day: d, mins: Number(o.hour) * 60 + Number(o.minute), trades: o.weekday !== 'Sat' && o.weekday !== 'Sun' && CLOSED.indexOf(d) === -1 };
    }
    function market(now) {
        var n = newYork(now);
        if (n.year > 2027) return 'unknown'; // calendar above has run out
        return n.trades && n.mins >= 570 && n.mins < (EARLY.indexOf(n.day) !== -1 ? 780 : 960) ? 'open' : 'closed';
    }
    // True when the market has opened on a newer day than this price.
    function stale(at, now) {
        var then = newYork(new Date(at)), n = newYork(now);
        for (var back = 1; !n.trades || n.mins < 570; back++) { n = newYork(new Date(now.getTime() - back * 86400000)); n.mins = 1440; }
        return then.day < n.day || (then.day === n.day && then.mins < 570);
    }

    // A made-up account to look around in. The page never saves it.
    function example(now) {
        function ago(days) { return new Date(now.getTime() - days * 86400000).toISOString(); }
        var s = load({
            v: 1,
            trades: [
                { side: 'buy', symbol: 'DEMO-D', qty: 30, price: 60, at: ago(24) },
                { side: 'buy', symbol: 'DEMO-A', qty: 50, price: 100, at: ago(20), note: 'Testing a 10% floor.' },
                { side: 'buy', symbol: 'DEMO-B', qty: 40, price: 80, at: ago(15) },
                { side: 'sell', symbol: 'DEMO-D', qty: 30, price: 64.2, at: ago(8), rule: 'floor', floor: 64.8, note: 'Floor broke, so I followed the rule.' },
                { side: 'buy', symbol: 'DEMO-C', qty: 5, price: 100, at: ago(7) }
            ],
            prices: { 'DEMO-A': { price: 119, at: ago(0) }, 'DEMO-B': { price: 77.5, at: ago(0) }, 'DEMO-C': { price: 91, at: ago(6) } },
            floors: {
                'DEMO-A': { pct: 10, high: 124, floor: 111.6, history: [{ at: ago(20), high: 100, floor: 90 }, { at: ago(12), high: 113, floor: 101.7 }, { at: ago(5), high: 124, floor: 111.6 }] },
                'DEMO-B': { pct: 10, high: 88, floor: 79.2, broken: { at: ago(0), price: 77.5 }, history: [{ at: ago(15), high: 80, floor: 72 }, { at: ago(6), high: 88, floor: 79.2 }] }
            },
            ladders: [{ symbol: 'DEMO-C', rungs: [{ price: 100, dollars: 500, done: true }, { price: 92, dollars: 500 }, { price: 85, dollars: 500 }] }],
            days: [[24, 100000], [20, 100090], [15, 100340], [12, 100980], [8, 100920], [5, 101600], [2, 101210]].map(function (d) { return { at: ago(d[0]), value: d[1] }; })
        });
        return mark(s, ago(0));
    }

    var api = { START: START, fresh: fresh, record: record, setPrice: setPrice, setPrices: setPrices, tracked: tracked, today: today, stale: stale, example: example, ruleText: ruleText, setFloor: setFloor, removeFloor: removeFloor, addLadder: addLadder, removeLadder: removeLadder, rungStatus: rungStatus, summary: summary, load: load, snapshot: snapshot, market: market, money: money, signed: signed, pct: pct };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Practice = api;
})(this);
