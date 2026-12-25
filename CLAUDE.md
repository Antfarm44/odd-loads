# Odd Loads: notes for future sessions
Single-player browser shipping game (desktop and phone). The owner plays; Claude builds, tests and ships everything. No em dashes or jargon in game text.
Live page: https://antfarm44.github.io/odd-loads/ (GitHub Pages, repository root of main).

- `engine.js` all rules (every rule has an ID, documented in the rulebook doc). `ui.js` screens only. `account.js` email sign-in and saves. `data.js` is generated from `database/`. `rare.js` is the hand-written list of rare and ultra-rare hauls. `updates.js` is the in-game "What's new".
- Saves: Supabase table `odd_loads_careers` (`sql/setup.sql`), one text career per account with a version number. The Supabase project is shared with the rpg-game repository, so never change its Site URL or sign-in settings without asking.
- If the save format changes: raise `R.VERSION` in engine.js and convert old saves in `revive()` in ui.js.
- Tests in `tests/` expect the game files in a `site/` folder and `sql/` beside them: `node acct.test.js`, `order.test.js`, `blocked.test.js`, `room.test.js`, `room.ui.js`, `turn.test.js`, `turn.ui.js`, `stow.test.js`, `club.test.js`, `club.ui.js`, `roads.test.js`, `deal.test.js`, `deal.ui.js`, `law.test.js`, `law.ui.js`, `rest.test.js`, `gear.test.js`, `drop.ui.js`, `rare.ui.js <width> <height>`, `econ.js <careers> <days>` (profit a day for each rig; rerun after touching pay), `phone.shots.js <prefix> <width> <height>` (pictures of every main screen at phone size), `smoke.js`, `sim.js`, `e2e.js 3`. `fakebase.js` stands in for Supabase using a real Postgres engine.
- Before every push run `tools/publish.sh <this folder>` from the working copy, or change the `?v=` stamps in index.html by hand, so a refresh loads matching files.
- Phone layout: the last style block in `index.html`. Every font size is `calc(Npx*var(--k))`; keep new ones that way so phones and the Text size setting work. `.lg` text shows on desktop, `.sm` on phones.
- Licenses (LAW), driving hours and permits (PMT) are in engine.js under those headings. Pay by size of job is `MARKET`, `BASE` and `R.JOB.cheap`; weekly bills are `WEEK` in `database/content.py`.
- Setup on a new machine: make a work folder with `site/` holding links to the game files, a link to `sql/`, and links to everything in `tests/`; `npm i` the packages in `tests/package.json` plus `@electric-sql/pglite` there, and run with `NODE_PATH` set to its `node_modules`.
- Rest is `R.SLP` (naps top out lower each time), the electric semi is `R.AUTO`, rare listings are `R.RARE`. Rare board entries carry the haul's id and starting city as 4th and 5th values. The electric semi is left out of `RIGS`, so adding it never changed the jobs already on the board.
- Gear is `SHOP` in engine.js, grouped by `group`; its numbers are in `R.GEAR`. `fit` gear stays with the vehicle. `myCost` is what a job's equipment really costs you once owned gear is counted.
- Tabs: Jobs, Trip, My Rig, Shop (vehicles, trailers, gear), More.
