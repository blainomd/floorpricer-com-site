# AGENTS.md: floorpricer.com

One job: the price floor for home care, the lowest hourly pay a home caregiver can live on in a county (MIT Living Wage Calculator, one adult), next to what aides earn in that state (BLS OEWS). Sections /#gap, /#county, /#method, /#ask, /#hire; data /floor.json.

- Canonical repo for floorpricer.com: this folder (~/Documents/floorpricer-com-site). ⚠ `~/Documents/floorpricer-site` (remote blainomd/floorpricer.com) is enoughtolast.com's canonical repo, not this site; `~/Documents/floorpricer-mcp` is an unrelated MCP server. Never deploy either to floorpricer-com.
- Static, framework-null. Everything served lives at the repo root; never add a public/ folder.
- Ship: commit, push main, then `GCP_PROJECT=coop-care ~/Documents/gcp-static-deploy.sh ~/Documents/floorpricer-com-site --live floorpricer-com --compare https://floorpricer.com` and `~/Documents/firebase-purge-release.sh floorpricer-com coop-care`. A push alone changes nothing live. DNS is already on Firebase (Vercel zone, A 199.36.158.100).
- Rules: no investment content of any kind (the old floorpricer name was a trading tool; none of it belongs here); no prices of our own; no forms, accounts or tracking; every figure dated and sourced. MIT asks that its data not be scraped: link to county pages, quote only a handful read by hand. Never name the medical director or the PT.
- Refresh yearly: MIT updates in February, BLS OEWS each spring (API series OEUS{FIPS}00000000000311120{08,06}).
- A new section ships with its agent.json action and llms.txt line the same day.
- Built 2026-12-01 (Blaine: "a courageous attempt at making each domain valuable on its own accord"); replaces the 302 to enoughtolast.com/protect.
