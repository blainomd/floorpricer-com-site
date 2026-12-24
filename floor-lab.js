// ===== SET YOUR FLOOR: interactive trailing-stop simulation =====
// Fixed, hand-tuned price path (entry $100): climbs to a peak, then crashes.
// The floor ratchets up to (peak-so-far * (1 - pct)) and triggers an exit
// the first bar the price closes below it. You exit at that bar's price, not at
// the floor: a stop fills where the market is. Pure illustration, no live data.
(function () {
    var svg = document.getElementById('fl-chart');
    var slider = document.getElementById('fl-slider');
    if (!svg || !slider) return;

    var SVGNS = 'http://www.w3.org/2000/svg';
    var W = 640, H = 320, PADL = 8, PADR = 8, PADT = 18, PADB = 18;

    // Price path, entry = 100. Rises to ~158, chops, then sells off hard.
    var PRICE = [100,103,101,107,112,110,116,121,118,125,131,128,135,142,139,147,153,150,158,154,
                 149,141,146,138,130,133,124,117,121,112,104,108,99,93,96,88,90,84,86,80];
    var ENTRY = 100;
    var N = PRICE.length;
    var pMin = 72, pMax = 164; // y-scale bounds

    function x(i) { return PADL + (i / (N - 1)) * (W - PADL - PADR); }
    function y(p) { return PADT + (1 - (p - pMin) / (pMax - pMin)) * (H - PADT - PADB); }

    // Compute the trailing floor series + exit index for a given pct.
    function simulate(pct) {
        var f = pct / 100;
        var peak = PRICE[0];
        var floor = peak * (1 - f);
        var floors = [floor];
        var exitIdx = -1;
        for (var i = 1; i < N; i++) {
            if (PRICE[i] > peak) peak = PRICE[i];
            floor = Math.max(floor, peak * (1 - f)); // only moves up
            floors.push(floor);
            if (exitIdx === -1 && PRICE[i] < floor) exitIdx = i;
        }
        return { floors: floors, exitIdx: exitIdx };
    }

    function pathD(pts) {
        return pts.map(function (pt, i) { return (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1); }).join(' ');
    }

    var anim = null;
    function render(pct, animate) {
        var sim = simulate(pct);
        var endIdx = sim.exitIdx; // on this path every slider setting (3 to 25%) reaches an exit

        // Build SVG content
        var grid = '';
        for (var g = 0; g < 5; g++) {
            var gy = PADT + g * (H - PADT - PADB) / 4;
            grid += '<line x1="' + PADL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - PADR) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>';
        }
        // entry baseline
        grid += '<line x1="' + PADL + '" y1="' + y(ENTRY).toFixed(1) + '" x2="' + (W - PADR) + '" y2="' + y(ENTRY).toFixed(1) + '" stroke="rgba(148,163,184,0.35)" stroke-width="1" stroke-dasharray="4 4"/>';
        grid += '<text x="' + (W - PADR) + '" y="' + (y(ENTRY) - 6).toFixed(1) + '" text-anchor="end" fill="#94a3b8" font-size="15" font-family="JetBrains Mono, monospace">entry $100</text>';

        // floor path, up to the exit
        var floorPts = sim.floors.slice(0, endIdx + 1).map(function (fl, i) { return [x(i), y(fl)]; });
        var floorPath = '<path d="' + pathD(floorPts) + '" fill="none" stroke="#10b981" stroke-width="2" stroke-dasharray="3 3" opacity="0.85"/>';

        // price path up to exit (the full path is drawn faint: what holding looked like)
        var pricePtsAll = PRICE.map(function (p, i) { return [x(i), y(p)]; });
        var priceFaint = '<path d="' + pathD(pricePtsAll) + '" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity="0.18"/>';

        // protected price path (entry to exit), this is the animated one
        var pricePts = pricePtsAll.slice(0, endIdx + 1);
        var pricePath = '<path id="fl-price-path" d="' + pathD(pricePts) + '" fill="none" stroke="#38bdf8" stroke-width="2.75" stroke-linejoin="round" stroke-linecap="round"/>';

        // exit marker
        var ex = x(sim.exitIdx).toFixed(1), ey = y(PRICE[sim.exitIdx]).toFixed(1);
        var marker = '<circle cx="' + ex + '" cy="' + ey + '" r="6" fill="#f59e0b" stroke="#0b1220" stroke-width="2"/>' +
                     '<line x1="' + ex + '" y1="' + PADT + '" x2="' + ex + '" y2="' + (H - PADB) + '" stroke="#f59e0b" stroke-width="1" stroke-dasharray="2 3" opacity="0.5"/>';

        svg.innerHTML = grid + priceFaint + floorPath + pricePath + marker;

        // animate the protected price line drawing left to right
        var pathEl = document.getElementById('fl-price-path');
        if (pathEl) {
            var len = pathEl.getTotalLength();
            if (animate) {
                pathEl.style.transition = 'none';
                pathEl.style.strokeDasharray = len;
                pathEl.style.strokeDashoffset = len;
                // force reflow then animate
                void pathEl.getBoundingClientRect();
                pathEl.style.transition = 'stroke-dashoffset 1.1s ease-out';
                pathEl.style.strokeDashoffset = '0';
            } else {
                pathEl.style.strokeDasharray = 'none';
                pathEl.style.strokeDashoffset = '0';
            }
        }

        updateReadout(pct, sim);
    }

    function fmt(n) { return '$' + n.toFixed(2); }

    function updateReadout(pct, sim) {
        var pctEl = document.getElementById('fl-pct');
        var exitEl = document.getElementById('fl-exit');
        var exitSub = document.getElementById('fl-exit-sub');
        var resEl = document.getElementById('fl-result');
        var verdict = document.getElementById('fl-verdict');

        pctEl.textContent = pct + '%';
        slider.style.setProperty('--fill', ((pct - 3) / (25 - 3) * 100) + '%');

        var holdFinal = PRICE[N - 1];
        var holdPct = ((holdFinal - ENTRY) / ENTRY) * 100;

        var exitPrice = PRICE[sim.exitIdx], floorPrice = sim.floors[sim.exitIdx];
        var exitGain = ((exitPrice - ENTRY) / ENTRY) * 100;
        exitEl.textContent = fmt(exitPrice);
        exitEl.className = 'fl-stat-val ' + (exitPrice >= ENTRY ? 'good' : 'bad');
        exitSub.textContent = 'floor was ' + fmt(floorPrice);
        resEl.textContent = (exitGain >= 0 ? '+' : '') + exitGain.toFixed(1) + '%';
        resEl.className = 'fl-stat-val ' + (exitGain >= 0 ? 'good' : 'bad');

        var saved = exitGain - holdPct;
        verdict.innerHTML = 'With a <b>' + pct + '%</b> trailing stop, the price fell through your floor and you got out at <b>' + fmt(exitPrice) + '</b> (' + (exitGain >= 0 ? '+' : '') + exitGain.toFixed(1) + '%). Holding to the end would have left you at ' + fmt(holdFinal) + ' (' + holdPct.toFixed(1) + '%), a gap of <b>' + saved.toFixed(1) + ' points</b> on this path.';
    }

    slider.addEventListener('input', function () { render(parseInt(slider.value, 10), false); });
    document.getElementById('fl-replay').addEventListener('click', function () {
        render(parseInt(slider.value, 10), true);
    });

    // Initial render: animate once the card scrolls into view.
    render(parseInt(slider.value, 10), false); // so the chart is never blank
    if (!('IntersectionObserver' in window)) return;
    var rendered = false;
    var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
            if (e.isIntersecting && !rendered) {
                rendered = true;
                render(parseInt(slider.value, 10), true);
                io.disconnect();
            }
        });
    }, { threshold: 0.25 });
    io.observe(svg);
})();
