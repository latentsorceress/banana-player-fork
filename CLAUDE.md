# CLAUDE.md

Banana Player: a video and music player for BananaOS (github.com/JorreFog/BananaLinux) on the Anbernic RG DS / RG DS
Plus (RK3568, aarch64, two 4:3 panels, the bottom one touch). C++17, libmpv, SDL2, SDL2_ttf, zlib; a web dashboard
served by the handheld (`src/web/` + `web/`).

**Read only what your part needs.** This file is the map; grep the long docs for your part, don't read them whole:
`docs/architecture.md` (each part, the rules in full), `docs/design/session.md` (read before touching Session),
`docs/bananaos.md` (OS constraints), `docs/workflow.md` (harness, tests, bundle, releases), `FEATURES.md` (every
feature, control and setting; a new one gets its entry), `DEVELOPMENT.md`, `docs/notes/` (one note per investigation;
an agent finishing one adds a note). `src/ui.h` is large: grep it, and work in the area's own `ui_*.h`.

**Branch:** live code is `redesign-impl`; a release pushes it to `main` (`git push origin redesign-impl:main`).

## Commands

```sh
cmake -S . -B build && cmake --build build -j       # desktop build (macOS: brew mpv sdl2 sdl2_ttf cmake pkg-config)
./build/core-test                                    # all unit tests incl. the Session fuzz (no filter)
./build/banana-player [FILE|FOLDER] [--state-dir D] [--press STEPS]   # two windows = the two panels
BP_WEB_FORCE=1 BP_WEB_PIN=ACDE BP_WEB_PORT=8093 BP_BROWSE=lib ./build/banana-player --state-dir D   # with the dashboard
packaging/build-bundle.sh [--quick|--clean]          # aarch64 bundle (Docker); --quick: no zip
tools/push-handheld.sh root@<ip>                     # changed files onto the handheld, clean quit, folder swap
tools/web-smoke.sh                                   # the dashboard's API end to end (needs a player as above)
tools/make-sprite.py                                 # web/sprite.svg from the G_* glyphs in src/ui_glyphs.h
```

- `--press` steps (buttons, `tap:X:Y`, `rows`, `prop:NAME`, `set:KEY=VALUE`, `shot:NAME` with `BP_SHOTS`…) and the
  `BP_*` variables: `docs/workflow.md`. A fresh state dir asks the first-launch layout question: put
  `layout-asked = yes` in its `settings.conf` to skip it. Headless Chrome drives the dashboard (`?debug`); launch it muted.
- **Test budget:** every change: build, `core-test`, one check aimed at it. Before a release: `tools/web-smoke.sh`.
  The owner finds the real bugs on the handheld and in Safari; no long suites unless asked. A bug `log.txt` can't
  pin: add logging that would.
- **Linux-only code** (`touch.*`, `sleepwatch.*`, `volumekey.*`, `levelwatch.*`, `panel.*`): the arm64 Docker check.
- **Releasing:** `docs/workflow.md` (bump `CMakeLists.txt` + README links, bundle, `.sha256`, `gh release`, mark the
  previous superseded). Versions compare numerically (0.9.10 > 0.9.9).

## Where things live

- `src/main.cpp`: SDL, both windows, the loop. `src/topscreen.*`: the top panel (readers' pages, mpv's frame under
  them, the screen-off/dim rule, screenshots). `src/player.cpp`: libmpv, playlist, settings, graphs, overlays.
  `bpcore` = code with no window (tests in `tests/core_test.cpp`): keep window/mpv-handle code out of it.
- **Session** (`session.*`, bpcore): the one playback state, pure reducer `apply()` (invariants I1–I13 + fuzz);
  `session_host.*` runs its effects on mpv. Every play/step/stop/output/track/shuffle/loop change goes through it,
  from the handheld or a page (`/api/intent`).
- **Ui** (`src/ui.h` over `ui_*.cpp`; shared names `ui_internal.h`, glyphs `ui_glyphs.h`): the bottom panel, one area
  per header: `ui_browse.h` (Files, Network; `ui_fileops.cpp`, `ui_forms.cpp`), `ui_playlists.h`, `ui_home.h`,
  `ui_music.h`, `ui_videos.h`, `ui_books.h` (+ `ui_catalogs.h`), `ui_search.h`, `ui_settings.h`, `ui_docs.h`,
  `ui_manga.h` (+ `ui_ext.cpp`), `ui_reader.h` (the page reader Docs and Manga share), `ui_player.h`, `ui_sound.h`,
  `ui_web.h`, `ui_sleep.h`, `ui_mediaart.h`. Dialogs and sheets: `ui_overlay.cpp`, `ui_more.cpp`.
- **Layout** (docs/redesign/; docs/notes/2026-11-16-redesign-kit.md): rects `kitlayout.*` (bpcore, `lay::`),
  components `ui_kit.h` (`Ui::Kit`). The frame around a section's page is `ui_shell.h` (header, rail, hints).
  **Console UI** (the default; docs/notes/2026-12-02-console-ui.md): no rail, `lay::consoleLayout()` moves every
  rect; the main menu `ui_menu.h`, L2/R2's section strip in `ui_shell.cpp`, the first launch `ui_setup.cpp`. **Normal**
  keeps the rail. Every page works in both.
