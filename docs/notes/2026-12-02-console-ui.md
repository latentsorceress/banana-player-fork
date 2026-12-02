# Console UI: what was built (2026-12-02)

The spec is `docs/redesign/console-ui/` (README + `preview.html`). Console UI is the default layout; Normal is the
rail, unchanged. Every behaviour change is gated on `Ui::consoleUi()`.

## Where the code lives

- **The switch:** `Settings::consoleUi` ("layout", row under Theme) and `Settings::layoutAsked` ("layout-asked", no
  row). `lay::setConsoleLayout()` / `lay::consoleLayout()` (kitlayout) is the one global every page's rect follows:
  `lay::shell()` starts at 0 instead of `RAIL_W`. main sets it at start and in the loop (beside the theme check), then
  calls `Ui::layoutChanged` (Menu → Home in Normal; Home → the menu in Console UI). `Ui::consoleUi()` reads it.
- **The main menu:** `Page::Menu`, `Ui::MainMenu` (`ui_menu.h/.cpp`): `lay::mainMenu()` / `mainMenuAt` /
  `mainMenuStep`, `Kit::menuTile` (accent fill + lip), the top row is `Kit::continueCard` fed by
  `Home::continueOf` (Now playing / Continue / empty). Its More sheet, its top-panel pane (`Ui::idlePane` asks
  `MainMenu::topPane`), the START way back (`Back`: page, cursor, scroll). `Ui::startMenu` opens it at start.
- **The shell rules:** `ui_shell.cpp`. `Section::About` added; `MainMenu::order()` is the tiles' order and L2 / R2's
  ring in Console UI (`Shell::stepSection`); the section strip (`lay::sectionStrip`, `Shell::drawStrip`,
  `stripPointer`, `stripSig`; drawn by `Ui::renderPage` after the page, so About gets it too). B at a place's top:
  `Shell::toMenu`; the header's back key is `G_GRID` there (`ShellHead::menu`). START: `Ui::press`, before Settings'
  START, only where START opened Settings. About as a place: `Ui::aboutAsPlace`.
- **Recent:** `Home::cardOf` (no Continue card in Console UI) is what Home's layout, keys and touches ask;
  `Home::title()` says Recent.
- **First launch:** `Ui::SetupBox` (`ui_setup.cpp`) replaced `LidAskBox`: `lay::setupStep` / `lay::choiceCard`.
  `Ui::askSetup` from main when `lidAsk || !layoutAsked` (not in scripted runs unless `BP_ASK_LID=1`).
- **Tests:** `testConsoleLayout` (rects, D-pad, strip) and the settings-table checks in `core_test.cpp`.

## Departures from the mockup (today's app wins)

- The top row is the Continue card's size (108 tall, `lay::continueCard`), not 86; the tiles are 144/145 × 128,
  not 137.
- The top panel on the menu is today's Preview pane (label, the tile's name, a sentence, its live line), not the
  52-unit "Section hero" with peek rows. The first launch's top panel does not draw the chosen layout small.
- The strip has no 120 ms slide-in. Recent keeps today's Home body (filters and cards) under its new title.
- Items 2 and 3 of the brief landed in one commit: the menu and the shell's rules share `Section::About`,
  `ShellHead` and `openSection`, and neither builds alone.

## Themes (brief item 7)

Nothing to change: the Preview pane and the idle top screen already draw in the theme's BG/SURFACE/TEXT/ACCENT
(`previewpane.cpp`, `Player::showIdle`), so Light and Sakura already get a light top panel on the menu. The `TOP_*`
tokens are only the cards over pictures (volume, notes) and the reader's undecoded page, which stay dark as the spec
asks. Every new piece (tiles, strip, setup cards) uses the theme's tokens.

## Unsure / not checked

- Nothing ran on the handheld: KMSDRM's first frames on the setup screen, the real panel's touch on the strip and
  the 44-wide strip cells, and how the grid reads at arm's length.
- START from a page where it opened Settings is the only way to the menu with a way back; Manga's pages, readers,
  Search and forms keep their own START, as today.
- A menu opened from the player and then a tile chosen leaves `onPlayer` as Normal's START → Settings → rail did.
