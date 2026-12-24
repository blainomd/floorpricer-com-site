// Practice questions: says whether the answer is right, and why.
document.querySelectorAll('.quiz').forEach(function (quiz) {
    var out = quiz.querySelector('.quiz-why');
    quiz.addEventListener('click', function (e) {
        var pick = e.target.closest('button');
        if (!pick) return;
        quiz.querySelectorAll('button').forEach(function (b) {
            b.classList.remove('right', 'wrong');
            b.setAttribute('aria-pressed', b === pick ? 'true' : 'false');
        });
        var right = pick.hasAttribute('data-right');
        pick.classList.add(right ? 'right' : 'wrong');
        out.textContent = (right ? 'Right. ' : 'Not quite. ') + out.getAttribute(right ? 'data-why' : 'data-hint');
    });
});
