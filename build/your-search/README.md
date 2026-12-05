# Your Search: page sources

The pages under `/your-search/` are built from these files. Edit the source, then rebuild.

- `pages/*.js`: the script for each page (admin, client, room, brief, process, market, shortlist, agreement).
- `mkpage.py`: wraps a script into its page and stamps `?v=` so browsers fetch the new version.
- `build.sh`: rebuilds every page. Run from the repo root: `sh build/your-search/build.sh`
- `test/`: offline check with Playwright and a mock Supabase.
  `python3 build/your-search/test/run.py '[{"path":"/your-search/role/brief/?id=s1","name":"brief"}]'`
  Screenshots go to `$OUT` (default `/tmp`).

Shared code: `your-search/app.js`, `app.css`, `portal.js`. Sample content: `your-search/template.json`.
