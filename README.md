# Cooltrane

A small, offline-first yoga app. Build a session, run it with a timer, pictures and spoken names, and look back at past sessions.
The app and the public sessions live here. Personal sessions and history stay on the device, or in a private repository you connect under Menu, Connections.

| Path | What it is |
|---|---|
| `positions/<id>/` | One position: `position.json`, pictures (`1.svg`, `2.svg`), spoken name (`name.mp3`) |
| `positions/index.json`, `positions/audio.json` | Built from the folders, loaded by the app |
| `sessions/<id>.json` | One session with everything it needs: texts, pictures, sound |
| `sessions/index.json` | The list the app shows |
| `plan.js` | The timing rules |
| `builder.js`, `check.js` | The prep space with drag and drop, and the hints it shows |
| `import.js` | Reads trainings exported from Polar Flow (TCX, CSV, GPX) |
| `bike.js`, `bikedata.js` | The Bike tab: connects to an indoor bike over Bluetooth (FTMS, cycling power, speed and cadence) and shows its values |
| `settings.js`, `connections.js` | Menu screens: your own values and sound; known Bluetooth devices and the private repository |
| `ride.js`, `rides.js`, `chart.js` | Adds up a recorded ride; its summary and the comparison of rides; the curves |
| `tools/` | Sources and scripts |

**Timing.** Warm-up 5 to 10 minutes, longer before a stronger session. Exercise at least 10 minutes. Rest block always 20 minutes. Low energy means longer transitions and shorter strength holds, high energy the reverse.

**Time and intensity.** Before a session you answer two questions on a scale of 1 to 5. `rules.js` turns the answers into minutes per block and picks positions, without AI or network; `adapt.js` is the prompt and explains the result. To tune the rules, tap the version number at the bottom of Personal settings, or add `#console` to the address. Changes stay on that device; use "Copy table" to turn them into new defaults in `RULES`. Check with `node tests/rules.mjs` (`-v` lists examples).

**Add a position.** Describe it in `tools/positions-src.mjs`, draw it in `tools/poses.mjs`, run `node tools/build.mjs positions`, `python tools/voice.py <model folder>`, then `node tools/build.mjs`.

**Add a session.** Add it to `tools/sessions-src.mjs` and run `node tools/build.mjs`.

**Bike.** Needs a browser with Web Bluetooth: Bluefy on iPhone and iPad, Chrome on Android and computers. `#bike` opens the tab directly. The cockpit has one tile per value with its last two minutes; a heart rate sensor (service 180D, such as Polar OH1) is a second, independent connection. The tab never touches sound, so a film keeps the headphones. Rides are saved in the history with one point every 5 seconds and sync like sessions. Check with `node tests/ride.mjs`, `node tests/bikedata.mjs` and `node tests/bike.mjs`, which use a simulated bike.

**Known devices.** A bike or sensor that has connected is remembered on the device (`yoga.devices`) and gets its own Connect button; nothing connects by itself. The button asks the browser for the known device (`getDevices`, in Bluefy since 3.2) and opens the list of devices only when the browser does not hand it out.

**Navigation.** The bottom bar is laid out for four entries and shows three: Yoga, Bike and Menu.

**Training.** `training.js` holds the guided sessions as steps in percent of threshold power, the advice and the heart rate zones; `coach.js` shows them. Weight, highest heart rate, threshold power and the learned link between resistance and power stay on the device and never belong in this repository. Check with `node tests/training.mjs`.

**Release.** Change the version in `version.js`, `sw.js` and `index.html` (`boot.js?v=`) to the same value. A new script also belongs in `FILES` in `sw.js` and `boot.js`; `node tests/release.mjs` checks both.

Tags for body areas and cautions list their sources in each `position.json`; `ownJudgement` marks tags without one. Not medical advice. Voice: Kokoro-82M (Apache-2.0).
