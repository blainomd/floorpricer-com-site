# floorpricer.com

Learn three rule-based trading strategies and practise them with $100,000 of practice money, checked by your own Claude. Static pages, no build step.

- `index.html`, `learn.html`, `harness.html`, `app.html`, `404.html`: the pages. `site.css` and `site.js` are shared.
- `floor-lab.js`: the floor simulator. `practice.js`: the practice account's rules and arithmetic. `app.js`: the dashboard page. `prompts.js`: the prompts it copies. `learn.js`: the lesson questions.
- `fonts/`: Manrope, Plus Jakarta Sans, Inter and JetBrains Mono, served from here, each with its license.
- `tests/`: `node tests/practice.test.js` checks the arithmetic; `node tests/buttons.js` presses every button on a phone and a desktop screen; add `phone` or `desktop`, then `links` or `buttons`, to run one part (needs Playwright).

Rules and history are in `AGENTS.md`.
