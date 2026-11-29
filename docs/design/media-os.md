# Banana Player: media behaviour

How Banana Player's media player behaves around Files, Playlists, Music, Videos, Photos, Books and the Manga
reader. It describes what the app does today, as rules that can be tested. **MUST** is a rule a check fails on.
**SHOULD** is the default.

It describes behaviour, not layout: what plays, what is heard, what each action does, what survives what. Where a
button is the behaviour, the rule names the function first and the button after it.

**Other documents**

- `FEATURES.md` is the catalog of every control, sheet and setting. Each section here names the headings to read.
- `docs/design/session.md` is the playback session's design (intents, invariants I1–I19).
- `docs/design/manga.md` is the Manga reader's design (sources, sandbox, storage).
- The web dashboard is not described here. It is one more output of the same session (session.md §4).

---

## 1. The model

### 1.1 One session

- **S1 (MUST)** There is exactly one playback session: one list, one item, one place in it, one output. Every play,
  pause, seek, step, stop, track, speed, shuffle, loop and output change, from any screen, is an intent applied by
  one reducer (`apply()`). No screen keeps a second copy of "what plays".
- **S2 (MUST)** The reducer is pure: no clock, no randomness, no I/O inside it. Time and random numbers come in on
  the intent. New state gets an invariant and a named test.
- **S3 (MUST)** Invariants I1–I19 (session.md §5) hold after every change. The ones most easily broken:
  - I1: exactly one output.
  - I2: the handheld makes no sound while the output is elsewhere.
  - I4: an intent applies fully or is rejected with a reason.
  - I6: never stuck. A loaded item plays or reports within 8 s; an item that can't play ends in an error state in
    which Next and Previous still work.
  - I7: "nothing plays" is one state (`index == -1`). No photo is ever in the list that plays.
  - I13: Shuffle's play order is hidden. The list the user sees is never reordered.
  - I16: the last song of a list with Repeat off stays loaded at 0:00, paused.
  - I17: Previous on a video never restarts it.
- **S4 (MUST)** Effects of a burst are coalesced: fifteen quick presses of Next load one file, the right one.
- **S5 (MUST)** Every viewer of the session shows its latest version and drops anything older.

### 1.2 Leaving is not stopping

Read: FEATURES.md "Playing while you browse".

- **S6 (MUST)** Leaving a screen changes nothing in the session. Back from the playing screen, switching section,
  opening Files, a book, a photo or Settings: playing stays playing, paused stays paused.
- **S7 (MUST)** Only these end playback:
  1. **Stop** (the playing screen's Stop key, More › Stop, the Now playing key's menu). It ends it on every output.
  2. A **video's** list reaching its end with Repeat off.
  3. The playing file deleted, renamed or moved away.
  4. Quitting the app.
  5. The cases below that say "stops" in so many words (a comic or Manga over a video; a lost network file).
- **S8 (MUST)** Stop keeps the place: Home's Continue card resumes it. Stop also keeps the chosen output, Shuffle
  and Repeat. Stop turns a running sleep timer off.
- **S9 (MUST)** A song's list ending closes nothing: the last song stays loaded at 0:00, paused, and Play starts it
  again from its beginning.
- **S10 (MUST)** Sound never starts on its own. After a wake, a lid opening, headphones going back in, or a
  browser output going away, playback is paused until the user presses Play.
- **S11 (MUST)** A Stop aimed at an item that has since been replaced is rejected, not applied to the new item.
- **S12 (MUST)** A file that failed to open is not kept in the background: leaving its error stops it.

### 1.3 Lasting settings

- **S13 (MUST)** **Output** is one value and moves only by an explicit choice (Play on…, a hold of Play to take
  playback back). A file the chosen output can't play goes to the handheld for that item only.
- **S14 (MUST)** **Shuffle** and **Repeat** (Off / All / One) are settings, not per-list state. They hold for every
  folder, playlist and file played next, from any screen, and after a restart. They apply to videos as to songs.
- **S15 (MUST)** Shuffle never reorders a list on screen. Next and an item's end go to a random item not played
  this round; Previous goes back the way it came. The item playing when Shuffle is switched plays on. With Repeat
  All each round is followed by a new random one, never the same item twice in a row. With Repeat off the list ends
  once everything has played.
- **S16 (MUST)** One rule for Previous, wherever it is pressed: a song 5 s or more in restarts first; before that
  it goes to the file before. A video always goes to the video before. On the first item with nothing to do,
  nothing happens but the note "This is the first one" (Repeat All goes round to the last one instead).
- **S17 (MUST)** Next and Previous play the item they land on, even when playback was paused.

### 1.4 What is not in the session

- **S18 (MUST)** Photos never enter the list that plays. They have a viewer and a list of their own (§7).
- **S19 (MUST)** Reading is not playback. A book's or a chapter's place, bookmarks and options belong to the reader.
  Opening or closing one changes nothing in the session, except a comic or Manga over a video (B25, R24).
- **S20 (MUST)** The sleep timer pauses (never stops) and is never saved (§2.7).

### 1.5 What plays over what

| Opened → while ↓ | A song | A video | A photo | A text or a PDF | A comic or Manga |
|---|---|---|---|---|---|
| **A song plays** | replaces it | replaces it | song plays on | song plays on | song plays on |
| **A video plays** | replaces it | replaces it | sound on; picture not shown or decoded | sound on; picture not shown (it still decodes) | **asks**: Stay / Stop video & open |

- **S21 (MUST)** "Replaces" is one change with no question: the new item's list becomes the list, and the old
  item's place goes to Recent.
- **S22 (MUST)** While a photo or a page is open, opening the playing screen shows the video again; Back returns to
  the photo's folder or the page being read. A closed photo shows the video where it has got to.

---

## 2. Shared behaviour

### 2.1 Now playing, everywhere

Read: FEATURES.md "Playing while you browse", "Quick settings".

- **U1 (MUST)** Every section page shows what plays in three ways:
  1. a **Now playing key**: the song's art (a video: a film mark), moving bars while playing, a pause mark while
     paused. Its place is kept while nothing plays;
  2. a small playing mark among the status marks (still and dim while paused);
  3. a chip on the playing file's row or card: **Playing**, **Paused**, or **In browser**.
- **U2 (MUST)** Opening the Now playing key goes to the playing screen (**SELECT** does the same on any section
  page). Holding it opens its menu: Now playing, Play / Pause, Like, Add to playlist…, Show in folder, Stop.
- **U3 (MUST)** Choosing the playing file's row or card goes back to the playing screen. It never restarts the file.
- **U4 (MUST)** Leaving the playing screen lands where the user was before opening it: the same page, folder,
  cursor and scroll. From a playlist's page: the list of playlists, on that playlist. Stop lands there too. Started
  with a file, or after Show in folder: the folder it plays from, on that file.
- **U5 (MUST)** There is no mini player bar on pages. Playing, pausing and skipping without leaving a page is done
  in Quick settings' Now playing block (U8).
- **U6 (MUST)** Short messages ("Added to Liked", "This is the first one") are one note, shown about 3 s, red for a
  failure. Loading and Buffering are one state card.

### 2.2 Quick settings

Read: FEATURES.md "Quick settings".

- **U7 (MUST)** Quick settings opens from any screen, readers and the playing screen included (**F**, pressed alone).
  The same key, Back, or a tap outside closes it.
- **U8 (MUST)** Its first block is **Now playing**: art, title, artist, time, a progress line, the state marks
  (speed, Repeat one, the EQ, "Playing in <browser>"), and Previous, Play / Pause, Next. Choosing it plays or
  pauses; LEFT / RIGHT seek 5 s back and 10 s on; L / R step from any row; opening it goes to the playing screen.
  With nothing loaded it is idle ("Nothing playing"), its keys dimmed, and the cursor passes it.
