# Human–AI data donation: integrated prototype

Research adaptation of CDT Selective Memory, MIT license (see LICENSE). No endorsement or production-readiness implied. Original Python parsers and redaction functionality are unchanged.

## Changes
- Browser upload accepts multiple numbered JSONs or an extracted folder. Reads files one at a time, twice: latest eligible text date then strict filtering. Ignores attachments and unrelated files.
- Fixed 30 local calendar days ending on latest eligible dated text message. Not the export request date. Inactivity can shift the observation window; resolve before formal study.
- ChatGPT retains the current branch only; Claude retains human/assistant text, in source order. Original titles, IDs, attachments, alternate branches and other metadata are excluded. Reconstructed IDs and dates are for the retained segment, not original conversation start. Non-text, undated and hidden messages are omitted. No context reconstruction. Only recognized schemas supported.
- The existing redaction UI receives a minimized, platform-native JSON directly; no intermediate download. No final standardized cross-platform research schema or submission service yet. Final download still requires privacy review.
- Provisional safety limits: 128 MB per input JSON, 64 MB combined output. No partial output if limits exceeded. Main browser thread parses one file at a time; very large files can still pause or fail. Folder and multi-file selection need cross-browser testing.
- Browser bridge intercepts API calls locally and blocks unexpected front-end fetches. Bundled runtime needs same-origin static asset requests; not a fully network-disabled standalone HTML. No external conversation-processing service added. Network traffic and privacy must be independently tested before recruitment.
- Public pilot build has noindex metadata (not access control); no participant data belongs in the public repository.

## Local test (developer)
From repository root, with Python 3.12 and internet for initial dependency download:
```
python3 web/build.py
python3 -m http.server 8000 --bind 127.0.0.1 -d web/dist
```
Open http://127.0.0.1:8000. Use sample files first. Stop server with Ctrl+C. Do not double-click index.html. The default build bundles Pyodide; do not use CDN mode with the prototype security policy.

## GitHub Pages test (no installation for participants)
Replace the four existing files listed below and add the new preprocessing file at its exact path. The existing Pages workflow can build the static site after changes are committed to main, once Actions and Settings > Pages > GitHub Actions are enabled. Public site is for synthetic testing only until reviewed. The patch does not contain an already-built website.
- `data-portability-app/static/research-preprocess.js` (new)
- `data-portability-app/static/app.js`
- `data-portability-app/templates/index.html`
- `web/bridge.js`
- `web/build.py`

## Checks performed
`TZ=UTC node tests/research-preprocess.test.cjs` passed; JavaScript syntax checked; Python build-page rendering checked. Full dependency build, actual browser/Pyodide execution, redaction export, network inspection, Safari/Chrome performance and user data were not tested in this environment. No participant data was accessed.
