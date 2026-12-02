# Console UI (proposal, not built)

(Formerly called Big Picture in this doc; the folder keeps that name.)

A second layout for the handheld: the app opens on a full-screen **main menu**, and every screen drops the Section rail
and uses the panel's full width. It is the **default**; the layout with the rail stays, and is called **Normal**.

Owner's decisions, 2026-12-02:

- The name is **Console UI**; the other layout is **Normal**. Console UI is the default.
- First launch asks the layout, then what closing the lid does. No skip: a choice is required on each.
- Home becomes **Recent**; the Continue card lives in the main menu's top row. The app opens on the main menu.
- The tiles, in order: **Recent, Files, Music, Videos, Books, Extensions, Settings, About**.
- **L2 / R2 change the place, L / R change the tab** of the open place. START is the main menu.
- The accent fill as focus is used **only on the main menu**, and follows the theme's accent.
- **The top panel follows the theme** in Console UI. Themes are unchanged and work in both layouts.

Files here:

- `preview.html`: the clickable mockup (open it in a browser). One file, nothing to build. Both panels, keys mapped to
  the handheld's buttons, touch on the bottom panel, a screen list, and switches for what plays, an empty library,
  long and CJK names, the layout (Console UI / Normal) and the **theme: the app's fourteen**, as swatches. A
  **First launch** group in the screen list holds the two setup steps, the one-step variant for someone updating,
  and **Restart first launch**.
  A state can be linked: `preview.html#screen=music&tab=3&play=music&theme=sakura&names=long`
  (screens: `menu recent files folder music videos books ext manga about web settings group player setup1 setup2
  setupu`; also `lib=empty`, `bp=0`, `foc=N`, `keys=DOWN,RIGHT,A` to replay presses, `shot=1` for the device alone).
- Mock content is made up; pictures are generated in CSS. It reuses the redesign's tokens, type and key caps
  (`../src/style.css`, `../src/kit.js`); the themes are `src/theme.cpp`'s table, with `theme.h`'s edge and lip rules.

## The decisions

1. **The main menu is the root, and its first row is what you most likely want.** The bottom panel has three bands:
   a header (name, status, More), one wide **top row** (Now playing while something plays; Continue when something
   can be resumed; "Nothing played yet · Open Files" on an empty library), and a **4 × 2 grid of place tiles**:
   Recent, Files, Music, Videos · Books, Extensions, Settings, About. Each tile says what is in it ("214 songs · 5
   lists"). The cursor starts on the top row, so launch → **A** resumes: one press from opening the app to watching.
   A grid, not a carousel: all eight places show at once, any is at most four presses or one tap away. Always eight:
   no tile comes and goes with an extension, so the grid never changes shape.
2. **The top panel shows the focused entry large, and never covers what plays.** Nothing playing: the top row shows
   the Continue picture with its title and bar; a tile shows the place's name at 52, a sentence, and a live peek of
   what is in it. Something playing: the video or the song's display stays exactly as it is.
3. **Home becomes Recent.** The Continue card is the menu's top row; what is left of Home (the filters and the
   cards) is the place Recent. In Normal the same page is still Home.
4. **Music, Videos and Books are library views**: everything of that kind on the cards, however the folders are
   arranged. Files stays the place for folders.
   - **Music:** tabs Songs / Albums / Artists / Playlists. Songs are rows (title, artist · album, length), Albums are
     cards with their art, Artists are rows.
   - **Videos:** tabs All / Folders. All is cards with a picture and how far you got, unfinished first. A folder
     opens in Files.
   - **Books:** tabs All / Reading / Comics, covers six to a row.
5. **Where the places that lost their tile went** (my placements; each can be overruled, see Open questions):
   - **Playlists → Music's fourth tab**, Liked first. A playlist is mostly music, and Music is where one looks.
   - **Network → Files' second tab** (Cards / Network). A server is a source of folders, like a card; it is also
     where Files' tabs already are today (L / R).
   - **Manga → Extensions**, as in today's app. Its row warns "Stops the video" and asks before it does.
   - **Web dashboard → no tile.** Its switch stays in Quick settings (F) with a way to its QR and PIN page; the
     menu's More sheet and About's second row open the same page.
6. **About is a small page**, not a dead end: the version and whether it is current (A checks now), the Web
   dashboard's address, licences and credits (shown on the top panel), and the support line that Settings › About
   has today. In Normal it is Settings › About.