- **U9 (MUST)** Then **Volume** and **Brightness** (the system's own levels, kept after a restart), the **Web
  dashboard** switch, **Incognito mode**, and **Quit**.
- **U10 (MUST)** **Incognito**: while on, nothing played goes into Recent and nothing read into Manga's History.
  Places, read marks, playlists, Liked and downloads work as usual. It is never saved: off at every start. The web
  dashboard is off while it is on.

### 2.3 Home and Recent

Read: FEATURES.md "Finding something to play".

- **H1 (MUST)** Home's **Continue** card is the last thing played. Left part-way: where it was, and **Resume**.
  Played through: **Last played**, and **Play**. Playing now: **Now playing** with its time and state, and Pause /
  Play on its key without leaving Home; choosing the card goes to the playing screen.
- **H2 (MUST)** **Recent** lists what was played or read, newest first, with what it was ("Played · 3:34", "7%
  read", "6:12 / 9:56"). Filters: All, Videos, Music, Books. It keeps the last 100 of each kind, so one kind never
  pushes another out. Photos never go in.
- **H3 (MUST)** While Home or All recent is shown its order stays put; what was played comes to the front the next
  time it opens.
- **H4 (MUST)** A song opened from Recent plays in the list it played from (a playlist by name, an album, an
  artist, a Music folder, Play random with what Autoplay added, a folder of Files), in the same order. If that list
  is gone the song plays alone and says why.
- **H5 (MUST)** A file that is deleted, moved, or on a card that is out stays in Recent, dimmed, with the reason. It
  is never removed unasked. Opening it offers **Remove from Recent**. **Clear missing** removes the deleted ones,
  not those of a card that is only out.
- **H6 (MUST)** A card's More: Resume / Go to it, Play from the start, Show in folder, Add to playlist…, Like /
  Unlike, Info, Remove from Recent. Home's own: All recent, Browse Files, Show hidden folders, Clear recent… (asked
  twice), Settings, Quick settings.
- **H7 (MUST)** With nothing played yet Home is an empty state offering Browse Files. With the play history off it
  says so.
- **H8 (MUST)** Settings › Files & history: **Keep play history** (off also deletes it), **Network files in
  Recent**, **Clear play history** (places are kept), **Remember last folder**.

### 2.4 The playing screen

Read: FEATURES.md "Controls › While playing", "Chapters".

- **U11 (MUST)** Shown for a song and a video alike: where it plays from and its place in the list ("3 / 12", in
  the list's own order even with Shuffle), the title, its state (Playing, Paused, or the browser that plays it),
  the time played, left (at the current speed) and total.
- **U12 (MUST)** Transport: **Play / Pause** (A), **back 5 s / on 10 s** (LEFT / RIGHT, held to repeat),
  **Previous / Next** (L / R), **previous / next chapter** (L2 / R2), **volume** (UP / DOWN).
- **U13 (MUST)** The progress bar seeks only when the finger lifts: sliding moves the place on from where it was,
  a tap jumps there, a touch alone changes nothing. Every slider in the app works this way.
- **U14 (MUST)** A second row: **Like**, **Add to playlist**, **Sleep timer**, **Stop**.
- **U15 (MUST)** Five chips say how it is set, and each opens its own sheet. A video: Subtitles, Audio, Picture,
  Speed, Repeat. A song: Equalizer, Sound FX, Display, Speed, Shuffle. Repeat and Shuffle change in place. A chip
  whose value is not the normal one is highlighted, so it cannot go unnoticed.
- **U16 (MUST)** **Speed**: 0.5× to 2.5×, for songs and videos.
- **U17 (MUST)** The **Next line** names what plays after this: its length or place ("2 of 7", "shuffled"), "A new
  shuffled round", "Nothing after this", or "This song again" under Repeat One.
- **U18 (MUST)** **List** (**Y**, or the Next line): **Up next** and **Chapters**, with Shuffle's switch and Repeat
  in its header. Up next is the list that plays, in its own order, the playing one marked; choosing a row plays it
  as picking it from its list would. A row's More: Play from here, Remove from list, Autoplay on / off. On a
  playlist's item, List opens that playlist's own page instead, on the item.
- **U19 (MUST)** **Chapters** (videos, and audiobooks, which play as music): previous chapter goes to the start of
  the current one when more than 5 s into it, else to the one before. Next chapter on the last one does nothing; it
  never runs into the next file. A note names the chapter on each jump, and only then.
- **U20 (MUST)** **More** (**X** or SELECT): the five chips, Lock touch, Screen off, Sleep timer, Info, Stop, Like,
  Add to playlist…, Show in folder, and Play on… while a dashboard page that can play is open.
- **U21 (MUST)** **Volume** steps five at a time. Past 100% the player adds its own gain up to **Max volume**
  (100, 120 or 150%), with a warning the first time past 120%; going down takes the gain off first. A held press
  going up stops at 100%. The boost starts again at 100% each time the app opens.
- **U22 (MUST)** **Info**: file, size, length, resolution, codecs, frame rate, bitrate, audio format, every track,
  the tags.
- **U23 (MUST)** Back leaves the screen and keeps playing (S6). Stop stops.

### 2.5 Like and Add to playlist

Read: FEATURES.md "Like and Add to playlist".

- **U24 (MUST)** A song or a video can be liked; photos and folders cannot. A like belongs to the file, wherever it
  plays from. Like is on the playing screen (its key; **L3**), in More, and on any card's or row's More.
- **U25 (MUST)** Liking adds to **Liked** and notes "Added to Liked"; again removes it. A liked file wears a heart
  in Files, Network, Home, playlists and Music.
- **U26 (MUST)** **Add to playlist…** opens a picker: New playlist… first, then playlists by last change. One that
  already has the item says so; choosing it asks **Add again?**.
- **U27 (MUST)** Add to playlist… is offered for: what plays, a file, a selection, a folder, an album, an artist, a
  Recent card, a playlist's ticked items.

### 2.6 Sound

Read: FEATURES.md "Sound: equalizer and effects".

- **U28 (MUST)** The equalizer and the effects change music only (songs, audiobooks). A video's sound is never
  changed.
- **U29 (MUST)** **Equalizer**: ten bands, 31 Hz to 16 kHz, ±12 dB, heard at once. Twelve built-in presets; loud
  ones are turned down a little so they don't distort. A changed preset becomes **Custom**, keeps playing, and is
  remembered. It can be saved as the user's own (named, 24 characters at most, not a built-in's name), renamed,
  deleted, reset.
- **U30 (MUST)** **Effects**: None, Room, Concert hall, Church, Cave, Wide stereo, Headphones (crossfeed). The
  effect is separate from the equalizer's switch.
- **U31 (MUST)** Both hold across songs, lists, screens and restarts. Changing them never interrupts the song.

### 2.7 Sleep timer

Read: FEATURES.md "Sleep timer".

- **U32 (MUST)** Choices: pause after 15, 30, 45, 60 or 90 min, **End of this song** (video; chapter where there
  are chapters), Off. Setting one replaces a running one and counts from now, playing or paused.
- **U33 (MUST)** While it runs, what is left shows on the playing screen's Sleep key and as a badge on every page.
- **U34 (MUST)** The last minute fades the player's own volume to silence; the system volume does not move. A card
  counts down. **10 more min** (A; the snooze setting: 5, 10, 15 or 30) or **off** (B); the volume returns within a
  second. End of this song has no fade.
- **U35 (MUST)** At its end it pauses, at the place where the fade began. The display turns off and the handheld
  sleeps 3 s later, unless a key or touch comes first (setting **When the sleep timer ends**: Sleep or Pause). A
  copy, a move or a download in progress keeps it awake, paused.
- **U36 (MUST)** Stop, any sleep, and a quit turn it off. If the list ends first, the last minute starts then.

### 2.8 Settings that change behaviour

Read: FEATURES.md "Settings", "More" (Lid, Power key, Volume keys, Headphones out, Sleep).

- **U37 (MUST)** Settings opens from any screen (**START**) and closes back to where the user was.
- **U38 (MUST)** Playback: **Remember position**, **Remember audio track**, **Remember subtitles** (V3–V6), **Max
  volume** (U21), **Button hotkeys** (off: buttons can't pause, skip or close while something plays).
- **U39 (MUST)** **When the lid closes**: **Pause** (default) or **Keep playing**. With Pause, closing pauses and
  opening keeps it paused. With Keep playing and something loaded, playback goes on with the lid shut, and:
  - the power key plays and pauses; held 2 s it sleeps the handheld (setting: Play / pause, or Sleep);
  - a volume key pressed is one volume step; held 0.6 s it is next / previous (setting: Volume and skip, or Volume
    only);
  - the shoulder keys are Ignored (default), act on a 0.6 s hold, or act as usual;
  - everything else is ignored.
- **U40 (MUST)** Headphones pulled out, Bluetooth headphones gone, or a USB sound card unplugged pauses. Plugging
  back in does not play.
- **U41 (MUST)** The handheld does not idle-sleep while a song or video plays (paused is not playing), while a file
  job or a download runs, or on the charger. With nothing playing it sleeps after the idle minutes, counted from
  the last key, touch or page turn.
- **U42 (MUST)** In incognito, a lid closing or a sleep does **Close all** (default: stop everywhere, close books
  and photos, go Home, leave incognito), **Nothing**, or **Quit**. Close all and Quit win over Keep playing.


### 2.9 Details and metadata

Source: FEATURES.md "In the file list", "The Videos section" (All), "The Music section", "The Books section",
"Photos", "More" (Info). What the app knows about a file, where it says it, and how that knowledge is kept fresh.

- **DT1 (MUST)** Every file row says what it is (folder, video, song, photo, book) and its size. A folder row says
  how much is under it where the section counts (`42 videos`, `2 albums · 21 songs`).
- **DT2 (MUST)** Songs and videos also show their **length** (`3:34 · 3.5 MB`), and one left part-way shows where
  (`at 12:03 / 1:45:00`, with a bar); one played through shows a tick. Lengths fill in a moment after a folder
  opens, the visible rows first, and are kept, so a folder opened before shows them at once next time. A file whose
  format keeps no length in its header (MPEG-TS, MPEG-PS/VOB, raw AAC), a broken file, and a network file show only
  their size. Nothing stalls while lengths are read.
- **DT3 (MUST)** The item under the cursor has a **details view** beside the list while nothing plays (it gives way
  to what plays): a file's kind and size in Files; a video's frame, where it was left (`left at 6:12 of 9:56`,
  `watched`, `not played yet`), and its facts: **Length** (with its chapter count), **Size**, **Picture** (codec and
  size, `H.264 · 1920 × 816`), **Changed**, **Audio** (track languages and layout, `English 5.1, Italian`),
  **Subtitles** (`English, Spanish + 6`) and its folder; an album with its art, artist and year; a book with its
  cover; a setting with its help.
- **DT4 (MUST)** Video thumbnails and facts are made once in the background (a frame a tenth of the way in, a third
  if that one is black) and kept in a bounded cache, least recently looked at going first; a file changed on the
  card is read again. Nothing is made while a video plays or a file opens; what is kept still shows. The kind's
  mark stands in until a picture lands, and for good where there is none.
- **DT5 (MUST)** Playing a file corrects what is kept: the exact length, a subtitle file added beside it, the real
  track list. The next look shows the correction.
- **DT6 (MUST)** **Info** (in every item's More, and on the playing screen) is the full sheet:
  - any file: its kind, size, where it is, and whether it can be changed (read-only card, network)
  - a media file: grouped under **File**, **Video**, **Audio** and **Subtitles**, each track with language and format
  - while it plays, also: resolution, codecs, frame rate, bitrate, audio format, every track, the tags, and how
    decoding is keeping up (dropped frames)
  - a photo: its size, format, and when and with which camera it was taken
  - a book: its file details as above; a manga series: description, author and status (§9).
- **DT7 (MUST)** Song **tags** (title, artist, album, year, disc, track) drive the Music library and
  every place a song is named: rows, Now playing, Recent ("songs titled by their tag"), search. A song without tags
  goes by its file name in its folder's album. Tag text in an old code page shows as the right characters. Art
  comes from the picture in the file, else a `cover.*`, `folder.*` or `front.*` beside it.
- **DT8 (MUST)** A book's details come from the file itself (EPUB metadata, a comic's `ComicInfo.xml`) or the
  catalog it came from (author, year, language, tags, summary, formats). A book with no cover of its own gets one
  drawn from its title.
- **DT9 (SHOULD)** Names and tags in any script the app supports display correctly (Latin, Cyrillic, Greek, CJK,
  Thai, Arabic, Hebrew, Hindi); text with kana takes the Japanese forms of its kanji.

---

## 3. Files

Read: FEATURES.md "What it plays", "Finding something to play" (order, lengths), "In the file list", "Copy, move,
rename, delete", "Files: Play next", "Search".

### 3.1 Browsing

- **F1 (MUST)** Files' first page lists the places: internal storage, a second card when present, and the Videos
  shortcut. Each shows free room, used of total, and turns red when nearly full (under a tenth, or under 1 GB).
  **Network** is a tab beside it (§4).
- **F2 (MUST)** Folders first, then files, in natural order (episode 2 before episode 10). There is no other sort
  in Files. Every file is listed, each kind with its icon and its size.
- **F3 (MUST)** Songs and videos show their length, filled in after the folder opens and kept for the next visit.
  A file with no readable length shows only its size; so do network files. A file left part-way shows where.
- **F4 (MUST)** A list opens where the user left it. Back goes up one folder. An empty folder offers Go up and Send
  files.
- **F5 (MUST)** **Refresh** reads the folder again (More, or pull down).
- **F6 (MUST)** **Hide folder** hides a folder from the list (a `.hidden` file in it). **Show hidden folders**
  (More, or Settings) lists them again so they can be unhidden.
- **F7 (MUST)** A folder that can't be written says **Read only**; Move, Rename, Delete and Hide are dimmed with
  the reason.
- **F8 (MUST)** There is no New folder on the handheld (the web dashboard has it).

### 3.2 What opening a file does

| Kind | Opening it |
|---|---|
| Video, song | Plays it, with the folder's other videos and songs after it (F9) |
| Photo | Opens the photo viewer on the folder's photos (§7) |
| TXT, text EPUB | Opens the text reader at the kept place (§8) |
| PDF, comic EPUB | Opens the page reader at the kept place (§8) |
| CBZ, CBR | Opens the page reader, when the Manga reader is turned on; otherwise says to turn it on (B5) |
| Playlist file | Opens the playlist |
| Anything else | Says nothing here opens it |

- **F9 (MUST)** A folder plays as one list: its videos and songs only, never its photos, documents or other files.
  Next and Previous step it, and the next one starts when one ends.
- **F10 (MUST)** A file the handheld can't play: picked, it stops with a note. Reached by Next, Previous or an
  end, it is skipped with "… can't be played · skipped".
- **F11 (MUST)** Choosing the playing file's row goes back to it (U3). **Play from the start** is in its More.

### 3.3 More, select mode and file operations

- **F12 (MUST)** A file's More: Play from the start / Open, **Play next**, Add to playlist…, Like / Unlike, Go to
  album / Go to artist (a song), Info, Copy…, Move…, Rename…, Delete. The folder's: Select files, Play all, Shuffle
  play, Add folder to playlist…, Refresh, Hide folder, Show hidden folders.
- **F13 (MUST)** **Play next** queues the file right after the one playing (with Shuffle: next in the shuffled
  order). With nothing playing it plays the file.
- **F14 (MUST)** **Select mode** (**Y**, or a hold on a file): tick and untick; all / none (SELECT); then
  **Playlist**, **Copy**, **Move** or **Delete** for everything ticked. Back leaves it.
- **F15 (MUST)** **Copy… / Move…** hold the item (or the selection) while the user walks to the target folder, on
  any card or a connection. A bar says what is held. **Copy here / Move here** (SELECT) drops it; Cancel lets go.
  This is the app's cut, copy and paste.
- **F16 (MUST)** Nothing is ever replaced: a clash becomes "name (2)".
- **F17 (MUST)** A move within one card is instant. A copy, or a move across cards, shows a job sheet with progress
  and can be cancelled. Nothing half-copied is left. A move deletes its original only once the copy is whole.
- **F18 (MUST)** Before a copy: is there room, and is a file of 4 GB or more being put on a FAT card.
- **F19 (MUST)** A selection goes one file after another under one job sheet. Cancel stops after the file being
  written; the ones before it are done, and the message says how many.
- **F20 (MUST)** **Rename…** types the new name. **Delete** asks, naming the file, with Cancel focused.
- **F21 (MUST)** **What is playing can't be moved, renamed or deleted** until it is stopped; the rows say why.
- **F22 (MUST)** A file elsewhere in the playing list that is deleted or renamed leaves the list, and playback is
  not disturbed.
- **F23 (MUST)** A file job runs behind playback and never pauses it. It keeps the handheld awake (setting **Stay
  awake for copies and downloads**).
- **F24 (MUST)** **Show in folder** (from the playing screen, a card, a playlist item, Music, Videos, Books) opens
  Files at the file's folder with the cursor on it. Back from there returns where it was asked.
- **F25 (MUST)** A card pulled out: its place reads "Card out"; its files in Recent and playlists are marked gone
  with the reason, never removed unasked (H5, L18).

### 3.4 Search

- **F26 (MUST)** Search (**L3** on a list, or its key) searches the library: artists, albums, songs (title, artist,
  album, then file name), Music and Videos folders at any depth, videos, and the Books shelf. Not Files' other
  folders and not network folders.
- **F27 (MUST)** It is a tool, not a section: Back returns where the user was. The last query is kept; the empty
  field rests on the last eight searches (none kept in incognito).
- **F28 (MUST)** Results: tabs All, Music, Videos, Books with counts; sections in the order Artists, Albums, Music
  folders, Songs, Video folders, Videos, Books. Under All a section shows its first three and a See all row.
  Names that start with the text come first. Case and accents never matter.
- **F29 (MUST)** A result opens as its section would: a song or a video plays with its folder as the list, a book
  opens at its place, an album, artist or folder opens its page. Back from there returns to the results.
- **F30 (MUST)** Typing: the text field opens at once. Delete on an empty field closes it; Done (**START**) shows
  the results; Edit (**Y**) on the results opens the field again with the query. A new search starts on All. Recent
  searches can be cleared (**Clear recent searches**).
- **F31 (MUST)** Order within a section: an artist by name; albums by name, then the albums of an artist the text
  names ("lanterns": The Lanterns, then their albums); a folder by its own name (the Music and Videos folders
  themselves are never results); a song by title first, then those found only by artist or album words, then those
  found only by file name (extension off, `_ - .` read as spaces). A section with nothing is left out.
- **F32 (MUST)** See all: under All, a section that shows only its first three ends with **See all N songs**; opening
  it switches to that kind's tab at that section. The Music and Videos tabs list their sections whole.
- **F33 (MUST)** Returning: Back from an opened result lands on the results with the cursor on the row that was
  opened. From deeper inside an opened Music folder, Back first climbs back to that folder. Going to another section
  directly ends the link: that section is then its own, and Back no longer leads to the results.
- **F34 (MUST)** Each row says what it is: an artist its album and song counts, an album its artist and song count,
  a folder how much is under it at any depth (and its parent when it is not directly in Music or Videos).
- **F35 (MUST)** While the library is first being read, a notice row says so and results fill in as they come.
  Nothing found shows what was searched, says Files' other folders and network folders are not searched, and offers
  **Try another** (edit the query) and **Browse Files**.
- **F36 (MUST)** Searching never touches playback: what plays goes on, and picking a result is the only thing that
  can start something.
- Other searches are their own and behave as described in their sections: a catalog's **Search this catalog**
  (§8.7) and a manga source's Search (§9.1).

---

## 4. Network folders

Read: FEATURES.md "Network folders".

- **N1 (MUST)** A connection is SMB or FTP (FTPS too). Saved with a name, address, optional port and start folder,
  and an account or guest. **Find on the network** lists computers nearby; **Test connection** tries one before it
  is saved. A connection can be edited, tested, deleted (asked twice).
- **N2 (MUST)** Passwords are stored sealed with a key only this handheld has. They are never shown, and never part
  of a path, a list or a log.
- **N3 (MUST)** A connection's folder is the Files page: the same rows, select mode and More.
- **N4 (MUST)** Network files play like local ones without being copied: the folder is the list, subtitles and a
  cover beside a file are found, Recent lists them, and they resume.
- **N5 (MUST)** The player reads ahead, so a short drop doesn't stop it ("Buffering"). A connection lost for 20 s,
  or a server that can't be reached, **stops on that file** ("Lost the connection", "Can't reach it") and offers
  **Retry**, which plays from where it stopped. It never skips on through the rest of the list.
- **N6 (MUST)** A network book, document or comic is copied to the card first (with progress), then opens. The kept
  copies total 2 GB at most, oldest out first.
- **N7 (MUST)** Copy, Move, Rename and Delete work between a card and a connection, and between connections, by the
  same rules as F15–F21. Nothing half-copied is left on either side.
- **N8 (MUST)** A song from a network folder shows its visualizer still.

---

## 5. Playlists

Read: FEATURES.md "Playlists" (all subsections), "Like and Add to playlist".

- **L1 (MUST)** A playlist is an ordered list of videos and songs. It can mix local and network files. No photos.
  The same file can be in it twice. It holds 2,000 items; an add past that adds what fits and says so.
- **L2 (MUST)** **Liked** is built in and listed first. Only Like adds to it (newest first). It can be reordered but
  not renamed or deleted. Its Remove is **Unlike**. It holds 2,000; one more lets the oldest go.
- **L3 (MUST)** **New playlist…** asks a name: 40 characters at most, no "/", not one already used (capitals don't
  count).
- **L4 (MUST)** A playlist's menu: Play, Shuffle play, Rename…, Delete playlist (asked twice), Remove duplicates,
  Remove missing. Deleting a playlist leaves its files where they are.

**Adding**

- **L5 (MUST)** From anywhere: Add to playlist… (U26, U27). From Files: select mode's Playlist; a folder's Add
  folder to playlist…. From inside a playlist: Add files… and Add folder…, which open the file list to tick from.
- **L6 (MUST)** A folder adds only the files directly in it, in the folder's order. Photos are skipped, and the note
  says how many.

**Playing**

- **L7 (MUST)** Choosing an item plays the playlist from there. **Play** starts at the top. **Shuffle play** turns
  Shuffle on (the setting, S14) and starts at a random item.
- **L8 (MUST)** Next and Previous step it as a folder. With Repeat All it starts again after its last item.
- **L9 (MUST)** An item's More: Play from here, **Play next**, Move, Remove from playlist, Show in folder.
- **L10 (MUST)** The playing playlist is marked in the list of playlists, and its playing row shows where it has
  got to.

**Editing**

- **L11 (MUST)** Select mode: tick items, all / none; then **Remove** (asked twice; the files stay), **Move**, or
  **Add to…** another playlist.
- **L12 (MUST)** **Move**: the ticked items gather into one block that moves a row, a page, or to the top or foot,
  then is put down or put back. A single row can be dragged by its grip.
- **L13 (MUST)** **Remove duplicates** keeps the first of each. **Remove missing** takes out items whose file is on
  no card now, after saying how many. Network items are never taken out by it.
- **L14 (MUST)** A change is saved about a second after it is made, and on leaving. Each playlist is an `.m3u` file.

**Editing the list that plays**

- **L15 (MUST)** Editing the playlist that is playing changes what plays next, and nothing restarts: items added
  after the last one play after it, removed ones are skipped, moved ones play in their new place. With Shuffle,
  added items play after the rest of the round.
- **L16 (MUST)** **Remove from list** in Up next takes the item out of the list that plays only; the playlist's file
  is unchanged, and the row says so. Removing the playing item goes on to the next; with none after it, it stops.
- **L17 (MUST)** The queue is the list that plays. There is no separate queue: **Play next** (F13, L9) puts an item
  after the current one in that list.

**Missing items**

- **L18 (MUST)** An item whose file is gone (deleted, its card out, its connection deleted) reads **Gone**. While
  the playlist plays, Next and Previous skip gone local files with a note. A gone item offers Remove from playlist.

---

## 6. Music and Videos

### 6.1 The Music library

Read: FEATURES.md "The Music section", "Music".

- **M1 (MUST)** Four views: **Albums**, **Artists**, **Playlists** (§5), **Folders**. The library is every song
  under the folders named Music or Musics at the top of each card, however deep. A song elsewhere is not listed
  here: it is in Files, plays the same, and Search finds it. There is no list of all songs.
- **M2 (MUST)** The library fills by itself. While a card is first read a notice counts its progress, and the lists
  fill in. Pull to refresh reads the cards again. With no Music folder the page says so and offers Browse Files.
- **M3 (MUST)** **Tags**: title, artist, album, year, disc and track. A song without tags goes by its file name,
  in its folder's album. Tag text in an old code page is shown as the right characters.
- **M4 (MUST)** **Art**: the picture in the file, else `cover.*`, `folder.*` or `front.*` beside it, else a drawn
  record. It is decoded in the background; a placeholder stands in until it arrives.
- **M5 (MUST)** An **album**: its songs in disc, track and name order. Play (from the first song), a song (from
  that song), Shuffle. An **artist**: everything of theirs by album and track, then their albums newest first.
  **Folders**: the Music folders as folders; a song plays with its folder's songs as the list.
- **M6 (MUST)** A music video in a Music folder belongs to Music: it sits among the album's songs, marked, and
  plays as one item of that list.
- **M7 (MUST)** The album and the row that play are marked in every view.
- **M8 (MUST)** **Play random** plays 50 songs of the library (music videos left out), none twice, as a list named
  Random.
- **M9 (MUST)** **Autoplay** (on by default): music started from the Music section plays on past its end. When the
  list's last song starts, 10 more songs not yet in the list are added in random order. Never for playlists, Files,
  Videos, or under Repeat All / One. Added songs sit under their own heading in Up next and stay until removed;
  turning Autoplay off never takes them out.
- **M10 (MUST)** A row's More: Add to playlist…, Like / Unlike, Show in Files; an album's or artist's adds all its
  songs.

### 6.2 A song playing

- **M11 (MUST)** A song opened from a list starts from its beginning. Remember position is for videos.
- **M12 (MUST)** A list plays song after song with no action from the user. At the end, Repeat off: S9. (The app
  makes no promise of gapless joins, and has no lyrics.)
- **M13 (MUST)** **Display** has four modes, one always in use: Album art only, Art + visualizer, Visualizer only,
  None. Title, artist and album are always shown. A song with no art shows a placeholder in the same arrangement.
- **M14 (MUST)** **Visualizer**: fifteen styles, drawn in the theme's colours at the visualizer frame rate (30, 45
  or 60). They follow the music's spectrum and stay still in silence. Changing mode or style, or to None and back,
  never interrupts the sound. A style no longer offered reads as Peaks.
- **M15 (MUST)** **Ambient mode** (on by default): the song's art, blurred and muted, is the backdrop behind the
  player and the pages while a song plays; text keeps its contrast. A new song's art cross-fades in. Art with no
  usable colour, or none, falls back to a plain ground. Never behind a book, a comic, a photo or a video.
- **M16 (MUST)** A title too long for its place scrolls once or twice, then rests (setting **Scroll long titles**).
- **M17 (MUST)** Audiobooks (M4B) play as music, with chapters (U19).

### 6.3 Music in the background

- **M18 (MUST)** A song plays on behind every page, and under a photo, a book, a comic and the Manga reader.
  Nothing is asked, and the reader never pauses or quiets it.
- **M19 (MUST)** Under a reader or a photo the song is sound only: its visualizer rests.
- **M20 (MUST)** In a reader or the photo viewer the buttons are theirs. The song is reached through Quick
  settings' Now playing block (U8), and its Open goes to the playing screen; Back returns to the page.

### 6.4 The Videos library

Read: FEATURES.md "The Videos section".

- **V1 (MUST)** Three views: **All** (by name), **Folders**, **Not finished** (newest first). The library is every
  video under the folders named Videos or Movies at the top of each card. A video elsewhere is in Files; one inside
  a Music folder belongs to Music.
- **V2 (MUST)** A row shows length, where it was left, a tick when played through, a Playing / Paused mark, its
  folder, size and date, and a thumbnail (a frame from a tenth in; a third if that is black). Thumbnails and facts
  are made once in the background and kept. Nothing is made while a video plays or a file opens.
- **V3 (MUST)** Choosing a video plays it from where it was left, with the view's rows as the list. More: Play
  from the start, Add to playlist…, Like, Show in Files, Info, Copy…, Move…, Rename…, Delete, and **Sort** (Name,
  Newest first, Biggest first; Not finished keeps its own order).

### 6.5 A video playing

Read: FEATURES.md "Controls › While playing", "Picture size", "Chapters".

- **V4 (MUST)** **Resume** (Remember position, on): reopening a video continues where it stopped. A video played
  through starts again. Play from the start ignores the place.
- **V5 (MUST)** **Audio**: the file's tracks. With Remember audio track, each file keeps its track, and a new file
  starts in the language chosen last.
- **V6 (MUST)** **Subtitles**: Off, the tracks in the file (SRT, ASS/SSA, PGS, VobSub, VTT), and files beside it
  (`movie.srt`, `movie.en.ass`). Remember subtitles works as for audio. **Subtitle style** (font, size, colour,
  border, text encoding) applies to plain subtitles; styled ones keep their own look.
- **V7 (MUST)** Changing a track, the picture size or the speed never reopens the file.
- **V8 (MUST)** **Picture**: Fit (whole picture, bars), Fill (cropped), Stretch. **Adjust**: Brightness, Contrast,
  Saturation, Gamma, kept for every video, never applied to a photo.
- **V9 (MUST)** Seeking: U12, U13. Chapters: U19. Speed: U16. Shuffle and Repeat: S14.
- **V10 (MUST)** Videos are decoded by the CPU. A file that takes a moment shows Loading; **Info** shows how it
  keeps up. The app never freezes while a file opens.

### 6.6 A video in the background

- **V11 (MUST)** Leaving the playing screen keeps the video playing, picture and sound, while the user browses.
- **V12 (MUST)** Under a **photo**: the sound goes on; the picture is neither shown nor decoded. The photo closed,
  the picture is back where the video has got to.
- **V13 (MUST)** Under a **text or a PDF**: the reader shows its pages; the video's sound goes on, and the video
  keeps decoding unseen.
- **V14 (MUST)** A **comic or Manga** asks first (B25, R24).
- **V15 (MUST)** End of a video's list, Repeat off: it stops. If the playing screen was up, the user is back in
  the list on that file. If they were browsing, a note says **Finished** and the list stays put.

---

## 7. Photos (brief)

Read: FEATURES.md "Photos", "Controls › Looking at a photo", "Photo viewer's More".

- **P1 (MUST)** A photo opens in a viewer of its own. Previous / next step the folder's photos (held to keep
  going). Zoom: 100, 150, 200, 300, 400, 600, 800%; one action toggles 200% and the whole photo. A zoomed photo
  pans. Rotate turns a quarter. **Shown**: Fit or Fill.
