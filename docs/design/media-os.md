# Media in the OS (design spec, 2026-11-29)

Banana Player's behaviour, rebuilt as a part of a handheld OS instead of an app on one. Written for the agent that
builds it. Follow the numbered rules. **MUST** is a rule a check will fail on. **SHOULD** is the default; break it
only with a reason written down.

**Scope:** the playback session, Files (browser, file operations, search, network folders), Music, Videos, Photos
(briefly), Documents (TXT, EPUB, PDF, comic EPUB / CBZ / CBR opened from Files), the Manga reader (§3.6; its build
may be deferred), and music while a game runs.
**Out of scope:** catalogs (OPDS), the updater. The web dashboard is out too: it stays one more output of the same
session (`docs/design/session.md` §4, "Page renderer").

**How to read it.** This file states behaviour and the reasons. It does not list every control:

- `FEATURES.md` stays the catalog of every button, sheet and setting. Each section here names the headings to read.
- `docs/design/session.md` is the session's design. Its invariants (I1–I19) and intents carry over as they are.
- `docs/design/manga.md` is the Manga reader's design (sources, sandbox, storage).
- `docs/architecture.md` has the engine rules (mpv, threads, memory). `docs/bananaos.md` has what BananaOS imposed.

Anything the current app does not do is marked **New for the OS**. Everything else is what ships today.

**This is the baseline, not the target layout.** The OS is for the **TrimUI Brick Pro: one screen**. This spec
describes Banana Player as it behaves on the two-panel Anbernic RG DS, so the agent has a complete, tested baseline.
The agent's job is to redesign that behaviour for a single screen:

- Wherever a rule says "top panel" or "bottom panel", or splits a job between them, keep the *behaviour* (what
  plays, what you can reach, what survives what) and redesign the *placement*.
- The session rules (§1), the area rules that don't depend on screens, and the gaming rules on focus, budget and
  failures carry over as they are.
- Touch-only controls need a button route on the Brick Pro if it has no touch screen.
- Hardware numbers (cores, decoding, budgets in §4.6) are for the RK3568. Measure them again on the Brick Pro.

Baseline hardware described here: Anbernic RG DS / RG DS Plus. RK3568 (four A55 cores, no big cores), software
decoding only, two 4:3 panels of 640×480 units, the bottom one touch, the top one not. One stick (left, clicks as
L3). Buttons A B X Y, L R L2 R2, START, SELECT, F (Menu/Function), volume keys, power key, a lid switch.

---

## 1. The model

### 1.1 One session, owned by the OS

There is one playback session on the handheld. Today the player app's main thread owns it (`SessionHost`). In the
OS a system service owns it. This spec calls that service **`mediad`** (the name is a placeholder).

- **S1 (MUST)** There is exactly one `Session` (session.md §2). Every play, pause, seek, step, stop, track, speed,
  shuffle, loop and output change, from any screen or process, is an intent applied by the one reducer `apply()`.
  No screen keeps a second copy of "what plays".
- **S2 (MUST)** `apply()` stays pure: no clock, no randomness, no I/O inside it. Time and random numbers come in on
  the intent. Reuse `src/session.{h,cpp}` and its tests unchanged (`tests/core_test.cpp`, the named cases and the
  fuzz). A new piece of state gets an invariant and a named test.
- **S3 (MUST)** Invariants I1–I19 (session.md §5) hold after every apply. The ones the OS can most easily break:
  - I1: exactly one output.
  - I2: the handheld makes no sound while the output is elsewhere.
  - I4: an intent applies fully or is rejected with a reason.
  - I6: never stuck. A loaded item plays or reports within 8 s; an item nobody can play ends in `error`, and
    Next/Previous still work.
  - I7: `index == -1` means nothing plays. No photo is ever in the queue.
  - I8: reports are taken only from the current output, for the current `load`.
  - I13: Shuffle's play order is hidden state. The list the user sees is never reordered.
  - I16: the last song of a list with Repeat off stays loaded at 0:00, paused.
  - I17: Previous on a video never restarts it.
- **S4 (MUST)** Effects run in one place, once per pass, after all intents of the pass, coalesced (only the last
  load of a burst runs). The renderer also reconciles against the session each pass, so a lost effect heals itself
  (session.md §3, §4).
- **S5 (MUST)** The session publishes a snapshot on every version change. Clients keep the highest `(boot, v)` they
  have seen and drop anything older. A new `boot` (the service restarted) resets every client's view.

### 1.2 Leaving is not stopping

This is the rule the whole OS is built round. Source: FEATURES.md "Playing while you browse",
`docs/notes/2026-11-10-background-playback.md`.

- **S6 (MUST)** Leaving a screen sends no intent. B, Back, `<`, switching section, opening Files, opening a book,
  opening Settings, closing the media UI, and (New for the OS) launching a game change nothing in the session.
  Playing stays playing. Paused stays paused.
- **S7 (MUST)** Only these end playback:
  1. **Stop** (the player's Stop key, More › Stop, the Now playing key's menu). It clears the item everywhere
     (`index = -1`), on every output.
  2. A **video's** list reaching its end with Repeat off ("Finished").
  3. The playing file deleted, renamed or moved away (`FileGone`).
  4. The cases in §3 and §7 that say "stops" in so many words.
- **S8 (MUST)** Stop keeps the place. The item's position goes to Recent, and Home's Continue card resumes it.
  Stop also keeps `pref` (the preferred output), Shuffle and Loop.
- **S9 (MUST)** A song's list ending does not close anything: the last song stays loaded at 0:00, paused, and Play
  starts it again (I16, session.md §16).
- **S10 (MUST)** The session never starts sound on its own. After a wake, a lid opening, headphones going back in,
  a service restart, a lost output or a game closing, it is paused until the user presses Play.
- **S11 (MUST)** Stop is a guarded intent. One aimed at a state that is gone (a new item loaded since) is rejected,
  not applied to the new item (session.md §3, rule 3).

### 1.3 Lasting settings

- **S12 (MUST)** **Output** is one value. It moves only by an explicit choice (Play on…, a hold of Play to take it
  back). A file the chosen output can't play goes to the handheld for that item only; `pref` stays.
- **S13 (MUST)** **Shuffle** and **Repeat** (Off / All / One) are settings, not per-list state. They hold for every
  folder, playlist and file played next, from any screen, and after a restart. They apply to videos as to songs.
- **S14 (MUST)** Shuffle never reorders a list on screen. Up next, the folder and the playlist keep their order.
  Next goes to a random item not played this round; Previous goes back the way it came (session.md §14).
- **S15 (MUST)** One rule for Previous, everywhere it can be pressed: a song 5 s or more in restarts first; a video
  always goes to the one before; on the first item with nothing to do it is rejected with the note "This is the
  first one" (session.md §17). No screen or key implements its own copy.

### 1.4 What is not in the session

- **S16 (MUST)** Photos never enter the queue. They are shown by a viewer of their own (today a second mpv with no
  sound), over whatever plays (§3.4).
- **S17 (MUST)** Reading is not playback. A book's or a chapter's place, bookmarks and options belong to the reader.
  Opening or closing one sends no session intent, with one exception: a comic or Manga over a video (D6, R24).
