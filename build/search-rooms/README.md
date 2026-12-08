# Your Search: page sources

The pages under `/search-rooms/` are built from these files. Edit the source, then rebuild.

- `pages/*.js`: the script for each page (admin, client, room, brief, process, market, shortlist, agreement).
- `mkpage.py`: wraps a script into its page and stamps `?v=` so browsers fetch the new version.
- `build.sh`: rebuilds every page. Run from the repo root: `sh build/search-rooms/build.sh`
- `test/`: offline check with Playwright and a mock Supabase.
  `python3 build/search-rooms/test/run.py '[{"path":"/search-rooms/role/brief/?id=s1","name":"brief"}]'`
  Screenshots go to `$OUT` (default `/tmp`).

Shared code: `search-rooms/app.js`, `app.css`, `portal.js`. Sample content: `search-rooms/template.json`.