- **P2 (MUST)** The next photo opens at the same zoom and corner (setting **Keep zoom between photos**).
- **P3 (MUST)** Sideways camera photos are shown upright. Animated GIFs play.
- **P4 (MUST)** Photos are not in the session, not in Recent, and keep no place. Back closes on one press, to where
  the photo was opened.
- **P5 (MUST)** **Slideshow** (More, with more than one photo): the next photo every 5 s; it ends at the last photo
  and when the viewer closes.
- **P6 (MUST)** More also has Info, Show in folder, Photo settings, and for a photo on a card Copy…, Move…, Delete.
- **P7 (MUST)** A photo stops nothing: a song plays on, a video's sound plays on (V12), a list goes on to its next
  item. A slideshow and a song run together.

---

## 8. Books and documents

Read: FEATURES.md "The Books section", "Catalogs (OPDS)", "Documents" (all subsections), "Comics ask before
stopping a video".

### 8.1 The Books section

- **B1 (MUST)** Three tabs: **Reading now** (every book with a place kept, newest first, with how far in),
  **Shelf** (every book, by name), **Catalogs** (§8.7). Books opens on Reading now while a book is in progress.
- **B2 (MUST)** The shelf holds EPUB, PDF and comics (CBZ, CBR) lying under the folders named Books, Ebook or
  Ebooks. Not TXT. A book opened from elsewhere stays in Files and Recent, never here.