- **S18 (MUST)** The sleep timer is the service's, not the session's. It pauses (never stops) and is never saved
  (FEATURES.md "Sleep timer").

---

## 2. The shell: what every screen shares

Source: FEATURES.md "Playing while you browse", "Quick settings". How the sections are reached (navigation, layout)
is not part of this baseline: design it new.

- **U1 (MUST)** Every section page shows what plays in the same three places:
  1. A **Now playing key** always within reach: the art (a video: its film mark), playing bars, a pause mark while
     paused. Its place is kept while nothing plays. Open: the playing screen. Hold: its menu (Now playing,
     Play / Pause, Like, Add to playlist…, Show in folder, Stop). **SELECT** is its button.
  2. The header's three bars left of the clock (dim and still while paused).
  3. A chip on the playing file's row or card: **Playing**, **Paused** or **In browser**.
- **U2 (MUST)** There is no mini player bar at the foot of pages. The one place to play, pause and skip without
  leaving a page is the **Now playing block** at the top of Quick settings (**F**, on every screen).
- **U3 (MUST)** **A** on the playing file's row or card goes back to the playing screen. It never restarts the file.
- **U4 (MUST)** Leaving the playing screen lands where the user was before opening it: the same page, folder,
  cursor and scroll. Stop lands there too. Never on a section the user did not come from.
- **U5 (MUST)** **START** opens Settings from any screen; **F** opens Quick settings from any screen; **L3** is
  Search in lists and Like on the player (Find in a text, Turn in a page reader).
- **U6 (MUST)** The bottom panel redraws only when its drawing state changes. A dialog or sheet is an overlay on a
  stack, not a flag (`docs/notes/overlay-stack.md`).
- **U7 (MUST)** The top panel belongs to one thing at a time. Priority, highest first:
  1. a photo, a book page or a comic page that is open;
  2. a video's picture, while its playing screen shows or nothing in (1) is open;
  3. a song's display (art, visualizer, title lines);
  4. the Preview pane for what the cursor is on.
  Level cards (volume, brightness) and notes draw over any of them.
- **U8 (SHOULD)** Notes are one card, one line (a second dim line allowed), 3 s. Red for a failure. Reuse the
  wording in FEATURES.md; do not write new strings for old events.

---

## 3. The areas

Each area: what it does alone, how it behaves while something plays, the edge cases.

### 3.1 Files

Read: FEATURES.md "Finding something to play" (order, lengths), "In the file list", "Copy, move, rename, delete",
"Search", "Network folders", "Files: Play next".

**On its own**

- **F1 (MUST)** Files' home lists the places: Internal storage, SD card 2 when present, the Videos shortcut. Each
  shows free room and a used bar; red when under a tenth or under 1 GB free. **Network** is a tab of Files (L / R).
- **F2 (MUST)** Folders first, then files in natural order (episode 2 before episode 10). Every file of the card is
  listed. One nothing opens says so when picked.
- **F3 (MUST)** A picked video or song plays with the rest of its folder after it: its videos and songs only, never
  its photos, documents or other files. Photos are a list of their own.
- **F4 (MUST)** A picked document opens in its reader (§3.5). A picked photo opens the viewer (§3.4).
- **F5 (MUST)** **X** opens More: the file's actions on the left, the folder's on the right. **Y** (or a hold by
  touch) enters select mode. The list of actions is FEATURES.md's; do not add or drop any.
- **F6 (MUST)** Copy and Move hold the item while the user walks to the target folder; SELECT drops it. Nothing is
  ever replaced: a clash becomes "name (2)". A cancelled or failed copy leaves nothing half-copied. Room is checked
  first, and so is the 4 GB limit of a FAT card. Delete asks, with Cancel focused.
- **F7 (MUST)** A folder the account can't write says **Read only**; Move, Rename, Delete and Hide are dimmed with
  the reason.
- **F8 (MUST)** Search is the library's search (Music, Videos, their folders, the Books shelf), not a walk of every
  folder. It is a tool, not a section: B returns where the user was. A result opens as its section would.
- **F9 (MUST)** A network folder is the Files page: the same rows, keys, select mode and More. Paths are
  `bpnet://<server-id>/<path>`, never with credentials. Passwords are sealed with a device key.
- **F10 (MUST)** A network book, document or comic is copied to the card first (with progress), then opened. The
  kept copies total 2 GB at most, oldest out first.

**While something plays**

- **F11 (MUST)** Browsing changes nothing in the session (S6). U1–U4 apply.
- **F12 (MUST)** The playing file can't be moved, renamed or deleted. The rows are dimmed and say why. Stop first.
- **F13 (MUST)** A file elsewhere in the playing list that is deleted or renamed leaves the queue, and the index
  shifts (`FileGone`). An edit to the playing playlist reaches the session's list (`Requeue`).
- **F14 (MUST)** **Play next** queues a file right after the one playing (in the shuffled order too). With nothing
  playing it plays the file.
- **F15 (MUST)** Picking a video while a song plays replaces the song: one `Open`, the new list is the video's
  folder. The song's place goes to Recent. No question is asked. The same for a song over a video.
- **F16 (MUST)** A file job (copy, move, delete, a network book being fetched) runs behind playback and keeps the
  handheld awake. It never pauses what plays.
- **F17 (SHOULD)** No thumbnail, cover or length probe is made while a video plays or a file opens. What is cached
  still shows.

**Edge cases**

- **F18 (MUST)** A file the handheld can't play: picked, it stops with a note; reached by Next, Previous or an
  end, it is skipped with "… can't be played · skipped" and the next one plays.
- **F19 (MUST)** A network file whose connection is lost for 20 s, or whose server can't be reached, stops on that
  file with "Lost the connection" or "Can't reach it" and offers Retry. It never skips on through the list.
- **F20 (MUST)** A card pulled out: its rows read "Card out"; its Recent cards stay, dimmed, with the reason. They
  are never removed unasked. For what plays from that card, see G44.
- **F21 (MUST)** Path checks on special folders go through one function (`pseudoDir()` today). The state folder is
  never listed or served.

### 3.2 Music

Read: FEATURES.md "The Music section", "Music", "Sound: equalizer and effects", "Playlists", "Like and Add to
playlist", "Controls › While playing", "Sleep timer".

**On its own**

