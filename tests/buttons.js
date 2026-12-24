// node tests/buttons.js [phone|desktop] [links|buttons]   Presses every link and button. Everything unless you name a part.
const assert = require('assert'), fs = require('fs'), http = require('http'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
    const p = path.join(ROOT, q.url.split('?')[0] === '/' ? 'index.html' : path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (!fs.existsSync(p) || !fs.statSync(p).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'text/plain' }); fs.createReadStream(p).pipe(r);
});
const PAGES = ['/', '/learn.html', '/harness.html', '/app.html', '/404.html'];

(async () => {
    await new Promise((r) => server.listen(0, r));
    const base = 'http://localhost:' + server.address().port;
    const browser = await chromium.launch();
    for (const [name, opts] of [['desktop', { viewport: { width: 1280, height: 850 } }], ['phone', devices['iPhone 13']]].filter((x) => !process.argv[2] || x[0] === process.argv[2])) {
        const { defaultBrowserType, ...o } = opts;
        const ctx = await browser.newContext({ ...o, acceptDownloads: true, reducedMotion: 'reduce' });
        await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
        ctx.setDefaultTimeout(5000);
        const page = await ctx.newPage(), errors = [], outside = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && (!r.url().startsWith(base) || r.method() !== 'GET')) outside.push(r.method() + ' ' + r.url()); });
        const press = (l) => name === 'phone' ? l.tap() : l.click();
        const menu = page.locator('.mobile-menu-btn');
        let links = 0, buttons = 0;

        // Every link lands on a real page and, if it names a section, on that section.
        if (process.argv[3] !== 'buttons') for (const p of PAGES) {
            await page.goto(base + p);
            const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
            assert.ok(over <= 0, `${name} ${p} scrolls sideways by ${over}px`);
            const n = await page.locator('a').count();
            for (let i = 0; i < n; i++) {
                await page.goto(base + p);
                const a = page.locator('a').nth(i), href = await a.getAttribute('href');
                if (await a.evaluate((e) => e.classList.contains('skip'))) { await a.focus(); await page.keyboard.press('Enter'); links++; continue; }
                if (name === 'phone' && await a.evaluate((e) => !!e.closest('.nav-links'))) await press(menu);
                // The dashboard's own links show once an account is started.
                if (await a.evaluate((e) => !!e.closest('#dashboard')) && await page.locator('#dashboard').isHidden()) await press(page.locator('#setup-screen [data-act=start]'));
                if (await a.evaluate((e) => !!e.closest('#setup-screen'))) { await page.evaluate(() => localStorage.clear()); await page.reload(); }
                await press(a);
                await page.waitForURL((u) => u.pathname + u.hash === new URL(href, base + p).pathname + new URL(href, base + p).hash);
                await page.waitForLoadState();
                await page.locator('h1').first().waitFor({ state: 'attached' }).catch(() => { throw new Error(`${p} -> ${href} is not a page`); });
                const id = new URL(href, base + p).hash.slice(1);
                if (id) {
                    assert.equal(await page.locator('[id="' + id + '"]').count(), 1, `${p} -> ${href} has no such section`);
                    if (!page.url().includes('/app.html')) await page.waitForFunction((x) => { const t = document.getElementById(x).getBoundingClientRect(); return t.top < innerHeight && t.bottom > 64; }, id);
                }
                links++;
            }
        }

        if (process.argv[3] !== 'links') {
        // Phone menu
        if (name === 'phone') for (const p of PAGES) {
            await page.goto(base + p);
            await press(menu); assert.ok(await page.locator('.nav-links').isVisible());
            await press(menu); assert.ok(!(await page.locator('.nav-links').isVisible())); buttons++;
        }

        // Simulator: every slider setting, and Replay
        await page.goto(base + '/');
        let last = Infinity;
        for (let v = 3; v <= 25; v++) {
            await page.locator('#fl-slider').fill(String(v));
            assert.equal(await page.textContent('#fl-pct'), v + '%');
            const exit = Number((await page.textContent('#fl-exit')).slice(1)), floor = Number((await page.textContent('#fl-exit-sub')).match(/[\d.]+$/)[0]);
            assert.ok(exit < floor && exit <= last, `slider ${v}`); last = exit;
        }
        await press(page.locator('#fl-replay')); buttons++;
        const compare = async () => (await page.locator('#fl-compare b').allTextContents()).join(' ');
        for (const [p, want] of [['dip', '+6.0% 0.0% +51.0% +51.0% +51.0%'], ['gap', '-4.0% -4.0% -4.0% -4.0% -4.0%'], ['crash', '']]) {
            await press(page.locator(`[data-path=${p}]`)); buttons++;
            if (want) assert.equal(await compare(), want);
            for (const b of await page.locator('#fl-compare button').all()) {
                await press(b); assert.equal(await b.getAttribute('aria-pressed'), 'true'); buttons++;
                assert.equal(await b.locator('b').textContent(), await page.textContent('#fl-result'));
            }
        }
        await press(page.locator('[data-path=dip]')); await page.locator('#fl-slider').fill('20'); assert.match(await page.textContent('#fl-verdict'), /never broke/);

        // Lessons: every answer explains itself, one right answer each
        await page.goto(base + '/learn.html');
        for (const q of await page.locator('.quiz').all()) {
            let right = 0;
            for (const b of await q.locator('button').all()) { await press(b); if (/^Right\. ./.test(await q.locator('.quiz-why').textContent())) right++; else assert.match(await q.locator('.quiz-why').textContent(), /^Not quite\. ./); buttons++; }
            assert.equal(right, 1);
        }

        // Harness: open every check, copy every prompt
        await page.goto(base + '/harness.html');
        for (const h of await page.locator('.tool-header').all()) {
            await press(h); assert.equal(await h.getAttribute('aria-expanded'), 'true');
            assert.equal(await page.locator('.tool-card.open').count(), 1);
            const c = page.locator('.tool-card.open [data-copy]'); await press(c);
            await page.waitForFunction(() => /Copied/.test(document.querySelector('.tool-card.open [data-copy]').textContent));
            assert.equal(await page.evaluate(() => navigator.clipboard.readText()), (await page.textContent('.tool-card.open .prompt-text')).trim());
            await press(h); assert.equal(await page.locator('.tool-card.open').count(), 0); buttons += 2;
        }
        for (const c of await page.locator('.recipe-card [data-copy], .config-block [data-copy]').all()) {
            await press(c);
            assert.equal(await page.evaluate(() => navigator.clipboard.readText()), (await page.textContent('#' + await c.getAttribute('data-copy'))).trim()); buttons++;
        }

        // Dashboard
        const act = (a, extra = '') => press(page.locator(`[data-act="${a}"]${extra}:visible`).first());
        const says = (re) => page.waitForFunction((s) => new RegExp(s).test(document.getElementById('toast').textContent), re);
        const fill = async (o) => { for (const k in o) await page.fill('#' + k, o[k]); };
        const submit = (f) => press(page.locator(`#${f} [type=submit]`));
        const cash = () => page.textContent('#stat-cash');
        await page.evaluate(() => { localStorage.clear(); localStorage.setItem('fp_key', 'x'); localStorage.setItem('fp_secret', 'x'); });
        await page.goto(base + '/app.html');
        assert.equal(await page.evaluate(() => localStorage.getItem('fp_key') || localStorage.getItem('fp_secret')), null, 'old keys are cleared');
        assert.equal(await page.locator('input[type=password]').count(), 0);
        await act('example'); assert.equal(await page.locator('#today-body .do-row').count(), 4); assert.ok(await page.locator('#value-chart').isVisible());
        await act('fill-floor'); await submit('floor-form'); await says('DEMO-C floor set');
        assert.ok(await page.locator('[data-act=save]').isHidden()); assert.equal(await page.evaluate(() => localStorage.length), 0, 'the example is never saved');
        await act('start'); assert.equal(await cash(), '$100,000.00'); assert.ok(await page.locator('#example-bar').isHidden()); assert.ok(await page.locator('#undo-btn').isDisabled());
        await act('first'); assert.equal(await page.evaluate(() => document.activeElement.id), 't-symbol');
        await submit('trade-form'); await says('Enter a symbol');
        await fill({ 't-symbol': 'demo', 't-qty': '50', 't-price': '100' }); await submit('trade-form'); await says('Recorded: buy 50 DEMO');
        assert.equal(await cash(), '$95,000.00');
        await act('undo'); await says('Undone'); assert.equal(await cash(), '$100,000.00'); assert.ok(await page.locator('#undo-btn').isDisabled());
        await fill({ 't-symbol': 'demo', 't-qty': '50', 't-price': '100' }); await page.press('#t-price', 'Enter'); await says('Recorded: buy');
        await fill({ 'f-symbol': 'DEMO', 'f-pct': '10' }); await submit('floor-form'); await says('floor set at \\$90.00');
        await act('fill-price'); await fill({ 'px-DEMO': '110' }); await submit('price-form'); await says('raised to \\$99.00');
        await press(page.locator('#floors-list summary')); assert.equal(await page.locator('#floors-list details li').count(), 2);
        await act('fill-price'); await fill({ 'px-DEMO': '98.5' }); await submit('price-form'); await says('Floor broken');
        assert.equal(await page.locator('.order-row').count(), 1, 'a broken floor records nothing by itself');
        assert.ok(await page.locator('#floors-list details[open]').count());

        assert.match(await page.textContent('#today-body'), /DEMO broke its \$99\.00 floor at \$98\.50/);
        // Ask Claude: rules, question and account together
        for (const v of await page.locator('#ask-q option').evaluateAll((o) => o.map((x) => x.value))) {
            await page.selectOption('#ask-q', v);
            if (v === 'own') { await submit('ask-form'); await says('Type your question'); await fill({ 'ask-own': 'Is my floor right?' }); }
            await submit('ask-form'); await says('Copied');
            const got = await page.evaluate(() => navigator.clipboard.readText()); assert.match(got, /Never place, stage or confirm an order[^]*MY QUESTION\n.+[^]*BROKEN at \$98\.50/); if (v === 'own') assert.match(got, /Is my floor right\?/); buttons++;
        }
        await act('copy'); await says('Copied'); assert.match(await page.evaluate(() => navigator.clipboard.readText()), /BROKEN at \$98\.50/);
        let [dl] = await Promise.all([page.waitForEvent('download'), act('save')]); const file = await dl.path();
        await page.reload(); assert.equal(await cash(), '$95,000.00', 'survives a reload');

        await act('fill-sell'); assert.equal(await page.inputValue('#t-qty'), '50');
        await press(page.locator('#tab-buy')); assert.match(await page.textContent('#trade-btn'), /Buy/);
        await press(page.locator('#tab-sell')); assert.match(await page.textContent('#trade-btn'), /Sale/);
        await press(page.locator('#floors-list [data-act="fill-sell"]')); await submit('trade-form'); await says('Recorded: sell');
        assert.equal(await cash(), '$99,925.00'); assert.equal(await page.locator('#floors-list .item').count(), 0);

        assert.match(await page.textContent('#trades-body'), /You sold after the \$99\.00 floor broke/);
        await fill({ 'l-symbol': 'DEMO', 'l-p1': '100', 'l-d1': '500', 'l-p2': '92', 'l-d2': '500', 'l-p3': '85', 'l-d3': '500' }); await submit('ladder-form'); await says('Ladder planned');
        await act('fill-rung'); await submit('trade-form'); await says('Recorded: buy 5.07');
        assert.match(await page.textContent('#ladders-list'), /Bought.*Waiting.*Waiting/s);
        await act('remove-ladder'); await says('Ladder removed');
        await fill({ 'f-symbol': 'DEMO', 'f-pct': '5' }); await submit('floor-form'); await act('remove-floor'); await says('floor removed');

        let answer = false; page.on('dialog', (d) => answer ? d.accept() : d.dismiss());
        // Buy with a floor in one go, then a slipped decimal point, then undo
        await press(page.locator('#tab-buy')); await fill({ 't-symbol': 'DEMOX', 't-qty': '10', 't-price': '50', 't-floor': '10', 't-note': 'Testing <b>notes</b>' });
        assert.match(await page.textContent('#t-total'), /10% floor would lose \$50\.00/); await submit('trade-form'); await says('Floor set at \\$45\\.00');
        assert.match(await page.textContent('#trades-body'), /Testing <b>notes<\/b>/);
        await fill({ 'px-DEMOX': '520' }); await submit('price-form'); assert.match(await page.textContent('#floors-list'), /Floor \$45\.00/, 'saying no changes nothing');
        answer = true; await submit('price-form'); await says('raised to \\$468\\.00'); await act('undo'); assert.match(await page.textContent('#floors-list'), /Floor \$45\.00/); answer = false;
        await fill({ 'px-DEMOX': '52', 'p-symbol': 'other', 'p-price': '7' }); await submit('price-form'); await says('2 prices updated');
        await submit('price-form'); await says('at least one price');
        const kept = await cash(); answer = true; await act('reset'); await act('undo'); assert.equal(await cash(), kept, 'Start Over can be undone'); answer = false;
        const before = await cash(); await act('reset'); assert.equal(await cash(), before, 'saying no keeps the account');
        answer = true;
        const load = async (f) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), act('load')]); await c.setFiles(f); };
        await load({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"v":1,"trades":[{"side":"buy","symbol":"<img src=x>","qty":1,"price":1}]}') }); await says('Couldn.t load'); assert.equal(await cash(), before);
        await load(file); await says('Loaded'); assert.equal(await cash(), '$95,000.00');
        await act('reset'); await says('Started over'); assert.equal(await cash(), '$100,000.00');
        await page.evaluate(() => localStorage.clear()); await page.reload(); await load(file); await says('Loaded'); // from the start screen
        await page.goto(base + '/app.html#ladders'); await page.waitForFunction(() => document.getElementById('ladders').getBoundingClientRect().top < innerHeight);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, 'dashboard scrolls sideways ' + over);
        buttons += await page.evaluate(() => document.querySelectorAll('#dashboard button').length);

        }
        // No page can reach the network, even if a script tried.
        const errs = errors.length; assert.equal(await page.evaluate(() => fetch('https://example.com', { method: 'POST' }).then(() => 'sent', () => 'blocked')), 'blocked');
        errors.length = errs; assert.deepEqual(outside, []); assert.deepEqual(errors, []);
        console.log(`${name}: ${links} links and ${buttons}+ buttons pressed, no errors, nothing sent off the page`);
        await ctx.close();
    }
    await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