- **B3 (MUST)** A cover is the book's own (an EPUB's cover, a PDF's or comic's first page), decoded in the
  background. A book with none gets one drawn from its title, the same wherever it shows.
- **B4 (MUST)** Choosing a book opens it at its place. More: **Read from the start** (the place forgotten), Info,
  Show in Files.

### 8.2 Opening and places

- **B5 (MUST)** Files lists and opens every document. A **comic (CBZ, CBR) needs the Manga reader turned on**;
  without it Files says to turn it on. A comic EPUB and a PDF open without it.
- **B6 (MUST)** Every document opens where it was left and goes into Recent with its place ("7% read", the page).
- **B7 (MUST)** A PDF locked with a password says so and does not open.
- **B8 (MUST)** Back from a reader returns to where the document was opened (Files, the shelf, Recent).

### 8.3 The text reader (TXT, text EPUB)

- **B9 (MUST)** The text scrolls: a few lines, a screenful, or smoothly; a bar shows how far through and jumps
  anywhere.
- **B10 (MUST)** A TXT of any size opens at once and jumps anywhere at once: only the text shown is ever read. Its
  encoding is found by itself, and can be set by hand.
- **B11 (MUST)** An EPUB keeps its headings, paragraphs, bold and italic, quotes and pictures, in the reader's own
  font and colours. **Contents** lists its chapters.