- **M1 (MUST)** Music lists songs by what they are: **Albums**, **Artists**, **Playlists**, **Folders**. It is
  filled from the folders named Music / Musics at the top of each card (plus the OS's own music folder). A song
  elsewhere is in Files and plays the same. There is no list of all songs.
- **M2 (MUST)** A song picked from an album, an artist, a folder or a playlist plays with that list after it, from
  the picked row. Recent remembers the list, and opening the song from Recent plays it in that list again.
- **M3 (MUST)** **Play random** makes a list of 50 songs, none twice, named Random.
- **M4 (MUST)** **Autoplay** (on by default) adds 10 more songs when the last song of a Music-section list starts.
  Never for playlists, Files, Videos, or under Repeat All / One. Added songs are marked in Up next and stay until
  removed (I18).
- **M5 (MUST)** The playing screen: the transport row (Prev, 5 s back, Play / Pause, 10 s on, Next), the second row
  (Like, Playlist, Sleep, Stop), five chips (Equalizer, Sound FX, Display, Speed, Shuffle), the Next line with the
  Repeat mark. **Y** is the List sheet (Up next, Chapters). **X** / **SELECT** is More.
- **M6 (MUST)** The top panel shows the song by the Display mode: Album art only, Art + visualizer, Visualizer only,
  None. Title, artist and album are always shown. Changing mode or style never interrupts the sound: the app draws
  the visualizer; the decoder only plays sound.
- **M7 (MUST)** EQ and effects are one audio filter after everything else. They are sound-only and survive every
  screen change.
- **M8 (MUST)** Liked is a built-in playlist. Only the heart adds to it.

**While it plays in the background**

- **M9 (MUST)** Music plays on behind every screen: Home, Files, Search, Settings, a book, a photo, a comic.
- **M10 (MUST)** Behind a section page the top panel keeps the song's display (U7). Behind a book, a comic or a
  photo the top panel is theirs; the song is sound only, and its visualizer rests (no frames are drawn for it).
- **M11 (MUST)** In a reader the buttons are the reader's. Music is reached by **F** (the Now playing block) and by
  the hardware keys under the lid (M14). SELECT is the reader's Fullscreen / Book mode there, not Now playing.
- **M12 (MUST)** Opening a book or a comic while a song plays asks nothing and stops nothing.
- **M13 (MUST)** Opening a video while a song plays replaces it (F15).
- **M14 (MUST)** Lid shut with **When the lid closes: Keep playing**: the power key is play / pause (a 2 s hold
  sleeps), the volume keys are volume on a press and next / previous on a 0.6 s hold, the shoulder keys follow
  their setting, everything else is ignored. With **Pause** (the default) the lid pauses and the handheld sleeps.
  Details: FEATURES.md "More" (Lid, Power key, Volume keys, Shoulder keys with the lid shut).
- **M15 (MUST)** Headphones pulled, Bluetooth headphones gone, or a USB sound card unplugged pauses. Plugging back
  in does not play.
- **M16 (MUST)** The handheld does not idle-sleep while a song plays. Paused is not playing.
- **M17 (MUST)** The sleep timer's last minute fades the player's own gain, never the system volume. At its end it
  pauses, the screens go dark, and the handheld sleeps 3 s later unless a key is pressed.

**Edge cases**

- **M18 (MUST)** End of the list, Repeat off: the last song stays at 0:00, paused (S9). With Shuffle and Repeat All
  each round is followed by a new random one, never the same song twice in a row.
- **M19 (MUST)** Removing the playing row from Up next plays the next one; with none after it, it stops (I19).
- **M20 (MUST)** A song from a network folder shows its visualizer still (the analysis reads local files only).
- **M21 (MUST)** A music video inside a Music folder belongs to Music and plays as one item of the album's list.

### 3.3 Videos

Read: FEATURES.md "The Videos section", "Controls › While playing", "Picture size", "Chapters".

**On its own**

- **V1 (MUST)** Videos lists the films of the Videos / Movies folders: **All**, **Folders**, **Not finished**. A
  picks from where it was left, with the view's rows as the list. Thumbnails and facts are made once, in the
  background, and cached (96 MB cap).
- **V2 (MUST)** The picture is on the top panel, full size. The bottom panel is the playing screen: the same
  transport and second row as a song, and the chips Subtitles, Audio, Picture, Speed, Repeat.
- **V3 (MUST)** A video resumes where it was left. Its audio and subtitle picks are kept as picks (language, label,
  place) and matched per file.
- **V4 (MUST)** Decoding is on the CPU. Never wait on the decoder on the UI thread while a file opens
  (`docs/architecture.md`, the mpv rules). Info shows how it keeps up.

**While it plays in the background**

- **V5 (MUST)** B on the playing screen leaves it. The video keeps playing full size on the top panel while the
  user browses Home, Files, Music, Search or Settings. The bottom panel is the page they went to.
- **V6 (MUST)** Opening a **photo** over a video: the photo takes the top panel, the video's sound goes on, its
  picture is not shown or decoded. Closing the photo shows the video where it has got to.
- **V7 (MUST)** Opening a **TXT, a text EPUB or a PDF** over a video: the reader takes the top panel, the video's
  sound goes on. Opening the playing screen (F › the block, or the Now playing key) gives the top panel back to the
  video; B returns to the page being read.
- **V8 (SHOULD, New for the OS)** Under a reader the video's picture is turned off as it is under a photo
  (`vid=no`), not decoded unseen as it is today. It saves a core of decode for a picture nobody sees.
- **V9 (MUST)** Opening a **comic** (CBZ, CBR, a comic EPUB) over a video asks first (D6).
- **V10 (MUST)** Opening a song or another video replaces it with one `Open` (F15). The left video's place goes to
  Recent and Continue.
- **V11 (MUST)** Screen off (video) may turn the bottom panel off while a video plays and nothing is touched. The
  playback buttons still work with it off.

**Edge cases**

- **V12 (MUST)** End of a video's list, Repeat off: it stops (`index = -1`). If the playing screen was up, the user
  is back in the list on that file. If they were browsing, the top panel says **Finished** and the list stays put.
- **V13 (MUST)** Previous on the first video does nothing but the note, unless Repeat All (S15).
- **V14 (MUST)** The lid closing with a video playing follows the same lid setting as a song (M14).
- **V15 (MUST)** No video plays while a game has focus (G13).

### 3.4 Photos (brief)

Read: FEATURES.md "Photos", "Controls › Looking at a photo", "Photo viewer's More".

- **P1 (MUST)** A photo opens in a viewer: the photo on the top panel, a small copy with the pan box on the bottom
  one. L / R or LEFT / RIGHT step the folder's photos. Zoom steps are 100 to 800%. The next photo keeps the zoom and
  the corner unless Keep zoom is off.
- **P2 (MUST)** Photos are not in the session, not in Recent, and have no place to keep. B closes on one press.
- **P3 (MUST)** A photo opened over a song or a video stops nothing (M10, V6). The viewer has its own decoder; it
  must not cancel the opens of what plays.
- **P4 (MUST)** In the viewer the buttons are the viewer's. What plays is reached by F (the Now playing block).
- **P5 (MUST)** Photos are decoded to 4096 px at most on a side.
- **P6 (MUST)** Slideshow, Copy, Move and Delete are in the viewer's More, for a photo on a card only.

### 3.5 Documents

Read: FEATURES.md "Documents" (all three subsections), "The Books section", "Comics ask before stopping a video".

**On its own**

- **D1 (MUST)** Three readers:
  1. **Text** (TXT, a text EPUB): the text on the top panel, the controls on the bottom. Scroll, or **Book mode**
     (held sideways, a page on each panel). Contents, Bookmarks, Find, Text options.
  2. **Pages** (PDF, a comic EPUB, CBZ, CBR): Single page, Vertical scroll, or Fullscreen (one strip over both
     panels). Pages grid, View sheet, page slider.
  3. Both share **Brightness & filter** (screen light, Extra dim, Warm filters).
- **D2 (MUST)** Each document opens where it was left and goes into Recent with its place ("7% read", the page).
- **D3 (MUST)** A TXT of any size opens at once: only the text on screen is read. Never load the file whole.
- **D4 (MUST)** The **Books** section is a shelf of what lies in the Books / Ebook / Ebooks folders: **Reading
  now** and **Shelf**. A book opened from elsewhere stays in Files and Recent, not on the shelf. TXT is not shelved.
- **D5 (MUST, changed for the OS)** A comic (CBZ, CBR) opens from Files in the Pages reader with no switch to turn
  on first. Today it needs the Manga reader turned on. That dependency goes: the Manga reader's build may be
  deferred (§3.6), and a file on the card must open without it.

**While something plays**

- **D6 (MUST)** **Comics ask before stopping a video.** A comic opened from Files, Recent, Books or a connection
  while a video plays or is paused asks: **Stay** (focused, B) or **Stop video & open comic**. On stop, the video's
  place waits in Continue and its card says why it stopped. **Don't ask again** stops it without asking from then
  on. The reason: decoded pages and a decoding video do not fit in memory together. Music and photos are not
  affected.
- **D7 (MUST)** Music plays on under every reader (M9–M12). The reader never pauses, ducks or stops it.
- **D8 (MUST)** A video under a text reader or a PDF: sound on, top panel to the reader (V7).
- **D9 (MUST)** In a reader, UP / DOWN are the reader's (lines, zoom, page turns in Book mode), not the volume.
  Volume is the hardware keys and F's panel.
- **D10 (MUST)** A page turn counts as activity for idle sleep. With nothing playing, the handheld sleeps after the
  idle minutes counted from the last key, touch or turn.
- **D11 (SHOULD)** Fullscreen and Book mode use both panels. F's panel still opens over the bottom one, in the
  reader's orientation in Book mode.

**Edge cases**

- **D12 (MUST)** A PDF locked with a password says so and does not open.
- **D13 (MUST)** A network document is read from its copy on the card (F10). A network that drops takes nothing away.
- **D14 (MUST)** Closing a reader frees its pages back to the system (the allocator's mmap threshold stays pinned;
  `docs/notes/2026-11-11-reader-memory.md`). Reading must not grow the process chapter after chapter.
- **D15 (MUST)** The session survives the reader in both directions: what played when the book opened is in the
  same state when it closes, unless the user changed it through F.

### 3.6 The Manga reader

**Implementation may be deferred; the spec stays complete.**

Read: FEATURES.md "Extensions", "The Manga reader" (all of it: Library, History, Browse, Sources, A series,
Downloading a chapter, Downloads, Reading, View, More, Book, Fullscreen, The Pages grid), "Manga settings";
`docs/design/manga.md` §5 (sources, sandbox), §6 (storage), §7 (threads).

**Extensions, in one paragraph.** The Manga reader is an extension: off until turned on in **Manage extensions**,
where turning it off hides and stops it and deletes nothing. A **source** is a small script that knows one site:
its lists, its search, a series' chapters, a chapter's page addresses. Sources are installed from **repositories**,
which the user adds by address. The OS names, ships and checks none; every list says so. Script sources run in a
sandbox (no file or OS access, public addresses only, memory and time caps: manga.md §5.4). Repositories in a
second format need the optional **Extension support** download, a separate engine that takes about 30 s to start and
about 300 MB of memory while one of its sources is open. The screen never names what is inside it.

**On its own: the app**

- **R1 (MUST)** Four tabs, stepped with L / R: **Library**, **History**, **Browse**, **Downloads**. The reading page
  takes the whole screen it is drawn on.
- **R2 (MUST)** Series come from four places, all read the same way afterwards:
  1. the **Manga** folder of each card: a folder of pictures is a chapter; a folder of chapters is a series; a CBZ,
     CBR or PDF is a chapter; one level of volume folders; `ComicInfo.xml` gives titles, numbers and direction;
  2. a saved **network connection** (Files' Network): a folder laid out like a Manga folder opens as a series; a
     chapter is copied into the page cache first, then read;
  3. a saved **server** (Komga, Kavita, OPDS): its key or password sealed, never in a list, link or log;
  4. an installed **source**: Popular, Latest, Search, the source's own Filters.
- **R3 (MUST)** **Library** is a grid of covers, five across, each with its unread count. A series found on a card is
  in the library to start with; a source's series enters it by the heart. **Remove missing** takes out series whose
  files are on no card now, on a second press.
- **R4 (MUST)** **History** is one row a series, newest first, with the chapter, the page and a bar. A continues at
  that page. With the reading history off the list is empty; places and read marks are kept either way.
- **R5 (MUST)** A **series page**: one row of keys (**Resume**, which names its target; for a source's series also
  **Get**, **Info**, the heart), then the chapters, each showing its own state. Resume opens the chapter the user was
  in, else the first unread, else the first.
- **R6 (MUST)** A source's series is shown from what was kept on the card (`series/<hash>.json`). Nothing is asked of
  a source by itself: only **Check** (L, or a pull) asks again. A list 6 hours old or more says when it was checked.
- **R7 (MUST)** **Sources** is its own page (X on Browse): **Installed**, **Available**, **Repositories**. Install,
  Update, Uninstall (asked twice), Search and Filter. Adult sources are hidden until Manga settings shows them. An
  installed source no repository lists any more is marked **Obsolete** and keeps its series and downloads.
- **R8 (MUST)** Series and progress are keyed by a hashed id or a `bpnet://` path. Never by an address with a
  password or key in it.

**Chapters and downloads**

- **R9 (MUST)** **Download** on a source's series: This chapter, Next 5 unread, All unread, Choose chapters…. The
  sheet says how much it will take and the room left. The queue runs one chapter at a time, two pages at once.
- **R10 (MUST)** A chapter's row says its state: **Queued**, pages done (12/40), **Paused**, **Failed** (with why),
  **On card**. A failed one retries from the page it stopped on. A chapter already here or queued is never picked
  twice.
- **R11 (MUST)** **Downloads** lists the queue, then what is on the card by series with sizes. Pause / Resume, Pause
  all, Retry failed, Clear failed, Remove from the queue and Delete from the card (both chosen twice).
- **R12 (MUST)** Downloads resume where they stopped after a pause, a lost connection, a sleep or a restart. They
  keep the handheld awake while they run.
- **R13 (MUST)** A downloaded chapter opens from its file with no network and without waiting for any engine.
- **R14 (MUST)** A chapter read online is fetched as the reader needs it (the **Preload** setting: 2, 3 or 6 pages
  ahead) and kept in the **page cache** on the card (100 MB, 300 MB or 1 GB; least recently read out first).
- **R15 (MUST)** A source that needs a browser check says so plainly and offers Try again. It never hangs.

**Read marks**

- **R16 (MUST)** Each chapter has a place (page, and the place inside a tall page in Vertical scroll), a read mark
  and a time. A read chapter is dimmed and ticked; a started one shows its page; the one Resume opens has a dot.
- **R17 (MUST)** A chapter becomes read by reaching its end, or by hand. **X** on a chapter toggles read / unread;
  X held 0.6 s opens **Read marks**: this chapter, **Mark previous as read**, **Mark all as read** (or unread). Each
  is one change and one save.
- **R18 (MUST)** A downloaded chapter and its online twin share one place, one read mark, one History row and one
  set of page bookmarks, whichever way it is opened.
- **R19 (MUST)** A cover's unread count follows the marks at once.
- **R20 (MUST)** **Page bookmarks**: up to 200 a chapter, kept with the place, shown on the Pages grid and listed in
  its Bookmarks tab.
- **R21 (MUST)** Incognito keeps nothing in History; places and read marks still work.

**Reading: the two panels**

- **R22 (MUST)** A chapter opens on the **top panel**. The **bottom panel** holds the controls: the series and
  chapter, "Page 4 of 12" and the reading mode, the page slider, the big pad (swipe to turn, or drag to scroll), and
  six keys: the chapter before, **Pages**, **View**, **Fullscreen**, **Light**, the chapter after.
- **R23 (MUST)** Buttons while reading:

  | Button | Does |
  |---|---|
  | RIGHT / LEFT | Forward / back: a screenful, then the page (Swap Left/Right turns them round) |
  | UP / DOWN | Zoom in / out, 100 to 800%. They never scroll |
  | Left stick | Scrolls (Vertical scroll) or pans a page that does not fit |
  | L / R | Previous / next page |
  | L2 / R2 | Previous / next chapter |
  | A | 200% or back to the fit |
  | X | More: Mark read, Get this chapter, Bookmark this page, Info, Chapters, Manga settings |
  | Y | The Pages grid |
  | START | View: Layout, Reading mode, Page fit, Zoom, Hinge gap, Swap, Light & filter |
  | SELECT | Fullscreen on / off |
  | L3 | Turn the page a quarter turn |
  | B | Back to the chapters; the place is kept |

  Three **layouts**: One screen, **Fullscreen** (both panels as one tall view, the **Hinge gap** skipped so the art
  lines up), **Book** (held sideways, a page a panel, wide pages spanning both). Three **reading modes**: Right to
  left, Left to right, Vertical scroll. The mode and Book are kept per series; the layout carries to the next
  chapter. At a chapter's end the forward key opens the next one; back on a first page opens the one before at its
  last page.

**While something plays**

- **R24 (MUST)** **Manga asks before stopping a video.** No video plays in the Manga reader or while the extension
  engine runs: memory cannot hold both. While a video plays or is paused the Manga row wears a red **Stops the
  video** pill, and A asks **Stay** (focused, B) / **Stop video & open Manga**, with **Don't ask again** (the setting
  **Manga and a video**). The place is kept as Stop keeps it, and Continue reads **Stopped for Manga**. Any other
  way in stops the video as Stop would, with a note.
- **R25 (MUST)** Arriving on the Extensions page starts and stops nothing. Only opening Manga does.
- **R26 (MUST)** **Music plays on** under every Manga page and the reading page. Nothing is asked. The pages take
  the top panel; the song's visualizer rests under them. A photo is never asked about either.
- **R27 (MUST)** In the reader every button is the reader's (R23). Music is reached by **F**: the Now playing block
  is on every Manga page, the reading page included. In Book the panel keeps the screen's usual orientation.
- **R28 (MUST)** A video started from outside Manga (Files, Videos, Home, a browser's pick for the handheld) while
  the engine runs stops the engine at once. Otherwise the engine stops five minutes after Manga is left.
- **R29 (MUST)** Coming back to Extensions lands on Manga where the user left it, unless a video plays.
- **R30 (MUST)** Downloads run on behind music, behind other sections, and with the reader closed, never faster
  than two pages at once.
- **R31 (MUST, New for the OS)** Launching a game closes the reader with its place kept, pauses the download queue,
  and stops the engine at once. Leaving the game resumes the queue; the engine starts again only when Manga is
  entered. Music is unaffected (G14).

**Edge cases**

- **R32 (MUST)** A chapter or Resume pressed while the engine starts shows a waiting state with a count
  ("usually about 30 s") and opens by itself when ready. B cancels. No other key acts meanwhile.
- **R33 (MUST)** A series that can't open now stays in Library and History, dimmed, with the reason ("source
  removed", "not on a card"). It is never removed unasked.
- **R34 (MUST)** A failed check keeps the kept chapter list on screen and says so in a note.
- **R35 (MUST)** A card pulled mid-read: the page shown stays; the next one says why it can't load; B works.
- **R36 (MUST)** Decoded pages are freed back to the system when a chapter closes (D14).
- **R37 (MUST)** Network work never runs on the UI thread: listings, covers, pages and checks come from workers
  that post results.

### 3.7 Who wins the top panel and the sound: one table

| Opened → over ↓ | Song | Video | Photo | Text / PDF | Comic or Manga |
|---|---|---|---|---|---|
| **A song plays** | replaces it | replaces it | plays on, photo on top | plays on, book on top | plays on, pages on top |
| **A video plays** | replaces it | replaces it | sound on, picture off | sound on, picture off | **asks**: Stay / Stop video & open |
| **Manga's engine runs** | plays | plays; the engine stops | — | — | — |
| **A game has focus** (§4) | plays (music only) | not offered | — | — | — |

---

## 4. Music while gaming (New for the OS)

Everything in this section is new. Nothing here exists in Banana Player today, except where a rule says it reuses
something.

### 4.1 The service

- **G1 (MUST)** `mediad` is a system service that starts with the OS and is restarted if it dies. It owns the
  Session, the reducer, the one decoder for what plays (libmpv), the audio filters, the sleep timer, Recent and the
  resume places. It has no window.
- **G2 (MUST)** The media UI (Home, Files, Music, Videos, Books, the playing screen, Quick settings' block) is a
  client. It can be closed, crash or be killed for memory without a gap in the sound.
- **G3 (MUST)** A video's picture is rendered by `mediad`'s decoder into a surface the system shows on the top
  panel. The UI never owns a second decoder for what plays. (Photos keep their own, P3.)
- **G4 (MUST)** `mediad` has two modes, set by the OS, not by the user:
  - **Full**: no game has focus. Everything in §1–§3.
  - **Music only**: a game has focus. §4.4's budget applies.
  The mode is service state, not Session state. The reducer does not know about games.
- **G5 (MUST)** `mediad` saves the playing item's place every 10 s while it plays and on every pause, so a crash,
  a pulled card or a power loss loses 10 s at most. (Today the place is saved on Stop and on quit.)
- **G6 (MUST)** After a restart `mediad` comes up with a new `boot`, the last list and place loaded, **paused**
  (S10). Clients reset to it (S5).

### 4.2 Intents across processes

- **G7 (MUST)** One Unix socket (`/run/mediad/session.sock`). Messages are the Session's intents as they are today
  on `/api/intent`: `{origin, seq, basis, type, …}` in, `{ok, v}` | `{rejected, reason, v}` | `{dup, v}` out. No
  second vocabulary. A client that wants "play/pause" reads `playing` and sends `Play` or `Pause`.
- **G8 (MUST)** Each client has its own `origin` (`ui`, `quick`, `keys`, `launcher`, a browser tab's id) and a
  growing `seq`. A retry with the same `seq` is a duplicate and returns the first result (I10).
- **G9 (MUST)** Clients subscribe to snapshots on the same socket. `mediad` pushes one on every `v` change at once,
  and the clock at most 4 times a second in Full mode, once a second in Music only.
- **G10 (MUST)** Only system processes may connect (socket permissions). Games may not.
- **G11 (MUST)** The OS tells `mediad` about focus with host messages, outside the reducer: `Focus{game: on|off}`,
  `Slept`, `Woke`, `LidClosed`, `LidOpened`, `OutputLost{why}`, `StorageGone{mount}`. `mediad` turns them into
  intents (`Pause`, `FileGone`) or mode changes.
- **G12 (SHOULD)** Library reads the UI needs (Recent, the index, playlists) go through `mediad` or a library
  service beside it, so two processes never write the same state file.

### 4.3 Launching a game

- **G13 (MUST)** No video plays while a game has focus. Launching a game while a **video** plays or is paused asks
  first, as a comic does (D6): **Stay** / **Stop video & start game**, with **Don't ask again**. On stop the place
  waits in Continue.
- **G14 (MUST)** Launching a game while a **song** plays or is paused asks nothing and sends no intent. The music
  goes on through the launch without a gap. `mediad` switches to Music only (G4).
- **G15 (MUST)** A book, a comic, a Manga chapter or a photo that is open closes with its place kept. No question.
  Manga's downloads pause and its engine stops (R31).
- **G16 (MUST)** Leaving the game switches back to Full. Whatever state the music is in, it stays in. The top
  panel's song display comes back when a media page shows.
- **G17 (MUST)** In Music only, a video reached by Next, Previous or a song's end is handled so:
  - a music video in a Music-section list plays its sound only (`vid=no` as its load option);
  - any other video is skipped with the note "… is a video · skipped", as an unplayable file is (F18).
- **G18 (MUST)** Autoplay, Shuffle, Repeat, Play next, the sleep timer, EQ and effects all work in Music only. They
  are the same session.

### 4.4 Controls while a game has focus

Two layers: chords for the quick things, a panel for the rest. The game never sees either.

- **G19 (MUST)** **Chords**, handled by the OS's input layer before the game:

  | Chord | Does |
  |---|---|
  | **F + A** | Play / pause |
  | **F + R** | Next |
  | **F + L** | Previous (S15) |
  | **F + volume keys** | Brightness (as today) |
  | **Volume keys** | System volume (as today) |

  F + L2 (screenshot) and F + START (close the foreground app) stay as they are. While F is held the game gets no
  button events; it must not see the A, L or R of a chord, nor F itself.
- **G20 (MUST)** A chord does not pause or freeze the game. It answers with one note, 1.5 s, at the top edge of the
  **bottom** panel: "Next · <title>", "Paused", "This is the first one". A setting turns the note off
  (**Notes over games**: On by default).
- **G21 (MUST)** **F alone** (pressed and let go with nothing between, as today) opens the **Quick panel**: the
  same Quick settings panel as everywhere else, Now playing block first, then Volume, **Game sound** (G27),
  Brightness. The app-only tiles (Web dashboard, incognito, Quit) are replaced by the OS's own.
- **G22 (MUST)** The Quick panel draws on the **bottom panel only**. The top panel is never covered by the panel or
  by a note: it is the game's main picture, and the bottom one is where touch works.
- **G23 (MUST)** While the Quick panel is open the game is frozen (its process group stopped, continued on close)
  and gets no input. A game left running blind is worse than one paused. Music plays on: it is another process.
  F, B or a tap outside closes it.
- **G24 (MUST)** The Now playing block works there as everywhere (FEATURES.md "Quick settings"): A plays or pauses,
  LEFT / RIGHT seek 5 s back and 10 s on, L / R step. **SELECT** ("open the player") is replaced by a row **Open
  Music…**, which leaves the game through the OS's normal "leave game" path, with its own confirmation.
- **G25 (MUST)** With nothing loaded the block is idle ("Nothing playing"), and the chords do nothing but say so.
  Music is not started from inside a game in the first version, except Play on a loaded, paused list.

### 4.5 Focus and ducking

- **G26 (MUST)** All sound goes through one system mixer at 48 kHz stereo. Nothing opens the sound card directly:
  not `mediad`, not a game. Each stream has a role: `music`, `game`, `system`. Recommended: PipeWire with its ALSA
  plug as the default device, so games built for plain ALSA or SDL need no change.
- **G27 (MUST)** While music **plays**, the game's stream is turned down to the **Game sound** level (default 40%,
  0–100%, in the Quick panel, kept). When music pauses, stops or ends, the game's stream fades back to 100% over
  300 ms. When music plays again it fades down over 300 ms. The music is never ducked for a game: the user chose it.
- **G28 (MUST)** The volume keys set the master level for both. The player's own gain past 100% (Max volume) applies
  to the music stream only.
- **G29 (MUST)** The game pausing, opening its own menu, or being frozen by the Quick panel changes nothing for the
  music.
- **G30 (MUST)** Sleep and lid, with a game in focus:
  - **Pause** (the default lid setting): the music pauses, the handheld sleeps, the game is suspended by the OS. On
    wake the music stays paused (S10).
  - **Keep playing**: the game is frozen, the panels go dark, the music plays on, and the lid-shut keys work (M14).
    Once the music stops or its list ends, the handheld sleeps 3 s later (a pause keeps it awake, so the power
    key can play again). On opening the lid the game continues.
  - The power key's sleep, any time: music pauses, then the handheld sleeps.
- **G31 (MUST)** `mediad` holds a "playing" sleep inhibitor through an OS interface while it plays, and lets it go
  3 s after playing ends. It never edits another daemon's config file to stay awake (today's `lid_sleep` rewrite
  goes).
- **G32 (MUST)** The sleep timer ending while a game has focus pauses the music and does **not** sleep the handheld.
  Its last-minute card shows as a note on the bottom panel; F + A in that minute is "10 more min".
- **G33 (MUST)** Headphones out pauses the music (M15). What the game's sound does then is the OS's rule, not
  `mediad`'s.

### 4.6 The budget in Music only

The numbers are targets to be measured on the handheld before they are fixed in a test. The switches are rules.

- **G34 (MUST)** In Music only, `mediad` does exactly this: demux, decode and play one audio stream; the one audio
  filter (EQ, effect, speed); the session; the place saved every 10 s. Nothing else.
- **G35 (MUST)** Switched off in Music only, and back on at Full:
  1. video decode and the video surface (G13);
  2. the visualizer and its second decode of the song (`viztap`), in every Display mode;
  3. album art decode, the Ambient backdrop, the cover worker;
  4. the library index walk, thumbnails, length probes, pull to refresh;
  5. the web dashboard's remux and probe workers (a page may still send intents);
  6. Manga's download queue, page cache fetches and extension engine (R31).
  Work in progress at the switch is cancelled, not finished.
- **G36 (MUST)** Threads and priority:
  - the mixer's and `mediad`'s audio output threads: real-time (`SCHED_FIFO`, a low priority), so a busy game
    cannot starve a buffer that is already decoded;
  - the decode and demux threads: nice −4. Music decode is small and bursty; a late song is heard at once, a late
    game frame is not;
  - everything else in `mediad`: nice +10.
  No core pinning: four equal cores, let the scheduler place them.
- **G37 (SHOULD)** CPU: 5% of one core or less on average for a 44.1 or 48 kHz stereo MP3, AAC, Opus, Vorbis or
  16-bit FLAC with EQ and effects off; 15% or less with EQ, an effect and a speed other than 1×. Heavier formats
  (high-rate FLAC, APE) play as they can; they are not refused.
- **G38 (SHOULD)** Wake-ups: the clock report once a second, the place saved every 10 s, nothing drawn. No timer
  faster than the audio buffer's own.
- **G39 (SHOULD)** Memory: 40 MB resident or less in Music only. The read-ahead for a network song is capped at
  8 MB there (64 MB in Full). Caches made for the UI (art, backdrops, thumbnails) are dropped at the switch.
- **G40 (MUST)** If the OS must kill for memory, the game goes before `mediad`: `mediad` is small and killing it
  frees little. The media UI goes before both.
- **G41 (SHOULD)** Thermal: music is not the heat source and has nothing left to shed after G35. `mediad` never adds
  work in Music only. If the OS throttles, the audio threads' priority (G36) is what keeps the song whole.
- **G42 (MUST)** The audio buffer in Music only is long (200 ms or more of decoded sound ahead of the device). A
  chord's Play / Pause may take that long to be heard; that is the right trade under a busy CPU.

### 4.7 Failure cases

Each ends in a state the user can see and get out of. None loops, and none skips through a list making noise.

- **G43 (MUST)** **The game takes the sound device.** G26 makes this a configuration error, but it will happen with
  a game that opens the card by name. `mediad`'s output fails: it pauses at the place (`Pause`, not Stop), keeps
  the list, and notes "The game took the sound · music paused". It does not retry by itself. Play (a chord, the
  panel) reopens the output once; if that fails, the same note again. On `Focus{game: off}` it reopens the output
  silently and stays paused.
- **G44 (MUST)** **The card is pulled** while a song on it plays. `mediad` gets a read error or `StorageGone`. It
  stops on that file (`error` set, the list kept, I6), with the last saved place in Recent, and notes "Card 2 is
  out · music stopped". It does not step through the rest of the list: every other file on that card would fail
  the same way. Next and Previous still work, and skip items on the missing card with one note for the run, not one
  per file. The card back in: Continue resumes; nothing plays by itself.
- **G45 (MUST)** **The network drops** under a network song: F19, unchanged. In a game the note goes to the bottom
  panel's edge, and Retry is F + A.
- **G46 (MUST)** **`mediad` dies.** It is restarted (G1, G6): paused, at the last saved place. The Quick panel
  shows the block idle until the new `boot` arrives. The game's stream goes back to 100% (G27 treats "no music
  stream" as "not playing").
- **G47 (MUST)** **The media UI dies** or is killed for memory: nothing audible happens (G2). Its next start reads
  the snapshot and shows the playing screen's state as if it had never left.
- **G48 (MUST)** **The game dies or hangs** while frozen by the panel: closing the panel continues it; if it is
  gone, the OS's launcher shows, in Full mode, the music as it was.
- **G49 (MUST)** **The decoder stalls** (no report for 8 s): `CantPlay(timeout)`, `error` set, Next / Previous live
  (I6). In a game: the note "… can't be played · skipped" and the next song, as F18.
- **G50 (MUST)** **A song's list ends** while a game runs: S9. The game's stream fades back to 100% (G27).
- **G51 (MUST)** Every failure above writes one line to the system log naming the intent or report and the reason,
  as the session's log lines do today (`session: <intent> v<old>→<new>`, `session: <intent> rejected (<why>)`).

---

## 5. What carries over, what changes

### 5.1 Unchanged

1. `Session`, `apply()`, the intents, invariants I1–I19, the tests and the fuzz. One output; Shuffle and Loop as
   settings; Previous' one rule; the end-of-list rules; `FileGone` and `Requeue`.
2. "Leaving is not stopping", Stop's meaning, "never starts sound on its own".
3. Every control, sheet and setting FEATURES.md lists for the areas in scope, with their keys.
4. What the shell must offer: a Now playing key, Quick settings' Now playing block, a playing mark; dialogs and
   sheets as an overlay stack; redraw only on a change of state. Navigation, layout and look are designed new.
5. The engine rules: never wait on the decoder on the UI thread; a file's `start` / `aid` / `sid` go with the load;
   tracks are chosen again by id; photos in a decoder of their own; EQ and effects as one audio filter; background
   threads never touch the player or the UI.
6. Memory: the allocator's mmap threshold pinned; memory judged on glibc.
7. Software decode limits: photos 4096 px at most; nothing probed or thumbnailed while a video plays.
8. Network: `bpnet://` paths without credentials, sealed passwords, 64 MB read-ahead, the 20 s rule.
9. Lid, power key, volume keys and shoulder keys with the lid shut; headphones out pauses; the sleep timer.
10. Fonts: no fallback in the UI's text engine, so text runs are split by script; subtitles use the shipped fonts.

### 5.2 Must change

| Today (an app on BananaOS) | In the OS |
|---|---|
| The app's main thread owns the Session (`SessionHost`) | `mediad` owns it; the UI is a client (G1, G2) |
| Intents are function calls, plus `/api/intent` for pages | One socket, the same intents, for every client (G7) |
| Quitting the app ends playback | Closing the media UI ends nothing. Only Stop stops (S7) |
| **B** at a section's home asks "Quit Banana Player?"; F + START quits | B at a home goes to the OS's launcher; no quit question. F + START closes the foreground app, music unaffected |
| Quick settings is the app's panel, with Quit | The OS's panel, on every screen and over games; no Quit (G21) |
| One process holds the sound card through ALSA; no sound server | A system mixer with stream roles (G26) |
| Volume through `/usr/libexec/banana/volume`; brightness through sysfs and `/data/banana/backlight` | The OS's own volume and brightness service; the same levels as its keys |
| Stays awake by rewriting `lid_sleep` in bananad's config and undoing it | A sleep inhibitor held while playing (G31) |
| Takes the power and volume key devices itself under the lid | The OS's input layer routes them to `mediad` by the same rules (M14) |
| Pauses on `SW_LID` and `SIGCONT`, found by itself | The OS sends `LidClosed`, `Slept`, `Woke` (G11) |
| The place is saved on Stop and quit | Also every 10 s while playing (G5) |
| The visualizer, art and index run whenever a song plays | Off in Music only (G35) |
| A video under a text reader decodes unseen | Picture off under a reader (V8) |
| Comics from Files need the Manga reader turned on | They open in the Pages reader as a PDF does (D5) |
| Manga's state under the app's state folder (`manga/`) | The same files, in the system state folder; the reader stays an extension that is off until turned on |
| Manga's engine stops only for a video | It stops for a game too, and downloads pause (R31) |
| Incognito's "Close all / Quit" on lid or sleep | Close all only: there is no app to quit |
| State in `$XDG_CONFIG_HOME/banana-player`, log in `log.txt` | A system state folder owned by `mediad`; the system log |
| The updater, the bundle's own libraries, the first-frames redraw workaround | The OS's packages and updates; the workaround only if the OS's display stack still drops first frames |
| Idle sleep asked of bananad by the app, counting its own input | The OS's idle timer; `mediad`'s inhibitor and the readers' page turns feed it (M16, D10) |

### 5.3 Dropped from scope here

Catalogs; the updater; the web dashboard's pages (its output stays a Session output, session.md §4 and §12). The
Manga reader is specified in §3.6 and may be built later than the rest: nothing in §1–§4 depends on it, and D5
keeps comics from Files working without it.

---

## 6. Acceptance checks

Each is a scenario a person can run on the handheld. All MUST pass. "Plays on" means: no gap, the clock keeps
running, the same item.

**The session**

1. Play a song from Files. Press B. Open Music, Search, Settings, then Home. The song plays on through all of it;
   the Now playing key, the header bars and its row's chip show it on each page.
2. From Home, press SELECT. The playing screen opens on that song, not from its start. Press B: Home again, the
   cursor where it was.
3. Press Stop. The sound ends, Home's card says Resume with the place, and Resume continues from there.
4. Turn Shuffle and Repeat All on. Restart the handheld. Play another folder: both are still on, and the folder's
   list on screen is in its own order.
5. Let a three-song album run out with Repeat off. The last song is shown at 0:00, paused. A plays it again.
6. Let a video's folder run out while browsing Files. The top panel says Finished; the list has not moved.
7. Twelve seconds into a song press L: it restarts. Press L again within 5 s: the song before. Twelve seconds into
   a video press L: the video before.

**Across areas**

8. With a song playing, open a TXT, turn pages, open Book mode, close it. The song plays on; nothing asked.
9. With a song playing, open a photo, zoom, step to the next photo, close. The song plays on.
10. With a video playing, open a photo and close it. The sound never stopped; the picture is back, further on.
11. With a video playing, open a PDF. The page is on the top panel and the video is heard. Press F, then tap the
    Now playing block: the video's picture and playing screen. Press B: the PDF page again.
12. With a video playing, open a CBZ. A sheet asks Stay / Stop video & open comic, Stay focused. Stay: the video
    plays on. Again, with Stop: the comic opens, and Home's Continue has the video at its place.
13. With a song playing, open a video from Videos. The video plays; the song is in Recent at its place.
14. Try to delete the playing file in Files. Delete is dimmed and says why. Stop, and it can be deleted.
15. Copy a 1 GB file to the other card while a song plays. The song plays on; the handheld does not sleep until the
    copy ends.
16. Play a song from a network folder and turn the server off. Within about 20 s: "Lost the connection", stopped
    on that song, Retry offered. Nothing else in the folder was tried.

**The Manga reader** (run these when it is built)

17. Play an album, turn the reader on, read a chapter from the Manga folder in each layout. The music plays on;
    F's block pauses and skips it from the reading page.
18. Play a video and open Manga from the Extensions page. The row says Stops the video; A asks, Stay focused. With
    Stop: Manga opens and Continue reads Stopped for Manga.
19. Read a chapter to its end: it is ticked, the cover's unread count drops by one, Resume names the next chapter.
    Mark previous as read on chapter 5: chapters 1 to 4 are ticked in one step.
20. Queue five chapters from a source, turn Wi-Fi off mid-way, then on. The queue says why it failed or waits, and
    goes on from the page it stopped on. Read a downloaded chapter with Wi-Fi off: it opens at once, and its online
    twin shows the same place and mark.
21. With the engine running, play a video from Files. The video plays; the engine has stopped.

**Music while gaming**

22. Play an album, launch a game. The music plays on through the launch. The game's sound is quieter than with no
    music.
23. In the game, F + R: the next song, a note on the bottom panel for a moment, the game not paused. F + A: music
    pauses, and the game's sound comes up. F + A: music plays, the game's sound goes down. The game never saw A or R.
24. In the game, tap F. The Quick panel is on the bottom panel only; the top panel still shows the game's picture,
    held still. Pause, skip, seek and change Game sound there. Close it: the game goes on from where it froze.
25. Play a video, launch a game. A sheet asks Stay / Stop video & start game. Stop: the game starts, and Continue
    has the video at its place.
26. In the game, with an album that has a music video in it, let it be reached: its sound plays. With a Files
    folder of songs and a film, let the film be reached: it is skipped with a note.
27. While a game runs with music, measure: no video or visualizer thread is alive in `mediad`, its CPU and memory
    are within G37 and G39 (or the measured numbers that replaced them), and a 30-minute session has no audible
    drop-out.
28. Kill the media UI's process while a game runs with music. Nothing is heard. Kill `mediad`: the music ends, the
    game's sound returns to full, and the Quick panel shows the same song, paused, within 10 s of its place.
29. Pull the card the music plays from, in a game. "Card 2 is out · music stopped", once. No run of errors. Put it
    back, leave the game, Home's Continue resumes the song.
30. Run a game that opens the sound card directly. Music pauses with "The game took the sound · music paused". It
    does not fight for the device. Leave the game: Play works.
31. With **Keep playing**, close the lid in a game with music. The music plays on; the power key pauses and plays
    it. Open the lid: the game continues. With **Pause**: the music pauses, the handheld sleeps, and on opening the
    lid the music is still paused.
32. Set a 15-minute sleep timer and play a game. At the end the music fades and pauses; the handheld stays awake
    and the game goes on.
33. Leave the game with music playing. The media UI shows the playing screen's true state, and the top panel's
    song display returns. Nothing restarted.

---

## 7. Questions for the owner

Build nothing in §4 until these are answered. Each has the spec's assumption beside it.

1. **Who owns the screen?** The spec assumes a system compositor (or shell) that can show `mediad`'s video surface
   (G3) and draw the Quick panel over a game (G22). On the single-screen Brick Pro the Quick panel covers part of
   the game's picture, so it needs its own placement. If a game owns the display outright, as an app does on
   BananaOS, G3 and G19–G25 need another design.
2. **The mixer.** The spec recommends PipeWire with its ALSA plug (G26). Is its cost on the RK3568 acceptable, or
   must it be plain ALSA mixing?
3. **Game sound while music plays.** The spec turns the game down to 40% (G27). Or: mix both at full, or mute the
   game?
4. **The chords.** F + A, F + L, F + R (G19). Do they clash with hotkeys the OS's emulators already use on F?
5. **Freezing the game** under the Quick panel (G23) and under a shut lid with Keep playing (G30). Acceptable for
   every kind of game the OS runs, online ones too?
6. **Starting music from inside a game.** The first version only resumes a loaded list (G25). Is a small picker
   (Liked, Play random, the last list) wanted in the Quick panel?
7. **One media app or several?** The spec assumes one media shell with the sections Home, Files, Videos, Music,
   Books. Should they be separate entries in the OS's launcher that share `mediad`?
8. **Comics without the Manga reader** (D5): are libarchive and pdfium part of the OS's base, so CBZ, CBR and PDF
   always open?
9. **Hardware decoding.** The budget assumes none. If the new OS's kernel has the media drivers, G13 ("no video in
   a game") still stands, but V4 and V8 should be looked at again.
10. **Manga's engine in the OS.** It needs about 300 MB while it runs, and the spec stops it for a video and for a
    game (R28, R31). Is the optional engine wanted in the OS at all, or script sources only?
