# Shared format for work on `next`

Branch from `next`, open pull requests against `next`. `main` is the live app.

## Position (`positions/index.json` → `positions[id]`, sources in `tools/positions-src.mjs`)

| Field | Values |
|---|---|
| `posture` | where the body is at the start: `stand` `fold` `lunge` `hands` `fours` `prone` `sit` `supine` |
| `ends` | only if it ends somewhere else, same values |
| `effort` | 1 restful, 2 gentle, 3 moderate, 4 strong, 5 very strong (plank) |
| `spine` | `neutral` `back` `forward` `side` `twist` |
| `deep` | `true` for a deep backbend or deep forward fold |
| `easier`, `harder` | id of a replacement one step down or up, or `null` |
| `kind` | `strength` `stretch` `mobility` `rest` |
| `helps`, `avoid` | keys of `AREAS` and `CAUTIONS` in `ui.js` |
| `blocks` | where the catalogue offers it: `warmup` `practice` `close` |
| `sided`, `shows` | done on both sides; which side the picture shows |
| `images` | 1 picture, or 2 that alternate every 4 seconds (movement) |

`posture`, `effort`, `spine`, `deep`, `easier`, `harder` are set in the table `F` and are our own judgement. Every other tag needs a source or a place in `own`.

Show a position's name with `nameOf(p)` from `ui.js`, never `p.name`: people can rename positions. `spoken(p)` is what the player says. The document fires `names` after a change, so lists can redraw.

## Transition: `transition(from, to, fromSide, toSide)` in `body.js`

Returns `{steps, natural, awkward, seconds, via}`. Natural = 0 seconds, everything else = 5, never more. Nobody else decides this. `from = null` for the first position.

## Session

`{format:'yoga-session', id, name, note, minutes, energy, blocks:[{type:'warmup'|'practice'|'close', items:[{position, seconds}]}], positions:{…}}`. `seconds` is a proportion, not a promise: `plan.js` decides the real time. Unknown extra fields must be kept.

## Plan: `plan(session, minutes, energy, tune)` in `plan.js`

Returns `{total, blocks:[{type, title, seconds, rounds, steps:[{position, side, round, transition, hold}]}]}`. `transition: 0` is allowed, the player handles it. Keep this return shape.

`tune` (optional, from `rules.js`): `{warm, rest}` seconds for these blocks, `{strength}` multiplier for strength holds, `{strongMax, softMax}` longest holds in seconds. A block with `sets:{rounds, hold}` gets exactly those holds and rounds and is never stretched.

## Files

| File | Holds | Changed by |
|---|---|---|
| `tools/positions-src.mjs`, `tools/poses.mjs`, `positions/` | catalogue | positions thread |
| `build.js`, new `check.js` | builder, warnings | builder thread |
| `session.js`, `settings.js`, new `rules.js`, console | timing, start prompt, console | timing thread |
| `plan.js`, `body.js`, `warmup.js`, `player.js`, `tools/sessions-src.mjs`, `sessions/`, `app.js`, `ui.js`, `sw.js` | shared parts, presets, player | integration thread |

`style.css`: add rules at the end under a comment with your part's name. New files: name them in the pull request, the integration thread adds them to `sw.js` and sets `VERSION`. `warmup.js` will export `suggestWarmup(practiceItems, catalogue)` → `[{position, seconds}]`.
Text in the app is English, in short full sentences. No `alert`/`confirm`. Works at 320 px width, dark mode, by touch and keyboard.
Tests: `python3 -m http.server 8123` in the root, then `node tests/app.mjs [main|sync|offline|dark]` and `node tests/import.mjs`. They need Playwright.