- **B12 (MUST)** **Book mode**: the text as pages, turned instead of scrolled, with the place shown on each page.
  Pages are made from where the reader is, never from the start of the book.
- **B13 (MUST)** **Bookmarks**: add one here (kept with its first words), list them in reading order, go to one,
  delete one (asked twice).
- **B14 (MUST)** **Find** (**L3**): goes to the next match from here, round past the end, every match marked; next
  and previous step them. A long search shows progress and can be stopped.
- **B15 (MUST)** **Text options**: View (Scroll, Book mode), Font, Text size (five), Line spacing, Margins, Colours
  (Match theme, Dark, Light, Sepia, Black), Encoding (TXT). They are kept for the next file; Settings › Reading
  holds the defaults.

### 8.4 The page reader (PDF, comic EPUB, CBZ, CBR)

- **B16 (MUST)** A page at a time, sharp at any zoom: each page is drawn for the size it is shown at.
- **B17 (MUST)** Layouts: **Single page**, **Vertical scroll**, **Fullscreen** (the pages take the whole display;
  the controls show when asked and go after four seconds untouched). The layout and the fit are kept for the next
  document. Setting **PDF opens as**.
- **B18 (MUST)** Back / on moves through a zoomed page first, then to the next page; previous / next page go
  straight to it. Zoom in / out; **Page fit** Page or Width; **Turn** a quarter at a time.
