# Your Search: page sources

The pages under `/search-rooms/` are built from these files. Edit the source, then rebuild.

- `pages/*.js`: the script for each page (admin, client, room, brief, process, market, shortlist, agreement).
- `mkpage.py`: wraps a script into its page and stamps `?v=` so browsers fetch the new version.
- `build.sh`: rebuilds every page. Run from the repo root: `sh build/search-rooms/build.sh`
- `test/`: offline check with Playwright and a mock Supabase.
  `python3 build/search-rooms/test/run.py '[{"path":"/search-rooms/role/brief/?id=s1","name":"brief"}]'`
  Screenshots go to `$OUT` (default `/tmp`).

Shared code: `search-rooms/app.js`, `app.css`, `portal.js`. The search room pages (`/role/...`) also load `room.css`, which holds their look; Admin and the client's list of searches do not.

How the room works (Dec 2026 redesign):
- The week shown is worked out from `searches.started_on`, so `process.current_week` no longer needs moving on (the demo still uses it).
- The Overview update is `pages.room.update` {title, body, btn, at}. Until one is saved it shows `market.progress.update`, then `process.headline`.
- A closed stage shows `pages.room.tiles.<page>.opens`, or the date in the plan.
- To Do is `/role/process/?view=todo`. Search opens on Progress (`?view=market` for Market Intelligence).
- A held interview time is a booked interview with `pack.held`; the client's confirmation is a comment anchored to "Interview times".
- `search_offers` and `market.rounds` are kept in the data but not shown.

 Sample content: `search-rooms/template.json`.

A named break: `process.quiet_label` (e.g. "Christmas break") with `quiet_weeks` shows down the whole plan, splits the bars either side, and is not counted in "Week N of N".