- **Smooth scrolling** (docs/notes/2026-11-21-smooth-scroll.md): `scroller.*` (bpcore) and `ui_smoothlist.*` (rows
  cached as textures by key; most lists use it).
- **Web:** `src/web/` (server, API, probe, subs, remux), `web/app.js` + `web/js/*.js` (ES modules, no build),
  `web/style.css` (copies `src/theme.h` by hand), embedded by `cmake/EmbedWeb.cmake`.
- **Books:** `pagebook.*` (CBZ, CBR, PDF via pdfium, comic EPUB), `epub.*`, `textdoc.*`, `textsource.*`,
  `textreader.*` (text on the top panel). **Manga:** `manga*.*` (store, sources, workers), `reader.*` (top panel).
- **Network:** `net*.cpp`, `netstore`, `networker`, `netstream`, `discovery`. **Updater:** `updater.*`, `update.cpp`.
  **Durations:** `durations.*`, `durprobe.*`, `durworker.*`.
- **Native visualizers** (no mpv graph; graphs are the network fallback): `viznative.*` (bpcore), `viztap.*` (the
  second decode on `audio-pts`), `topviz.cpp` (the top panel's GL).

## Hard rules (full text and reasons: docs/architecture.md)

- **mpv:** never wait for mpv on the main thread while a file opens (async `prop()`/commands; tracks, tags, chapters
  by `observe_property`). A file's `start`/`aid`/`sid` go as `loadfile` options. Choose a track again by its id
  (`songAid()`), never "auto". Lua scripts stay off. Photos play in their own mpv (`photos`, no sound).
- **Music graphs** (`lavfi-complex`): clear before `aid`/`sid`; still inputs are single frames, never `loop=-1`; each
  branch starts with `aformat=sample_rates=44100|48000`, ≤30 fps (`viz_*.cpp` written at 60, drawn at
  `visualizer-fps` by `vizAtFps`: time in `n`, `rate=60`, `lagfun`, `tmix` only); no per-frame conversions; time new
  graphs. 8-bit `lut`/`lut2` are written `bplut=`/`bplut2=` (`src/vizcache.h`). EQ/effect is one `af` (`syncEq`).
- **Ui:** redraws only when `signature()` changes (new drawing state goes in it; motion also in `Ui::animating()`).
  A dialog or sheet is a `Ui::Overlay` (docs/notes/overlay-stack.md), not a flag. An area's state goes in its own
  struct and header (docs/notes/ui-areas.md), not `ui.h`. 640×480 units; colours/radii from `theme.h`; path checks via
  `pseudoDir()`. Screens draw with `Ui::Kit` on `lay::` rects, which touches test too.
- **Settings:** a member in `Settings` + one entry in `settingDefs()` (docs/notes/settings-table.md).
- **Threads:** background threads never touch `Player`/`Ui`; they push SDL user events. Never block on a server in a
  destructor; the Updater and `WebServer` are never destroyed.
- **Memory:** glibc's mmap threshold stays pinned (`mallopt` in `main`); memory is judged on glibc
  (`tools/leak-loop`), not the Mac's allocator.
- **Session:** `apply()` stays pure (randomness and time come in on the intent); new state gets an invariant + a named
  test. One output (`pref`), moved only by an explicit choice. Shuffle and Loop are lasting; a list is never shown
  shuffled. Leaving the player is not stopping; Stop stops everywhere. Edits to the playing playlist go through
  `plTellPlayer` → `SessionHost::playlistEdited`.
- **Browser output:** a file the browser can't play is asked about when picked and skipped by Next/Previous/an end.
  Under a Direct Stream the page's clock is `bPos()`, never `currentTime`.
- **Web security:** private addresses only, IP-literal Host, `X-BP` + Origin on non-GET, session cookie on `/api/*`,
  paths through `resolveVirtual`, the deny list (state dir, `/data/home`, `/data/banana`, `/data/store`). Server
  threads reach the player only through `WebServer::call`. A playlist is named by its file name, never its path.
- **Playlists:** Liked is built in (only the heart adds to it). **Network:** `bpnet://<server-id>/<path>`, never
  credentials; passwords sealed by `secret.*`.
- **Fonts:** SDL_ttf has no fallback (`Ui::runs()`); libass uses only the bundle's fonts.
- **Style:** tabs; comments say why. Screenshots and promo use Blender's *Big Buck Bunny* (CC BY 3.0) and generated
  media only, never copyrighted material or the owner's files. Public text never compares to other apps by name.

## BananaOS (full list: docs/bananaos.md)

Volume only through `/usr/libexec/banana/volume`, brightness only through sysfs + `/data/banana/backlight`; pause on
`SW_LID` and `SIGCONT`; the bottom touchscreen is found by its sysfs path; decoding is software only; KMSDRM drops the
first frames, so both panels are redrawn after start and wake; bundled vs system libraries as listed there.