- **B19 (MUST)** **Pages**: every page small; choosing one goes there. A page slider goes far quickly.
- **B20 (MUST)** **Bookmark this page** is in More, kept with the document's bookmarks.
- **B21 (MUST)** More: Info, Show in folder, Light & filter, Reading settings.

### 8.5 Brightness while reading

- **B22 (MUST)** Every reader has **Brightness & filter**: the display's light (10–100%), **Extra dim** (the pages
  themselves darkened 10–80%, kept for every reader), and **Filter** (Off, Warm, Warmer, Dim; each reader keeps its
  own). While Extra dim or a filter is on, the reader says so.
- **B23 (MUST)** The controls dim after a while untouched while reading (setting **Dim the controls while
  reading**; a touch lifts it and still turns the page).

### 8.6 Reading while something plays

- **B24 (MUST)** A song plays on under every reader (M18–M20). A video's sound plays on under a text or a PDF (V13).
- **B25 (MUST)** **Comics ask before stopping a video.** A comic (CBZ, CBR, a comic EPUB) opened from Files, Recent
  or a connection while a video plays or is paused asks: **Stay** (focused; Back) or **Stop video & open comic**.
  On stop, the video's place waits in Continue. **Don't ask again** stops the video without asking from then on.
  Music and photos are not affected.
- **B26 (MUST)** In a reader the direction keys are the reader's (lines, zoom, turns), not the volume. Volume is
  the volume keys and Quick settings.
- **B27 (MUST)** What played when a book opened is in the same state when it closes, unless the user changed it.

### 8.7 Catalogs (OPDS)

- **B28 (MUST)** A catalog is an OPDS 1.2 server books are downloaded from, straight into a Books folder, so they
  are on the Shelf at once. Add one by address (name, optional account), **Test** it, edit it, remove it (the books
  stay). **Try Gutenberg** saves a public one. A Calibre server on the network is offered by itself.
- **B29 (MUST)** A catalog shows its folders, then books as covers or a list, the next page loading by itself.
  **Search this catalog** where the catalog has a search. A book already downloaded says **On card**; one in no
  readable format says **Can't open**.
