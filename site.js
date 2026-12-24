// Shared by every page: phone menu, nav shadow, fade-in, copy buttons.
(function () {
    document.documentElement.classList.add('js');

    // An early version of the dashboard kept brokerage keys in this browser.
    // Nothing here uses them any more, so clear any that were left behind.
    try { ['fp_key', 'fp_secret', 'fp_floors'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}

    // Copies text; resolves true when it worked.
    window.fpCopy = function (text) {
        function fallback() {
            var t = document.createElement('textarea');
            t.value = text;
            t.setAttribute('readonly', '');
            t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
            document.body.appendChild(t);
            t.select();
            var ok = false;
            try { ok = document.execCommand('copy'); } catch (e) {}
            t.remove();
            return ok;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).then(function () { return true; }, fallback);
        }
        return Promise.resolve(fallback());
    };

    document.addEventListener('DOMContentLoaded', function () {
        var nav = document.getElementById('nav');
        var inner = nav && nav.querySelector('.nav-inner');
        var btn = nav && nav.querySelector('.mobile-menu-btn');

        if (nav) window.addEventListener('scroll', function () {
            nav.classList.toggle('scrolled', window.scrollY > 20);
        }, { passive: true });

        if (btn) {
            var setMenu = function (open) {
                inner.classList.toggle('menu-open', open);
                btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            };
            btn.addEventListener('click', function () { setMenu(!inner.classList.contains('menu-open')); });
            nav.querySelector('.nav-links').addEventListener('click', function (e) {
                if (e.target.closest('a')) setMenu(false);
            });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && inner.classList.contains('menu-open')) { setMenu(false); btn.focus(); }
            });
        }

        // Copy buttons copy the text of the element their data-copy names.
        document.querySelectorAll('[data-copy]').forEach(function (b) {
            var label = b.textContent;
            b.addEventListener('click', function () {
                var src = document.getElementById(b.getAttribute('data-copy'));
                window.fpCopy(src.textContent.trim()).then(function (ok) {
                    b.textContent = ok ? 'Copied!' : 'Copy failed. Select the text instead.';
                    setTimeout(function () { b.textContent = label; }, 1800);
                });
            });
        });

        var items = document.querySelectorAll('.reveal');
        if (!('IntersectionObserver' in window)) {
            items.forEach(function (el) { el.classList.add('visible'); });
            return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
            });
        }, { threshold: 0.08 });
        items.forEach(function (el) { io.observe(el); });
    });
})();