7. **B walks back, START jumps.** B at a place's top goes to the main menu, the cursor on that place's tile.
   **START from anywhere is the main menu**, what plays keeps playing; on the menu, START or B goes back to where
   START was pressed. With nowhere to go back to, B asks to quit (Cancel first). The hint bar says which:
   "B Back" or "B Quit".
8. **L2 / R2 step the places, L / R step the tabs.** L2 / R2 go to the previous or next of the eight places
   (wrapping), from any depth. The rail that showed where you are is gone, so a **section strip** (the eight places
   as icons along the header, the open one with its name) shows for 1.5 s, then gives the header back. L / R step
   the tabs of the open place, without wrapping: Recent's All / Videos / Music / Books, Files' Cards / Network,
   Music's four, Videos' two, Books' three, and inside Settings the groups. The tab row sits under the header with
   the L and R caps at its ends, only on screens that have tabs. On the player L / R stay previous / next.
   **Normal uses the same keys** (the owner: L1 / R1 switch Files' tabs today, so L / R are tabs in both layouts).
   The one clash found: Settings' groups are on L2 / R2 today; they move to L / R with every other tab.
9. **Settings is a place**, the seventh tile; START no longer opens it directly in Console UI. Quick settings stay
   on F everywhere.
10. **Now playing.** On the menu it is the top row (its play mark pauses, A or SELECT opens the player). Inside a
    place it is today's mini bar, wider. SELECT is the player from anywhere, unchanged.
11. **The accent fill is the main menu's focus, and only there.** The focused tile takes the theme's ACCENT as its
    fill, ON_ACCENT ink and a lip (the rail's active cell, large); on the top row the Resume / Player key takes the
    fill. So on the menu the filled thing is what A acts on. Every other screen keeps the kit's Focus rule (an
    accent edge). It is drawn from the theme's tokens, so it is yellow in Yellow, blue in Midnight blue, plum in
    Sakura, brown in Light: the swatches in the mockup show each.
12. **The top panel follows the theme** in Console UI: the hero, the previews, the help and the first-launch
    pictures use the theme's BG, SURFACE, TEXT and ACCENT, so Sakura and Light get a light top panel. A video frame
    and album art stay as they are; text over a picture (the Continue hero) keeps a dark scrim and light ink,
    with the accent of the dark theme the light one borrows today (`top` in `theme.cpp`); the song display stays
    dark, as mpv draws it; a note over a playing video stays a dark card. **This changes today's app**, where
    `theme.h`'s `TOP_*` keep the top panel dark in every theme: it needs an engineering look (which top-panel
    drawings are ASS over mpv and which could take the theme, and the reader's own "Match theme" rule).
13. **Switching.** Settings › Power & screens › **Console UI** (a switch, under Theme; its value reads **Console UI**
    or **Normal**). It applies at once; the top panel draws the two layouts side by side, and a note says "Console UI
    is on · START opens the main menu from anywhere" or "Normal is on · L and R step the sections". Quick ways: the
    menu's More sheet has **Back to Normal**; in Normal, Home's More sheet has **Console UI**.
14. **Inner screens gain 78 units.** Files: names are cut at about 50 characters instead of 42. Cards (Recent,
    Videos, Albums): four across at 146 × 148. Covers: six a row instead of five. Settings: group tiles 300 wide.
    At a place's top the header's back key draws a grid (the main menu) instead of an arrow.
15. **First launch: two steps that read as one welcome.** Both are the same screen shape: a header ("Welcome to
    Banana Player", step dots, "1 of 2"), a question, two large choice cards side by side, a line saying what comes
    next, the hint bar. The cursor is the choice (a radio in each card), so there is no separate Next key.
    - **Step 1, Layout:** Console UI (preselected, a "Recommended" pill) or Normal, each with a small drawing. The
      choice is applied as the cursor moves, and the top panel shows the real bottom screen in that layout, small,
      in the current theme. **A** or a tap on a card chooses and goes on. There is **no skip**: B does nothing here.
    - **Step 2, the lid:** today's `Ui::LidAskBox` restyled, its words kept: "When you close the lid", **Pause**
      (first, preselected: "Playback pauses and the handheld sleeps, as usual.") and **Keep playing** ("The sound
      goes on with the lid shut. Then the power key pauses and plays, and holding a volume key skips."), and "Change
      it any time in Settings › Power & screens." One change from today: **B goes back to step 1** (and the ‹ key)
      instead of choosing Pause. Pause is still what A gives without moving.
    - Then the main menu (Home in Normal), with a note on the top panel naming both answers.
    - A choice is required on each: no skip, no "Not now"; a default is preselected, so one press of A answers.
      START / F / SELECT do nothing here, and a quit (F + START) before answering asks again next start.
16. **Someone updating is asked one thing, once.** A settings file that already has the lid's answer skips step 2:
    one screen, "New: Console UI", no dots, Console UI preselected, no skip: A (or a tap) chooses.

## Controls (Console UI)

| Key | Main menu | A place's top | Deeper (a folder, a group, Manga) | Player |
|---|---|---|---|---|
| **A** | Resume / Player (top row); open the tile | Open, play | Open, play | Pause / play |
| **B** | Back to where START was pressed; else asks to quit | Main menu, on this place's tile | Up one | Back to where it was opened from |
| **START** | Back to where it was pressed | Main menu | Main menu | Main menu (keeps playing) |
| **SELECT** | The player, while something plays | same | same; in select mode, Select all | View |
| **X** | More: Quick settings, Web dashboard, Back to Normal, Quit | More | More | More |
| **Y** | (nothing) | The item's menu / Select | same | List |
| **L / R** | (nothing) | Previous / next **tab** (no wrap) | In Settings: previous / next group | Previous / next file |
| **L2 / R2** | (nothing) | Previous / next **place**, the strip shows | same | as today |
| **D-pad** | Up / Down between the top row and the grid (Down returns to the column left); Left / Right along | Move; Left / Right page a list | same | as today |
| **F** | Quick settings | same | same | same |
| **Touch** | Tap a tile or the top row; its play mark pauses; ⋯ = More | Tap rows, cards and tabs; the grid key = main menu; mini bar as today | ‹ = up | as today |

Normal has the same L / R (tabs) and L2 / R2 (sections); it keeps START Settings and B at a section's top to Home.

Hint bars (at most six, A B X Y first):

- Main menu: `A Resume|Player|Open Files|Open` · `B Quit|Back` · `X More` · `SELECT Player` (playing, off the top row) · `START Back` (when there is somewhere) · `F Quick`
- A place's top with tabs (Recent, Files, Music, Videos, Books): `A Open|Play|Resume` · `B Main menu` · `X More` · `Y Menu` · `L R Tab` · `L2 R2 Section`
- A place's top without tabs (Extensions, About, Settings): `A Open` · `B Main menu` · `L2 R2 Section` (· `F Quick`)
- Deeper: `A Play` · `B Up` · `X More` · `Y Select` · `L2 R2 Section` · `START Main menu`
- A Settings group: `◀ ▶ Change` (or `A Turn on / off`) · `B Back` · `L R Group` · `L2 R2 Section` · `START Main menu` · `F Quick`
- Player: today's, with `START Main menu`
- First launch, step 1: `A Choose` · `◀ ▶ Change`; step 2: `A Choose` · `B Back` · `◀ ▶ Change`; updating: `A Choose` · `◀ ▶ Change`

First launch keys:

| Key | Step 1, Layout | Step 2, the lid | Updating (layout only) |
|---|---|---|---|
| **◀ / ▶** (or ▲ / ▼) | Console UI / Normal, applied at once | Pause / Keep playing | Console UI / Normal |
| **A** | Choose, go to step 2 | Choose, finish | Choose, finish |
| **B** | nothing (no skip) | Back to step 1 | nothing (no skip) |
| **Touch** | Tap a card = choose and go on | Tap a card = choose and finish; ‹ = B | Tap a card = choose |
| START, SELECT, X, Y, L, R, L2, R2, F | nothing | nothing | nothing |

## Edge cases (each is a switch in the mockup)

- **Playing a video:** the top panel is the video on every screen; the menu's top row is Now playing; Extensions'
  Manga row warns.
- **Playing a song:** the same, with the song's display on top; its row in Songs and Liked's row carry "Playing".
- **Nothing playing, something to continue:** the top row is Continue; the top panel previews the focus.
- **Empty library:** the top row is "Nothing played yet · Open Files"; the top panel lists the three ways to add
  files; tiles say "Nothing yet", "No songs yet", "None on"; Recent, Music, Videos and Books are the kit's Empty
  state with one key to Files; Files' Network tab offers Add connection and Find on the network.
- **Long and CJK names:** one line everywhere; a file name is cut in its middle and keeps its ending, a title at its
  end; Japanese, Hangul and right-to-left names sit in the same row (the row never flips). The Continue hero drops
  from 40 to 31 units for a title over 16 characters. Needs `Ui::runs()` for the fallback fonts, as lists do today.
- **Themes:** all fourteen, in both layouts and in the first-launch steps. In Console UI both panels take the theme;
  in Normal the top panel is as today (dark).

## New and changed components

In `components.md`'s format. Sizes are the mockup's CSS, in 640 × 480 units; none was tried on the handheld.

### Menu tile (new)

- **Used:** the main menu (8)
- **Anatomy and states:** 144 or 145 × 137 in a 4 × 2 grid, 16 from the sides, 10 apart, from 156 down. SURFACE, 2-unit edge, radius 14, padding 14. Icon 40 top left; name Pixelify 21 and a live summary Inter 12.5 dim (one line, cut with "…") at the foot. Focused: ACCENT fill, ON_ACCENT ink, a 4-unit lip in the accent 30% darker; the summary at 74%. This fill is the menu's only; no other screen uses it for focus.
- **Inputs:** icon, name, summary, focused
- **Keys and touch:** D-pad moves in two dimensions (no wrap); Up from the first row reaches the top row; A or a tap opens.
- **Code:** New. Rects from a `lay::` grid function (kitlayout) that drawing and touch both ask; the fill is `Kit`'s accent box, from `theme::ACCENT` / `ON_ACCENT` / `lipOf`.

### Top row: Now playing / Continue (exists, needs a variant)

- **Used:** the main menu
- **Anatomy and states:** 608 × 86 at 16, 60; SURFACE, 2-unit edge, radius 14. Continue: picture 100 × 64 with a kind pill, a label in capitals, title Pixelify 21 (one line), note Inter 12.5, a 4-unit bar, one key 122 × 54 (Resume). Now playing: a play mark 56 × 54 first, the playing bars beside the label, the key reads Player with the SELECT cap. Empty library: a 64 tile with a folder, "Nothing played yet", one sentence, the key Open Files. Focused: BUTTON fill, accent edge, the title accent, and its key takes the accent fill.
- **Inputs:** state (playing / continue / empty), picture, title, note, share, focused
- **Keys and touch:** A (or a tap): resume, the player, or Files. Tap the play mark: play / pause. Hold: its More sheet, as the mini bar.
- **Code:** The Continue card of Home (`ui_home.h`) and `drawMiniBar`, as one component with three states.

### Section strip (new)

- **Used:** every place's pages in Console UI, for 1.5 s after L2 or R2
- **Anatomy and states:** Over the header, 54 tall, BG with a rule under it: the L2 cap, a 40-tall cell per place (icon 18, TRACK fill, at least 44 wide), the R2 cap, centred, 5 apart. The open one: accent fill, on-accent ink, lip, and its name Pixelify 14 beside the icon. It slides in 10 units in 120 ms and leaves without animation.
- **Inputs:** the eight places, the open one
- **Keys and touch:** L2 / R2 step (wrapping) and restart its 1.5 s; a tap on a cell opens that place. Never focused by the D-pad.
- **Code:** New; the rail's items (`Kit::RailItem`) drawn in a row. Its visibility and the time it leaves go in `signature()`.

### Tabs (exists, needs a variant)

- **Used:** Recent, Files, Music, Videos, Books (and Settings' groups)
- **Anatomy and states:** `components.md`'s filter chips as a row under the header: 40 tall, radius 9, 6 apart, a count after each label; the L cap before the first and the R cap after the last. Changing tab puts the cursor on the first item.
- **Keys and touch:** L / R step, no wrap; tap a tab.
- **Code:** `browseTab` is Files' today; one strip for every place, its stepping keys chosen by the layout.

### Section hero (new; a third Preview pane layout)

- **Used:** the top panel, a tile focused on the main menu, nothing playing
- **Anatomy and states:** On the theme's BG. Brand mark top left. The place's name Pixelify 52 at 36, 76; a sentence Inter 15.5 (at most 400 wide); from 226 down, up to three peek rows 44 tall (SURFACE, RULE edge; lead 40 × 30, name Pixelify 16, note Inter 12.5 dim; 45% when off or offline) or three covers 84 × 118; the place's icon 250, accent at 13%, bottom right; a key line at the foot. A picture only when one already exists.
- **Inputs:** icon, name, sentence, rows or covers, key line
- **Keys and touch:** None: it follows the cursor.
- **Code:** With the Preview pane (`components.md`); the rows come from what each area already knows.

### Card (Recent card, needs a variant)

- **Used:** Recent, Videos, Music's Albums
- **Anatomy and states:** 146 × 148, radius 12, four across, 8 apart: a picture 84 tall with an optional kind mark, title 15, note 12, a 3-unit progress line. One row of 140 while the mini bar shows. Focused: accent edge, the title accent.
- **Code:** Home's Recent card, larger.

### Header (exists, needs a variant)

- **Anatomy and states:** As today, from 16 instead of the rail's edge. At a place's top in Console UI the back key draws the grid icon (it leads to the main menu); deeper, the arrow. The main menu's header has no back key: the brand tile 30 and the name Pixelify 22.
- **Code:** `Kit`'s header: one more icon for the back key.

### Section page, full width (exists, needs a variant)

- **Anatomy and states:** The page's area starts at 0 instead of 78; body 16 from the sides. Rows, the mini bar and the hint bar stretch. Covers: 90 × 126, six across. Settings tiles: 300 × 58.
- **Code:** `kitlayout`'s page rect takes the layout (rail width 78 or 0); every screen that lays out from it follows. Screens that hard-code 78 need finding.

### Choice card and setup step (new)

- **Used:** first launch (2 steps), the layout question after an update
- **Anatomy and states:** The step: a header 54 (brand tile or a back key 56 × 48, the title Pixelify 22, step dots 8 with the current one 22 wide in accent, "1 of 2" Inter 12.5), the question Pixelify 24 at 18, 62 with a line Inter 13 dim, two cards, a centred line Inter 12.5 at 374 (what comes next), the hint bar. The card: 299 × 236 at 16 and 325, 122 down; SURFACE, 2-unit edge, radius 14; a picture (the layout drawn 180 × 134, or a 72 tile with an icon 36), then a radio 14, the name Pixelify 21 and an optional pill, then one to four lines Inter 12.5 centred. Chosen (= focused): BUTTON fill, accent edge, the name accent, the radio filled.
- **Inputs:** title, step of steps, question, two choices (picture, name, pill, text), the preselected one, what B does
- **Keys and touch:** LEFT / RIGHT (and UP / DOWN) move the choice; A takes it; B goes back a step where there is one (never a skip); a tap on a card takes it.
- **Code:** A `Ui::Overlay` over the whole panel, as `LidAskBox` is today (it replaces that box on a first start); `lidAsk` stays the lid's "not yet answered", and one more setting says the layout has been asked.

### Settings row: Console UI (exists, reuse)

- A switch row in Power & screens, after Theme: one `Settings` member and one `settingDefs()` entry. Its help on the top panel adds the two-layout picture (150 × 112 each, the chosen one with an accent edge).

## Open questions for the owner

Everything asked before is answered (name, default, first run, START, Home → Recent, the tiles, L2 / R2 and L / R,
what it opens on, the focus fill, the top panel's theme). What is left are the placements this revision had to make:

1. **Playlists in Music**, as its fourth tab. A playlist of videos is then found under Music (and still from Recent
   and from the file's own menu). Fine, or should Playlists be a tab of Files, as it is today?
2. **Network in Files**, as its second tab (Cards / Network). The alternative: servers listed under the cards on
   one page, no tabs.
3. **The Web dashboard has no tile.** Quick settings (F), the menu's More sheet and About open its QR and PIN page.
   Enough, or should About's row be more prominent?
4. **What the library views list.** Music: Songs / Albums / Artists need the files' tags read and kept (today's app
   has no library index: an engineering cost, and a first scan). A cheaper first version: Music = every song by
   name, plus Folders and Playlists. Videos: All / Folders, unfinished first. Books: All / Reading / Comics. Should
   network files appear in these views, or cards only (proposed: cards only)?
5. **Normal's places.** Both layouts share one key map (L / R tabs, L2 / R2 places). Does Normal's rail take the same places
   (the mockup draws it that way: Home, Files, Music, Videos, Books, Extensions) or keep today's?
6. **Settings' groups move from L2 / R2 to L / R**, with every other tab. Agreed?

## Not verified

- Nothing was run on the handheld; sizes are the mockup's.
- The top panel in the theme assumes the Preview pane exists there (in `components.md` it is "new") and that the
  top panel's drawings can take the theme (decision 12).
- Whether every shipped screen lays out from one page rect (so the rail's 78 units can be given back in one place)
  was not checked in `src/`.
- That Files' tabs are on L / R today (`browseTab`) is the owner's word; I did not read that code.