- **B30 (MUST)** A book's page: cover, author, summary, its formats (EPUB first), and **Download**, with where it
  saves and the room left. One download at a time, with progress; cancel leaves nothing half-saved; leaving the
  page leaves it running. When whole, the key becomes **Read**.
- **B31 (MUST)** More: Download again, Download every format, Show in Files, Info, Delete from the card… (only the
  files this catalog downloaded).
- **B32 (MUST)** The sign-in is sent only when the catalog asks, and only to the catalog's own host. Passwords are
  sealed and never logged.
- **B33 (MUST)** A catalog that doesn't answer says why and offers Try again. Downloads go on behind playback.

---

## 9. The Manga reader

**Implementation may be deferred; the spec stays complete.**

Read: FEATURES.md "Extensions", "The Manga reader" (all of it), "Manga settings"; `docs/design/manga.md` §5
(sources, sandbox), §6 (storage), §7 (threads).

**Extensions, in one paragraph.** The Manga reader is an extension: off until turned on in **Manage extensions**,
where turning it off hides and stops it and deletes nothing. A **source** is a small script that knows one site:
its lists, its search, a series' chapters, a chapter's page addresses. Sources are installed from **repositories**,
which the user adds by address. Banana Player names, ships and checks none, and every list says so. Script sources
run in a sandbox (no file or system access, public addresses only, memory and time caps: manga.md §5.4).
Repositories in a second format need the optional **Extension support** download: a separate engine that takes
about 30 s to start and about 300 MB of memory while one of its sources is open. The app never names what is in it.

### 9.1 The app

- **R1 (MUST)** Four tabs: **Library**, **History**, **Browse**, **Downloads** (with a count while any are queued).
- **R2 (MUST)** Series come from four places and are read the same way afterwards:
  1. the **Manga** folder of each card: a folder of pictures is a chapter; a folder of chapters is a series; a CBZ,
     CBR or PDF is a chapter (alone in the Manga folder: a series of one); one level of volume folders;
     `ComicInfo.xml` gives the title, the numbers and the direction; chapters are listed in reading order;
  2. a saved **network connection** (§4): a folder laid out like a Manga folder opens as a series; a chapter is
     copied into the page cache first, then read;
  3. a saved **server** (Komga, Kavita, OPDS): its password or key sealed, never in a list, link or log;
  4. an installed **source**: Popular, Latest, Search, and the source's own Filters.
- **R3 (MUST)** **Library**: covers, each with its unread count. A series found on a card is in the library to
  start with; a source's series enters it by the heart. After reading, the series moves to the front. **Remove
  missing** takes out series whose files are on no card now, on a second press.
- **R4 (MUST)** **History**: one row a series, newest first, with the chapter, the page and how far. Choosing it
  continues at that page. It can be cleared (asked twice). With **Reading history** off it stays empty; places and
  read marks are kept either way.
- **R5 (MUST)** A **series page**: **Resume** (which names its target), and for a source's series **Get**, **Info**
  and the heart; then the chapters, each showing its state. Resume opens the chapter the user was in, else the
  first unread, else the first. A single-file series opens straight in the reader.
- **R6 (MUST)** A source's series is shown from what was kept when last fetched. Nothing is asked of a source by
  itself: only **Check** asks again, and it replaces the kept list when the answer comes. A list 6 hours old or
  more says when it was checked. A failed check keeps the list and says so.
- **R7 (MUST)** **Sources** (from Browse): **Installed**, **Available**, **Repositories**. Add a repository by
  address; install, update, uninstall (asked twice); search and filter Available. Removing a repository asks
  whether its sources go too. **Adult sources** are hidden until Manga settings shows them. An installed source no
  repository lists any more is marked **Obsolete**; its series keep their chapters and downloads.
- **R8 (MUST)** Series and progress are keyed by a hashed id or a network path without credentials.
- **R9 (MUST)** A series that can't open now stays in Library and History, dimmed, with the reason ("source
  removed", "not on a card").

### 9.2 Chapters and downloads

- **R10 (MUST)** **Download** on a source's series: This chapter, Next 5 unread, All unread, Choose chapters…. The
  sheet says how much it will take, where known, and the room left.
- **R11 (MUST)** The queue runs one chapter at a time, two pages at once. A chapter already here or queued is never
  picked twice. A **Failed** one retries from the page it stopped on. A **Paused** one resumes only when picked by
  name.
- **R12 (MUST)** A chapter's row says its state: **Queued**, pages done (12/40), **Paused**, **Failed** (with why),
  **On card**.
- **R13 (MUST)** **Downloads** lists the queue, then what is on the card by series with sizes. Pause / Resume, Pause
  all, Retry failed, Clear failed; Remove from the queue and Delete from the card are chosen twice.
- **R14 (MUST)** Downloads resume where they stopped after a pause, a lost connection or a quit. They keep the
  handheld awake while they run.
- **R15 (MUST)** A downloaded chapter opens from its file, with no network and without waiting for the engine.
- **R16 (MUST)** A chapter read online is fetched as the reader needs it (**Preload**: 2, 3 or 6 pages ahead) and
  kept in the **page cache** (100 MB, 300 MB or 1 GB; least recently read out first; **Clear cache** empties it).
