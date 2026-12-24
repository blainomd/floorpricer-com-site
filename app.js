// The practice dashboard page. All rules and arithmetic live in practice.js.
(function () {
    var P = window.Practice, KEY = 'fp_practice_v1';
    var $ = function (id) { return document.getElementById(id); };
    var state = null;     // null until a practice account is started
    var before = null;    // the account just before the last trade, for Undo
    var side = 'buy';
    var rung = null;      // the ladder step the trade form was filled from

    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function when(iso) { return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
    function tone(n) { return n > 0.004 ? 'green' : n < -0.004 ? 'red' : ''; }

    var timer;
    function toast(msg, type) {
        var el = $('toast');
        el.textContent = msg;
        el.className = 'show ' + (type || 'success');
        clearTimeout(timer);
        timer = setTimeout(function () { el.className = ''; }, type === 'error' ? 6000 : 3500);
    }

    // ── Saving ──
    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
        catch (e) { toast('This browser isn\'t letting the page save. Use Save a Copy before you leave.', 'error'); return false; }
    }
    function read() {
        var raw = null;
        try { raw = localStorage.getItem(KEY); } catch (e) {}
        if (!raw) return null;
        try { return P.load(JSON.parse(raw)); }
        catch (e) {
            try { localStorage.setItem(KEY + '_unreadable', raw); } catch (e2) {}
            $('setup-error').textContent = 'The practice account saved in this browser couldn\'t be read. Load a saved copy, or start again.';
            $('setup-error').hidden = false;
            return null;
        }
    }

    // Runs a change, saves it and redraws. Shows the reason if the rules refuse it.
    function change(fn, done) {
        try { state = fn(); }
        catch (e) { toast(e.message, 'error'); return false; }
        before = null;
        var saved = save();
        render();
        if (done && saved) toast(done());
        return true;
    }

    // ── Drawing ──
    function stat(id, text, n) {
        $(id).textContent = text;
        $(id).className = 'stat-value ' + (n == null ? '' : tone(n));
    }

    function render() {
        $('setup-screen').hidden = !!state;
        $('dashboard').hidden = !state;
        if (!state) return;
        var m = P.summary(state);
        stat('stat-equity', P.money(m.value));
        stat('stat-cash', P.money(m.cash));
        stat('stat-pnl', P.signed(m.open), m.open);
        stat('stat-vs-start', P.pct(m.vsStart), m.vsStart);
        renderPositions(m);
        renderFloors(m);
        renderLadders();
        renderTrades(m);
        $('held').innerHTML = Object.keys(state.prices).sort().map(function (y) { return '<option value="' + esc(y) + '">'; }).join('');
        $('undo-btn').disabled = !before;
        renderMarket();
        renderTotal();
    }

    function renderMarket() {
        var pill = $('market-status-pill'), s = P.market(new Date());
        pill.textContent = s === 'open' ? 'US Market Open' : s === 'closed' ? 'US Market Closed' : 'US Market 9:30 to 4:00 ET';
        pill.className = 'market-pill ' + (s === 'open' ? 'market-open' : 'market-closed');
    }

    function renderPositions(m) {
        if (!m.positions.length) {
            $('positions-body').innerHTML = '<div class="empty-state">No open positions yet.<br><button class="floor-btn" type="button" data-act="first" style="margin-top:12px;">Record Your First Practice Trade</button></div>';
            return;
        }
        $('positions-body').innerHTML = '<table class="pos-table"><thead><tr><th>Symbol</th><th>Shares</th><th>Avg Cost</th><th>Last Price</th><th>Gain/Loss</th><th>Fill In</th></tr></thead><tbody>' +
            m.positions.map(function (p) {
                var f = state.floors[p.symbol], y = esc(p.symbol), c = p.gain < -0.004 ? 'pnl-neg' : 'pnl-pos';
                return '<tr><td><span class="ticker-badge">' + y + '</span>' + (f ? '<br><span class="sub" style="color:#fbbf24;">' + f.pct + '% floor' + (f.broken ? ' broken' : '') + '</span>' : '') + '</td>' +
                    '<td data-label="Shares">' + p.qty + '</td>' +
                    '<td class="mono" data-label="Avg Cost">' + P.money(p.avg) + '</td>' +
                    '<td class="mono" style="color:white;" data-label="Last Price">' + P.money(p.last) + '<br><span class="sub">' + esc(when(p.at)) + '</span></td>' +
                    '<td class="' + c + '" data-label="Gain/Loss">' + P.signed(p.gain) + '<br>' + P.pct(p.gainPct) + '</td>' +
                    '<td style="white-space:nowrap;"><button class="floor-btn" type="button" data-act="fill-price" data-symbol="' + y + '" aria-label="Update the price of ' + y + '">Price</button><button class="floor-btn" type="button" data-act="fill-sell" data-symbol="' + y + '" aria-label="Fill in a practice sale of ' + y + '">Sell</button></td></tr>';
            }).join('') + '</tbody></table>';
    }

    function renderFloors(m) {
        var names = Object.keys(state.floors).sort();
        if (!names.length) { $('floors-list').innerHTML = '<div class="empty-state">No trailing stops yet.<br>Set one above on something you hold.</div>'; return; }
        // One <details> can be open per floor; keep it open across redraws.
        var open = {};
        document.querySelectorAll('#floors-list details[open]').forEach(function (d) { open[d.getAttribute('data-symbol')] = true; });
        $('floors-list').innerHTML = names.map(function (y) {
            var f = state.floors[y], e = esc(y), last = state.prices[y].price;
            return '<div class="item' + (f.broken ? ' broken' : '') + '"><div class="floor-row"><span class="floor-ticker">' + e + '</span><span class="floor-pct">' + f.pct + '% trail</span><span class="floor-price">Floor ' + P.money(f.floor) + '</span>' +
                '<button class="floor-btn" type="button" data-act="remove-floor" data-symbol="' + e + '" aria-label="Remove the ' + e + ' floor">Remove</button></div>' +
                (f.broken
                    ? '<p class="alert">Floor broken at ' + P.money(f.broken.price) + '. Your rule says exit.</p><button class="floor-btn" type="button" data-act="fill-sell" data-symbol="' + e + '">Fill In the Exit</button>'
                    : '<p class="sub">High ' + P.money(f.high) + '. Last price is ' + P.money(last - f.floor) + ' above the floor.</p>') +
                '<details data-symbol="' + e + '"' + (open[y] ? ' open' : '') + '><summary>Floor history</summary><ul>' + f.history.map(function (h) { return '<li>' + esc(when(h.at)) + ': floor ' + P.money(h.floor) + '</li>'; }).join('') + '</ul></details></div>';
        }).join('');
    }

    function renderLadders() {
        if (!state.ladders.length) { $('ladders-list').innerHTML = '<div class="empty-state">No ladders planned.<br>Fill in one to three steps above.</div>'; return; }
        $('ladders-list').innerHTML = state.ladders.map(function (l) {
            var y = esc(l.symbol);
            return '<div class="item"><div class="floor-row"><span class="floor-ticker">' + y + '</span><span class="floor-pct">' + (state.prices[l.symbol] ? 'last ' + P.money(state.prices[l.symbol].price) : 'no price yet') + '</span>' +
                '<button class="floor-btn" type="button" data-act="remove-ladder" data-id="' + l.id + '" aria-label="Remove the ' + y + ' ladder">Remove</button></div>' +
                l.rungs.map(function (r, i) {
                    var s = P.rungStatus(state, l, i);
                    return '<div class="floor-row"><span class="floor-price">' + P.money(r.dollars) + ' at ' + P.money(r.price) + '</span>' +
                        (s === 'reached' ? '<button class="floor-btn" type="button" data-act="fill-rung" data-id="' + l.id + '" data-index="' + i + '">Reached: Fill In</button>' : '<span class="sub" style="margin-left:auto;">' + (s === 'done' ? 'Bought' : 'Waiting') + '</span>') + '</div>';
                }).join('') + '</div>';
        }).join('');
    }

    function renderTrades(m) {
        if (!state.trades.length) { $('trades-body').innerHTML = '<div class="empty-state">Nothing recorded yet.</div>'; return; }
        $('trades-body').innerHTML = state.trades.map(function (t, i) {
            return '<div class="order-row"><span class="order-side-' + t.side + '">' + t.side.toUpperCase() + '</span><span class="mono" style="color:white;font-weight:600;">' + esc(t.symbol) + '</span><span>' + t.qty + ' at ' + P.money(t.price) + '</span>' +
                (t.side === 'sell' ? '<span class="' + (m.results[i] < 0 ? 'pnl-neg' : 'pnl-pos') + '">' + P.signed(m.results[i]) + '</span>' : '') +
                '<span class="sub" style="margin-left:auto;">' + esc(when(t.at)) + '</span></div>';
        }).reverse().join('');
    }

    // ── Trade form ──
    function setSide(s) {
        side = s;
        ['buy', 'sell'].forEach(function (x) {
            $('tab-' + x).className = 'trade-tab' + (x === s ? ' active-' + x : '');
            $('tab-' + x).setAttribute('aria-pressed', x === s ? 'true' : 'false');
        });
        $('trade-btn').className = 'btn-' + s;
        $('trade-btn').textContent = s === 'buy' ? 'Record Practice Buy' : 'Record Practice Sale';
        rung = null;
        renderTotal();
    }
    function renderTotal() {
        var n = Number($('t-qty').value) * Number($('t-price').value);
        $('t-total').textContent = (n > 0 && isFinite(n) ? 'Total ' + P.money(n) + '. ' : '') + 'Saved in this browser. Nothing is sent to a brokerage.';
    }
    function fillTrade(s, symbol, qty, price) {
        setSide(s);
        $('t-symbol').value = symbol; $('t-qty').value = qty; $('t-price').value = price;
        renderTotal();
        show('trade', 't-price');
    }
    function show(panel, field) {
        $(panel).scrollIntoView({ block: 'start' });
        if (field) { $(field).focus({ preventScroll: true }); if ($(field).select) $(field).select(); }
    }

    // ── Buttons ──
    var actions = {
        start: function () { change(function () { return P.fresh(); }, function () { return 'Practice account started with $100,000.'; }); window.scrollTo(0, 0); },
        copy: function () {
            window.fpCopy(P.snapshot(state)).then(function (ok) {
                toast(ok ? 'Copied. Paste it into Claude.' : 'This browser blocked copying. Use Save a Copy and attach the file instead.', ok ? 'success' : 'error');
            });
        },
        save: function () {
            var a = document.createElement('a'), d = new Date();
            a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' }));
            a.download = 'floorpricer-practice-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.json';
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
            toast('Saved a copy to your downloads.');
        },
        load: function () { $('file').click(); },
        reset: function () {
            if (!confirm('Start over with $100,000? This erases every practice trade, floor and ladder in this browser.')) return;
            change(function () { return P.fresh(); }, function () { return 'Started over with $100,000.'; });
        },
        undo: function () {
            var old = before;
            if (old) change(function () { return old; }, function () { return 'Last trade undone.'; });
        },
        tab: function (b) { setSide(b.getAttribute('data-side')); },
        first: function () { setSide('buy'); show('trade', 't-symbol'); },
        'fill-price': function (b) { $('p-symbol').value = b.getAttribute('data-symbol'); $('p-price').value = ''; show('price', 'p-price'); },
        'fill-sell': function (b) {
            var y = b.getAttribute('data-symbol');
            var p = P.summary(state).positions.filter(function (x) { return x.symbol === y; })[0];
            fillTrade('sell', y, p.qty, p.last);
        },
        'fill-rung': function (b) {
            var id = Number(b.getAttribute('data-id')), i = Number(b.getAttribute('data-index'));
            var l = state.ladders.filter(function (x) { return x.id === id; })[0], price = state.prices[l.symbol].price;
            fillTrade('buy', l.symbol, Math.floor(l.rungs[i].dollars / price * 10000) / 10000, price);
            rung = { ladder: id, index: i };
        },
        'remove-floor': function (b) { var y = b.getAttribute('data-symbol'); change(function () { return P.removeFloor(state, y); }, function () { return y + ' floor removed.'; }); },
        'remove-ladder': function (b) { change(function () { return P.removeLadder(state, Number(b.getAttribute('data-id'))); }, function () { return 'Ladder removed.'; }); }
    };
    document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]');
        if (b) actions[b.getAttribute('data-act')](b);
    });

    // ── Forms ──
    function onSubmit(id, fn) { $(id).addEventListener('submit', function (e) { e.preventDefault(); fn(e.target); }); }
    function symbolOf(id) { return $(id).value.trim().toUpperCase(); }

    // What entering a price did to that symbol's floor, in words.
    function floorNews(old, y) {
        var was = old.floors[y], now = state.floors[y];
        if (!was || !now) return '';
        if (now.broken && !was.broken) return ' Floor broken: your rule says exit.';
        if (now.floor > was.floor) return ' Floor raised to ' + P.money(now.floor) + '.';
        return now.broken ? '' : ' Floor holding at ' + P.money(now.floor) + '.';
    }

    onSubmit('price-form', function (f) {
        var y = symbolOf('p-symbol'), v = $('p-price').value, old = state;
        if (change(function () { return P.setPrice(state, y, v); }, function () { return y + ' is now ' + P.money(state.prices[y].price) + '.' + floorNews(old, y); })) f.reset();
    });
    onSubmit('trade-form', function (f) {
        var y = symbolOf('t-symbol'), old = state, step = rung && side === 'buy' ? rung : null;
        var ok = change(function () { return P.record(state, { side: side, symbol: y, qty: $('t-qty').value, price: $('t-price').value }, step); }, function () {
            var t = state.trades[state.trades.length - 1];
            return 'Recorded: ' + t.side + ' ' + t.qty + ' ' + y + ' at ' + P.money(t.price) + '.' + floorNews(old, y);
        });
        if (!ok) return;
        before = old;
        $('undo-btn').disabled = false;
        rung = null;
        f.reset();
        renderTotal();
    });
    onSubmit('floor-form', function (f) {
        var y = symbolOf('f-symbol'), v = $('f-pct').value;
        if (change(function () { return P.setFloor(state, y, v); }, function () { return y + ' floor set at ' + P.money(state.floors[y].floor) + '.'; })) f.reset();
    });
    onSubmit('ladder-form', function (f) {
        var y = symbolOf('l-symbol');
        var steps = [1, 2, 3].map(function (i) { return { price: $('l-p' + i).value, dollars: $('l-d' + i).value }; });
        if (change(function () { return P.addLadder(state, y, steps); }, function () { return 'Ladder planned for ' + y + '.'; })) f.reset();
    });
    ['t-qty', 't-price'].forEach(function (id) { $(id).addEventListener('input', renderTotal); });
    $('t-symbol').addEventListener('input', function () { rung = null; });

    $('file').addEventListener('change', function () {
        var file = this.files[0], input = this;
        if (!file) return;
        var r = new FileReader();
        r.onload = function () {
            input.value = '';
            var next;
            try { next = P.load(JSON.parse(r.result)); }
            catch (e) { toast('Couldn\'t load that file. ' + (e instanceof SyntaxError ? 'It isn\'t a FloorPricer practice file.' : e.message), 'error'); return; }
            if (state && state.trades.length && !confirm('Replace the practice account in this browser with the one in this file?')) return;
            change(function () { return next; }, function () { return 'Loaded your saved copy.'; });
        };
        r.readAsText(file);
    });

    // Keep two open tabs in step.
    window.addEventListener('storage', function (e) { if (e.key === KEY) { state = read(); before = null; render(); } });
    setInterval(function () { if (state) renderMarket(); }, 60000);

    state = read();
    render();
    if (state && location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
})();
