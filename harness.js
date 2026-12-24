// Opens one check at a time.
document.querySelectorAll('.tool-header').forEach(function (btn) {
    btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') !== 'true';
        document.querySelectorAll('.tool-header').forEach(function (b) {
            var on = b === btn && open;
            b.setAttribute('aria-expanded', on ? 'true' : 'false');
            b.closest('.tool-card').classList.toggle('open', on);
        });
    });
});