- **R17 (MUST)** A source that needs a browser check says so plainly and offers Try again. It never hangs.
- **R18 (MUST)** A chapter or Resume chosen while the engine starts shows a waiting state with a count ("usually
  about 30 s") and opens by itself when ready. Back cancels. No other key acts meanwhile.

### 9.3 Read marks and bookmarks

- **R19 (MUST)** Each chapter has a place (its page; in Vertical scroll also the place inside the page), a read
  mark and a time. A read chapter is dimmed and ticked; a started one shows its page; the one Resume opens has a
  dot.
- **R20 (MUST)** A chapter is marked read or unread by hand (**X** on it; **Mark read** in the reader's More).
  Held, **Read marks** offers this chapter, **Mark previous as read**, and **Mark all as read** (or unread). Each
  is one change and one save.
- **R21 (MUST)** A downloaded chapter and its online twin share one place, one read mark, one History row and one
  set of bookmarks, whichever way it is opened.
- **R22 (MUST)** A cover's unread count follows the marks.
- **R23 (MUST)** **Page bookmarks**: up to 200 a chapter, kept with the place, marked on the Pages grid and listed
  in its Bookmarks tab.

### 9.4 Reading

- **R24 (MUST)** **Manga asks before stopping a video.** No video plays in the Manga reader or while the extension
  engine runs. While a video plays or is paused, opening Manga asks **Stay** (focused; Back) or **Stop video & open
  Manga**, with **Don't ask again** (setting **Manga and a video**). The place is kept as Stop keeps it, and
  Continue reads **Stopped for Manga**. Any other way in stops the video as Stop would, with a note.
- **R25 (MUST)** The reader shows the page, with its controls: the series and chapter, "Page 4 of 12", the reading
  mode, a page slider, and keys for the chapter before, **Pages**, **View**, **Fullscreen**, **Light**, the chapter
  after.
- **R26 (MUST)** What the reader does:

  | Function | Button |
  |---|---|
  | Forward / back: a screenful, then the page | RIGHT / LEFT (**Swap Left/Right** turns them round) |
  | Previous / next page, straight to it | L / R |
  | Previous / next chapter | L2 / R2 |
  | Zoom in / out, 100 to 800%; never scrolls | UP / DOWN |
  | 200% or back to the fit | A |
  | Scroll (Vertical scroll), or pan a page that doesn't fit | the stick; a drag |
  | Turn the page a quarter turn | L3 |
  | The Pages grid (thumbnails, Bookmarks tab) | Y |
  | View: Layout, Reading mode, Page fit, Zoom, Swap, Light & filter | START |
  | More: Mark read, Get this chapter, Bookmark this page, Info, Chapters, Manga settings | X |
  | Fullscreen on / off | SELECT |
  | Back to the chapters, the place kept | B |

- **R27 (MUST)** **Reading modes**: Right to left, Left to right, Vertical scroll (the default). A series keeps its
  own once chosen; a chapter whose `ComicInfo.xml` says right-to-left opens that way when the series has none.
- **R28 (MUST)** **Page fit**: Page, Width, Fill. It applies at once.
- **R29 (MUST)** **Layouts**: the page with its controls; **Fullscreen** (the pages take the whole display, the
  controls shown on request); **Book** (held sideways, a spread of two pages, the spread following the reading
  mode; a double page drawn as one picture is shown as one spread; turns animate unless switched off). Book is kept
  for the series; the layout carries to the next chapter (**Open fullscreen**).
- **R30 (MUST)** At a chapter's end a card names the next chapter, and forward opens it. Back on a chapter's first
  page opens the one before at its last page. The last chapter says "You're caught up".
- **R31 (MUST)** A source's chapter still being fetched says so; one that didn't open says why and offers Try
  again. A page not yet decoded says Loading.

### 9.5 Manga and what plays

- **R32 (MUST)** Arriving on the Extensions page starts and stops nothing. Only opening Manga does (R24).
- **R33 (MUST)** A song plays on under every Manga page and the reading page; nothing is asked. A photo is never
  asked about either.
- **R34 (MUST)** In the reader every button is the reader's. The song is reached through Quick settings' Now
  playing block, which is on every Manga page, the reading page included.
- **R35 (MUST)** A video started outside Manga while the engine runs stops the engine at once. Otherwise the engine
  stops five minutes after Manga is left.
- **R36 (MUST)** Coming back to Extensions lands on Manga where the user left it, unless a video plays.
- **R37 (MUST)** Downloads run on behind a song, behind other sections, and with the reader closed.
- **R38 (MUST)** Incognito keeps nothing in History; places and read marks still work.

### 9.6 Manga settings

- **R39 (MUST)** The reader's own page, not part of the app's Settings: Reading mode, Page fit, Swap Left/Right,
  Wide pages, Chapter and page in Book, Page turn animation, Open fullscreen, Preload, Page cache, Clear cache,
  Extension support, Adult sources, Reading history, Secure DNS, Manga and a video. Values and defaults: FEATURES.md
  "Manga settings".

---

## 10. Acceptance scenarios

Each is run by hand. "Plays on" means: no gap, the clock keeps running, the same item.

**The session**

1. Play a song from Files. Leave the playing screen. Open Music, Search, Settings, then Home. The song plays on
   through all of it; each page shows the Now playing key and the chip on its row.
2. From Home, open Now playing (SELECT). The playing screen shows that song, not from its start. Back: Home again,
   the cursor where it was.
3. Stop. The sound ends; Home's Continue card says Resume with the place; Resume continues from there.
4. Turn Shuffle and Repeat All on. Restart the app. Play another folder: both are still on, and the folder's list is
   shown in its own order.
5. Let a three-song album run out with Repeat off and Autoplay off. The last song is shown at 0:00, paused. Play
   starts it again.
6. Let a video's folder run out while browsing Files. A note says Finished; the list has not moved.
7. Twelve seconds into a song press Previous: it restarts. Again within 5 s: the song before. Twelve seconds into a
   video press Previous: the video before. On the first video: "This is the first one".
8. Press Next fifteen times quickly. One file loads: the one fifteen on.

**Files and network**

9. Try to delete the playing file. Delete is dimmed and says why. Stop, and it can be deleted.
10. Copy a file into a folder that has one of the same name. Both are there; the new one is "name (2)".
11. Copy a large file to the other card while a song plays, and cancel half-way. The song played on; nothing
    half-copied is left.
12. Tick five files, Move, walk to another folder, Move here. All five are there and gone from the first folder.
13. With a song playing, choose Play next on another file. When the song ends, that file plays, then the list goes
    on.
14. Hide a folder: it leaves the list. Show hidden folders: it is back and can be unhidden.
15. Search for part of an artist's name. The artist comes before their albums; opening an album and pressing Back
    returns to the results.
16. Play a song from a network folder and turn the server off. Within about 20 s: "Lost the connection", stopped on
    that song, Retry offered. Nothing else in the folder was tried.
17. Pull the second card out. Its Recent cards are dimmed with "Card 2 is out", not removed. Put it back: they open.

**Playlists**

18. Like the playing song: "Added to Liked", the heart shows on its row in Files. Like it again: removed.
19. Add a song to a playlist that already has it: "Add again?" is asked.
20. Play a playlist. Add a song to its end, remove the one after the current, move another up. Nothing restarts;
    Next follows the edited order.
21. In Up next, remove the playing row: the next one plays. The playlist's own page still has the removed item.
22. Delete a file that is in a playlist. Its row reads Gone, and Next skips it with a note. Remove missing takes it
    out after saying how many.
23. Try to rename or delete Liked: not offered.

**Music and videos**

24. Play an album from Music with Autoplay on. When its last song starts, ten songs appear under their own heading
    in Up next, and the music goes on past the album.
25. While a song plays, step the Display modes and visualizer styles. The sound never breaks.
26. Set an equalizer preset and an effect, leave the player, play another list, restart the app. Both still apply.
    Play a video: its sound is unchanged by them.
27. Set a 15-minute sleep timer. In the last minute the sound fades and the system volume does not move; 10 more
    min brings it back. At the end it is paused where the fade began.
28. Stop a video part-way, play something else, open the video again: it continues where it stopped, with the audio
    track and subtitles chosen before.
29. Change subtitles, audio track, picture size and speed while a video plays. The video never reopens.
30. With a song playing, open a video. The video plays; the song is in Recent.

**Photos, books and comics**

31. With a song playing, open a photo, zoom, start a slideshow, close. The song played on, and went on to its next
    song by itself.
32. With a video playing, open a photo and close it. The sound never stopped; the picture is back, further on.
33. With a song playing, open a TXT, add a bookmark, use Find, switch to Book mode, close. The song played on. Open
    the TXT again: it is at the place it was left, and the bookmark is listed.
34. With a video playing, open a PDF. The page shows and the video is heard. Open Now playing: the video shows.
    Back: the PDF page again.
35. With a video playing, open a CBZ. A sheet asks Stay / Stop video & open comic, Stay focused. Stay: the video
    plays on. Again, with Stop: the comic opens, and Continue has the video at its place.
36. With the Manga reader turned off, open a CBZ from Files: it says to turn the Manga reader on. A PDF opens.
37. Download a book from a catalog, leave its page while it downloads, come back: it finished, is on the Shelf, and
    Read opens it.
38. Pull the headphones out while a song plays: it pauses. Plug them in: it stays paused.

**The Manga reader** (when it is built)

39. Play an album, read a chapter from the Manga folder in each layout and reading mode. The song plays on; Quick
    settings pauses and skips it from the reading page.
40. Play a video and open Manga. It asks, Stay focused. With Stop: Manga opens and Continue reads Stopped for Manga.
41. Mark previous as read on chapter 5: chapters 1 to 4 are ticked in one step, and the cover's unread count
    follows. Resume names the next unread chapter.
42. Queue five chapters from a source, turn Wi-Fi off mid-way, then on. The failed one says why and retries from
    the page it stopped on. Read a downloaded chapter with Wi-Fi off: it opens at once, and its online twin shows
    the same place and mark.
43. With the engine running, play a video from Files. The video plays; the engine has stopped.
