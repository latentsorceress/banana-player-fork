# Banana Player: media behaviour

How Banana Player's media player behaves around Files, Playlists, Music, Videos, Photos, Books and the Manga
reader. It describes what the app does today, as rules that can be tested. **MUST** is a rule a check fails on.
**SHOULD** is the default.

It describes behaviour, not layout: what plays, what is heard, what each action does, what survives what. Where a
button is the behaviour, the rule names the function first and the button after it. Text in quotes is what the app
says.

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
  1. **Stop** (the playing screen's Stop key; Stop in the Now playing key's menu). It ends it on every output.
  2. A **video's** list reaching its end with Repeat off.
  3. The playing file deleted.
  4. Quitting the app.
  5. The cases below that say "stops" in so many words (a comic or Manga over a video; a network file that errors;
     a list in which nothing can play).
- **S8 (MUST)** Stop keeps the place: Home's Continue card resumes it (by the rule in V4). Stop also keeps the
  chosen output, Shuffle and Repeat. Stop turns a running sleep timer off.
- **S9 (MUST)** A song's list ending closes nothing: the last song stays loaded at 0:00, paused, and Play starts it
  again from its beginning.
- **S10 (MUST)** Sound never starts on its own. After a wake, a lid opening, headphones going back in, or a
  browser output going away, playback is paused until the user presses Play.
- **S11 (MUST)** A Stop aimed at an item that has since been replaced is rejected, not applied to the new item.
- **S12 (MUST)** A file that failed to open is not kept in the background: leaving its error stops it.

### 1.3 Lasting settings

- **S13 (MUST)** **Output** is one value and moves only by an explicit choice (Play on…; a hold of Play, which
  takes playback over from a browser). A file the chosen output can't play goes to the handheld for that item only.
- **S14 (MUST)** **Shuffle** and **Repeat** (Off / All / One) are settings, not per-list state. They hold for every
  folder, playlist and file played next, from any screen, and after a restart. They apply to videos as to songs.
- **S15 (MUST)** Shuffle never reorders a list on screen. Next and an item's end go to a random item not played
  this round; Previous goes back the way it came. The item playing when Shuffle is switched plays on. With Repeat
  All each round is followed by a new random one, never the same item twice in a row. With Repeat off the list ends
  once everything has played.
- **S16 (MUST)** **Repeat One**: an item's end plays it again from 0:00. Next and Previous still step.
- **S17 (MUST)** One rule for Previous, wherever it is pressed: a song 5 s or more in restarts first; before that
  it goes to the file before. A video always goes to the video before. On the first item with nothing to do,
  nothing happens but "This is the first one". Repeat All goes round to the last item instead; so does Repeat One
  for a song, but not for a video.
- **S18 (MUST)** Next on the last item with Repeat off does nothing but "This is the last one".
- **S19 (MUST)** Next and Previous play the item they land on, even when playback was paused.
- **S20 (MUST)** A file that can't be played: picked, it stops with a note. Reached by Next, Previous or an end,
  it is skipped with "… can't be played · skipped". A list in which nothing plays stops once each was tried.

### 1.4 What is not in the session

- **S21 (MUST)** Photos never enter the list that plays. They have a viewer and a list of their own (§7).
- **S22 (MUST)** Reading is not playback. A book's or a chapter's place, bookmarks and options belong to the reader.
  Opening or closing one changes nothing in the session, except a comic or Manga over a video (B41, R55).
- **S23 (MUST)** The sleep timer pauses (never stops) and is never saved (§2.7).

### 1.5 What plays over what

| Opened → while ↓ | A song | A video | A photo | A text or a PDF | A comic or Manga |
|---|---|---|---|---|---|
| **A song plays** | replaces it | replaces it | song plays on | song plays on | song plays on |
| **A video plays** | replaces it | replaces it | sound on; picture not shown or decoded | sound on; picture not shown (it still decodes) | **asks**: Stay / Stop video & open |

- **S24 (MUST)** "Replaces" is one change with no question: the new item's list becomes the list, and the old
  item's place goes to Recent.
- **S25 (MUST)** While a photo or a page is open, opening the playing screen shows the video again; Back returns to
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
  in Quick settings' Now playing block (U9).
- **U6 (MUST)** Short messages ("Added to Liked", "This is the first one") are one note, shown about 3 s, red for a
  failure. Loading and Buffering are one state card.
- **U7 (MUST)** Back at a section's home (Home, Files' places, Network, the list of playlists, each section's first
  page) asks "Quit Banana Player?" with Cancel focused.

### 2.2 Quick settings

Read: FEATURES.md "Quick settings".

- **U8 (MUST)** Quick settings opens from any screen, readers and the playing screen included (**F**, pressed alone).
  The same key, Back, or a tap outside closes it.
- **U9 (MUST)** Its first block is **Now playing**: art, title, artist, time, a progress line, the state marks
  (speed, Repeat one, the EQ, "Playing in <browser>"), and Previous, Play / Pause, Next. Choosing it plays or
  pauses; LEFT / RIGHT seek 5 s back and 10 s on; L / R step from any row; opening it goes to the playing screen.
  A hold on Play takes playback over from a browser. With nothing loaded it is idle ("Nothing playing"), its keys
  dimmed, and the cursor passes it.
- **U10 (MUST)** Then **Volume** and **Brightness** (the system's own levels, kept after a restart), the **Web
  dashboard** switch, **Incognito mode**, **Screen off now** (the display turns off and the sheet closes; U48) and
  **Quit**, which quits at once with no question.
- **U11 (MUST)** **Incognito**: while on, nothing played or read goes into Recent or Manga's History. Places,
  bookmarks, read marks, playlists, Liked and downloads work as usual. It is never saved: off at every start. The
  web dashboard is off while it is on.

### 2.3 Home and Recent

Read: FEATURES.md "Finding something to play".

- **H1 (MUST)** Home's **Continue** card is the last **song or video** played, never a book. A video left part-way
  (by V4's rule): where it was, and **Resume**. Otherwise **Last played**, and **Play**; a song always counts as
  played. Playing now: **Now playing** with its time and state, and Pause / Play on its key without leaving Home;
  choosing the card goes to the playing screen.
- **H2 (MUST)** A video the Manga reader or a comic stopped reads **Stopped for Manga**, with "Stopped at 6:12 /
  9:56 · <place>", until it plays again or something else is played.
- **H3 (MUST)** If the card's file is missing, the card shows the reason, dimmed, with no Resume. Choosing it opens
  its More with **Remove from Recent** first. Removed, the card falls back to the next song or video in Recent.
- **H4 (MUST)** **Recent** lists what was played or read, newest first. A song or video says "Played · 3:34" or
  "6:12 / 9:56". A book says "Page N / M", "N pages" (never opened), "N% read" or "Not started". A song is titled
  by its tag where the library has read it.
- **H5 (MUST)** Filters: All, Videos, Music, Books, each with its count (L / R step them). A filter that becomes
  empty falls back to All. Recent keeps the last 100 of each kind, so one kind never pushes another out. Photos
  never go in.
- **H6 (MUST)** **All recent** groups its rows under Today, Yesterday and Earlier.
- **H7 (MUST)** While Home or All recent is shown its order stays put; what was played comes to the front the next
  time it opens.
- **H8 (MUST)** A song opened from Recent plays in the list it played from (a playlist by name, an album, an
  artist, a Music folder, Play random with what Autoplay added, a folder of Files), in the same order. If that
  list is gone or no longer holds the song, a note says why (the playlist is gone, "no longer in <list>", the
  folder, album or artist is gone, "Its list is gone") and the song plays alone.
- **H9 (MUST)** A file that is deleted, moved by other means, or on a card that is out stays in Recent, dimmed,
  with the reason ("Not on this handheld any more", "Card 2 is out"). It is never removed unasked. Network files
  are never judged missing; one whose connection was deleted is left out. Files in a hidden folder are left out
  unless Show hidden folders is on.
- **H10 (MUST)** **Clear missing** shows in Home's More only when some are gone, with their count. It removes the
  deleted ones, not those of a card that is only out: "Removed N missing files from Recent".
- **H11 (MUST)** A card's More: Resume / Go to it, Play from the start, Show in folder, Add to playlist…, Like /
  Unlike, Info, Remove from Recent. On a book's card Like and Add to playlist are dimmed ("Songs and videos"), and
  Play from the start forgets its place. Home's own: All recent, Browse Files, Show hidden folders, Clear recent…
  (asked twice), Settings, Quick settings.
- **H12 (MUST)** Home's shortcuts: **Shuffle Liked** (plays Liked shuffled; until something is liked it is **Browse
  Files**), **Web dashboard**, **All recent**.
- **H13 (MUST)** With nothing played yet Home is an empty state offering Browse Files and Web dashboard. With the
  play history off it says so.

### 2.4 The playing screen

Read: FEATURES.md "Controls › While playing", "Chapters".

- **U12 (MUST)** Shown for a song and a video alike: where it plays from and its place in the list ("3 / 12", in
  the list's own order even with Shuffle), the title, its state (Playing, Paused, or the browser that plays it),
  the time played, left (at the current speed) and total.
- **U13 (MUST)** Transport: **Play / Pause** (A), **back 5 s / on 10 s** (LEFT / RIGHT, held to repeat),
  **Previous / Next** (L / R), **previous / next chapter** (L2 / R2), **volume** (UP / DOWN).
- **U14 (MUST)** The progress bar seeks only when the finger lifts: sliding moves the place on from where it was,
  a tap jumps there, a touch alone changes nothing. Every slider in the app works this way.
- **U15 (MUST)** Four keys of its own: **Like**, **Add to playlist**, **Sleep timer**, **Stop**. They are not in
  More.
- **U16 (MUST)** Five chips say how it is set, and each opens its own sheet. A video: Subtitles, Audio, Picture,
  Speed, Repeat. A song: Equalizer, Sound FX, Display, Speed, Shuffle. Repeat and Shuffle change in place. A chip
  whose value is not the normal one is highlighted, so it cannot go unnoticed.
- **U17 (MUST)** **Speed**: five choices, 0.5×, 1×, 1.5×, 2×, 2.5×, for songs and videos, with the note "Speed
  1.5×". It holds from item to item while the app runs and is not saved: 1× after a restart.
- **U18 (MUST)** The **Next line** names what plays after this: its length or place ("2 of 7", "shuffled"), "A new
  shuffled round", "Nothing after this", or "This song again" under Repeat One.
- **U19 (MUST)** **List** (**Y**, or the Next line): **Up next** and **Chapters**, with Shuffle's switch and Repeat
  in its header. Up next is the list that plays, in its own order, the playing one marked; choosing a row plays it
  as picking it from its list would. A row's More: Play from here, Remove from list, Autoplay on / off. On a
  playlist's item, List opens that playlist's own page instead, on the item.
- **U20 (MUST)** **Chapters** (videos, and audiobooks, which play as music): previous chapter goes to the start of
  the current one when more than 5 s into it, else to the one before; before the first chapter it goes to the
  file's start ("Start of the file"). Next chapter on the last one does nothing; it never runs into the next file.
  A note names the chapter on each jump, and only then. With none: "No chapters in this file".
- **U21 (MUST)** **More** (**X** or SELECT): the five chips, Lock touch, Screen off, Sleep timer, Info, Show in
  folder, **Autoplay** (a song; it toggles in place), and Play on… only while a dashboard page that can play is
  open.
- **U22 (MUST)** **Lock touch**: locked, the on-screen controls do nothing and the buttons still work. A
  one-second hold on the lock, or More › Unlock touch, unlocks.
- **U23 (MUST)** **Volume** steps five at a time. Past 100% the player adds its own gain up to **Max volume**,
  with a warning the first time past 120%; going down takes the gain off first. A held press going up stops at
  100%. The boost starts again at 100% each time the app opens.
- **U24 (MUST)** While a browser is the output, volume changes that browser's volume (0–100, five a press), not
  the handheld's, and the boost does not apply.
- **U25 (MUST)** While a browser plays, the state names it and Play reads "Hold: play it here"; the hold takes
  playback over. A page that waits for a tap before it may play says so.
- **U26 (MUST)** A network item that errors stops with "Can't play this file", "Lost the connection" or "Can't
  reach it". Play becomes **Retry**, which resumes where it stopped (N13).
- **U27 (MUST)** Back leaves the screen and keeps playing (S6). Stop stops.

### 2.5 Like and Add to playlist

Read: FEATURES.md "Like and Add to playlist".

- **U28 (MUST)** A song or a video can be liked; photos, books and folders cannot. A like belongs to the file,
  wherever it plays from. Like is on the playing screen (its key; **L3**), in the Now playing key's menu, and on a
  card's or row's More.
- **U29 (MUST)** Liking adds to **Liked**: "Added to Liked". Again: "Removed from Liked". A save that fails:
  "Couldn't save Liked". A liked file wears a heart in Files, Network, Home, playlists and Music.
- **U30 (MUST)** **Add to playlist…** opens a picker: New playlist… first, then playlists by last change. One that
  already has the item says so; choosing it asks **Add again?**.
- **U31 (MUST)** Add to playlist… is offered for: what plays, a file, a selection, a folder, an album, an artist, a
  Recent card, a playlist's ticked items.

### 2.6 Sound

Read: FEATURES.md "Sound: equalizer and effects".

- **U32 (MUST)** The equalizer and the effects change music only (songs, audiobooks). A video's sound is never
  changed.
- **U33 (MUST)** **Equalizer**: ten bands, 31 Hz to 16 kHz, ±12 dB, heard at once. A double-tap on a band sets it
  to 0 dB. Twelve built-in presets; loud ones are turned down a little so they don't distort. A changed preset
  becomes **Custom**, keeps playing, and is remembered.
- **U34 (MUST)** **Save** writes over the user's own preset it came from; after a built-in it makes a new one,
  named (24 characters at most, not a built-in's name). Options: All presets, Save as new preset, Rename, Delete
  (asks), Reset (back to the preset's own values).
- **U35 (MUST)** **Effects**: None, Room, Concert hall, Church, Cave, Wide stereo, Headphones (crossfeed). The
  effect is separate from the equalizer's switch.
- **U36 (MUST)** Both hold across songs, lists, screens and restarts. Changing them never interrupts the song. A
  note says when the preset, the effect, or the equalizer's on / off changes.

### 2.7 Sleep timer

Read: FEATURES.md "Sleep timer".

- **U37 (MUST)** Choices: pause after 15, 30, 45, 60 or 90 min, **End of this song** (video; chapter where there
  are chapters), Off. The sheet opens on the one in use, or on 30 min. Setting one replaces a running one and
  counts from now, playing or paused: "Sleep timer · 30 min · pauses at 22:17". Off: "Sleep timer off".
- **U38 (MUST)** While it runs, what is left shows on the playing screen's Sleep key and as a badge on every page.
  The sheet can add the snooze to a running one. Snoozing End of this song makes it a length counted from the
  song's end.
- **U39 (MUST)** The last minute fades the player's own volume to silence; the system volume does not move. A card
  counts down ("Sleeping in 0:48"). Only three things act then: **snooze** (A), **off** (B), and the volume. The
  volume returns within a second. End of this song has no fade.
- **U40 (MUST)** At its end it pauses, at the place where the fade began. The display turns off and the handheld
  sleeps 3 s later (setting **When the sleep timer ends**). A key or touch in those 3 s wakes the display, calls
  the sleep off, and leaves it paused. A copy, a move or a download in progress keeps it awake, paused (while
  **Stay awake for copies and downloads** is on).
- **U41 (MUST)** After the timer's pause, the first key shows "Paused by the sleep timer" and "A plays", and still
  does its job.
- **U42 (MUST)** Stop, any sleep, and a quit turn it off. If the list ends first, the last minute starts then.
  With the lid shut under Keep playing, the power key in the last minute is the snooze.

### 2.8 Settings that change behaviour

Read: FEATURES.md "Settings", "More" (Lock, Screen off, Lid, Power key, Volume keys, Headphones out, Sleep).

- **U43 (MUST)** Settings opens from any screen (**START**) and closes back to where the user was.
- **U44 (MUST)** The settings, their values and defaults:

  | Setting | Values (default first) | What it changes |
  |---|---|---|
  | Remember position | On / Off | V4 |
  | Remember audio track | On / Off | V6 |
  | Remember subtitles | On / Off | V7 |
  | Max volume | 120% / 100% / 150% | U23 |
  | Button hotkeys | On / Off | Off: buttons can't pause, skip or close while something plays |
  | Music display | Art + visualizer / Album art only / Visualizer only / None | M21 |
  | Visualizer style | Ribbon / fourteen more | M22 |
  | Visualizer frame rate | 45 / 30 / 60 | M22 |
  | Ambient mode | On / Off | M23 |
  | Autoplay | On / Off | M12 |
  | Scroll long titles | On / Off | M24 |
  | Keep zoom between photos | On / Off | P3 |
  | A drag moves | The box / The photo | P2 |
  | Font, Text size, Line spacing, Margins, Colours | Serif, Large, Normal, Normal, Match theme | B17: defaults for every text |
  | Text opens as | Scroll / Book mode | B13 |
  | PDF opens as | Single page / Strip | B24 |
  | Comics open as | Strip / Single page | B24 |
  | Dim the controls while reading | 1 min / Never / 15 s / 30 s / 2, 5 min | B30 |
  | Remember last folder | Off / On | Files opens where the user last was |
  | Show hidden folders | Off / On | F8 |
  | Keep play history | On / Off | Off also deletes Recent |
  | Network files in Recent | On / Off | Off also removes the ones there |
  | Clear play history | (an action, asked twice) | Places are kept |
  | Screen off (music) | 30 s / Never / 15 s / 1, 2, 5 min | U49 |
  | Screen off (video) | 30 s / Never / 15 s / 1, 2, 5 min | U49 |
  | Dim before turning off | On / Off | U50 |
  | Stay awake for copies and downloads | On / Off | U53 |
  | When the lid closes | Pause / Keep playing | U45 |
  | Power key, lid shut | Play / pause / Sleep | U46 |
  | Volume keys, lid shut | Volume and skip / Volume only | U46 |
  | Shoulder keys, lid shut | Ignored / Hold / As usual | U46 |
  | Lid or sleep in incognito | Close all / Nothing / Quit | U54 |
  | When the sleep timer ends | Sleep / Pause | U40 |
  | Sleep timer snooze | 10 / 5 / 15 / 30 min | U38, U39 |

  The Manga reader's settings are its own (R59).
- **U45 (MUST)** **When the lid closes**. Pause: closing pauses and the handheld sleeps; opening keeps it paused.
  Keep playing: while something is loaded, playback goes on with the lid shut and the handheld does not sleep. The
  first start with no value saved asks once (Pause first) and says where to change it.
- **U46 (MUST)** With the lid shut under Keep playing and something loaded:
  - the power key plays and pauses; held 2 s it sleeps the handheld. While a browser is the output, it takes
    playback to the handheld ("Playing on the handheld");
  - a volume key pressed is one volume step; held 0.6 s it is next / previous, one step a hold;
  - the shoulder keys do nothing, act on a 0.6 s hold, or act at once, by their setting;
  - everything else is ignored.
- **U47 (MUST)** Headphones pulled out, Bluetooth headphones gone, or a USB sound card unplugged pauses, when the
  handheld itself plays. Plugging back in does not play. Headphones connecting while something plays move the
  sound there without changing play, pause or the place.
- **U48 (MUST)** **Screen off** (More, or Quick settings' Screen off now) turns the display off. On the playing
  screen the playback buttons keep working with it off (play / pause, seek, volume, previous / next, chapters,
  Like); any other key or a touch turns it on and does nothing else. On any other page any key only turns it on.
- **U49 (MUST)** The display also turns off by itself after the **Screen off (music)** or **(video)** time with no
  key or touch, on any page, but only while something plays (not paused, loading or in error), and not while a
  photo or a comic is shown, a slideshow runs, or text entry or a dialog is open.
- **U50 (MUST)** **Dim before turning off**: for the last 5 s before U49 the display dims smoothly to a third. A
  key or touch then only brings it back. It applies only when the time is longer than 5 s.
- **U51 (MUST)** The handheld does not idle-sleep while: a song or video plays (paused is not playing), a
  dashboard page plays or was used in the last 2 minutes, a file job or a download runs (U53), or the charger is
  in. With nothing playing it sleeps after the system's idle minutes, counted from the last key, touch or page
  turn.
- **U52 (MUST)** Waking leaves what was paused paused (S10).
- **U53 (MUST)** **Stay awake for copies and downloads**: on, a copy, a move, a book or chapter download, or an
  update holds off the sleep until it is done. Off, the handheld may sleep mid-job.
- **U54 (MUST)** In incognito, a lid closing or a sleep does **Close all** (stop everywhere, close books and
  photos, go Home, leave incognito), **Nothing**, or **Quit**. Close all and Quit win over Keep playing.
- **U55 (MUST)** **Text entry** is one component everywhere a name, an address, a password or a search is typed.
  Delete removes a character and, on an empty field, closes it keeping what was there before. Done submits. A
  password shows as stars; a port takes digits only.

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
  shortcut (which shows the storage it is on). Each shows free room and used of total, in the 1000s printed on a
  card's box, and turns red with "nearly full" under a tenth or under 1 GB free. **Network** is a tab beside it
  (§4).
- **F2 (MUST)** A place's details: where it is and its filesystem, "Read-only" when it is, free and used room, and
  what fills it split into Videos, Music, Books and Other with counts and sizes (one piece until the library has
  been read). A card that is out reads "Card out".
- **F3 (MUST)** Folders first, then files, in natural order (episode 2 before episode 10). There is no other sort
  in Files. Every file is listed, each kind with its icon and its size, except names starting with a dot, which
  are never listed.
- **F4 (MUST)** Lengths and places on rows: DT2.
- **F5 (MUST)** A list opens where the user left it. Back goes up one folder. An empty folder offers Go up and Send
  files.
- **F6 (MUST)** **Refresh** reads the folder again (More, or pull down).
- **F7 (MUST)** **Hide folder** hides a folder (a `.hidden` marker file in it). Its contents stay out of Recent
  (H9). If the last remembered folder is hidden, Home opens instead.
- **F8 (MUST)** **Show hidden folders** (More, or Settings) lists them again; a hidden folder's More then reads
  **Show folder**. A change that fails: "Couldn't change the folder: is the card read only?".
- **F9 (MUST)** A folder that can't be written says **Read only**; Move, Rename, Delete and Hide are dimmed with
  "This folder is read only", and nothing can be copied into it.
- **F10 (MUST)** There is no New folder on the handheld (the web dashboard has it).
- **F11 (MUST)** A card taken out while the user is inside it: "The card was taken out: its folders come back when
  it's in again", and the list goes back to the places. Its files in Recent and playlists are marked gone, never
  removed unasked (H9, L21).

### 3.2 What opening a file does

| Kind | Opening it |
|---|---|
| Video, song | Plays it, with the folder's other videos and songs after it (F12) |
| Photo | Opens the photo viewer on the folder's photos (§7) |
| TXT, text EPUB | Opens the text reader at the kept place (§8) |
| PDF, comic EPUB | Opens the page reader at the kept place (§8) |
| CBZ, CBR | Opens the page reader, when the Manga reader is turned on; otherwise says to turn it on (B7) |
| Playlist file | Opens the playlist |
| Anything else | Says nothing here opens it |

- **F12 (MUST)** A folder plays as one list: its videos and songs only, never its photos, documents or other
  files. Next and Previous step it, and the next one starts when one ends.
- **F13 (MUST)** Choosing the playing file's row goes back to it (U3).

### 3.3 More and select mode

- **F14 (MUST)** A file's More: **Open** (a document, a folder) or **Play from the start** (a song, a video),
  **Play next**, Add to playlist…, Like / Unlike (only what can be liked), Info, Copy…, Move…, Rename…, Delete. Go
  to album and Go to artist are listed for a song but disabled ("Comes with Music").
- **F15 (MUST)** The folder's More: Select files, **Play all N**, **Shuffle play**, Add folder to playlist…,
  Refresh, Hide folder, Show hidden folders.
- **F16 (MUST)** **Play all N** counts only videos and songs and starts at the top. **Shuffle play** turns Shuffle
  on (the lasting setting) and starts at a random item. With none: "Nothing to play here".
- **F17 (MUST)** **Play next** queues the file right after the one playing ("Plays next"; with Shuffle: next in the
  shuffled order). With nothing playing, or only a photo shown, it plays the file.
- **F18 (MUST)** **Select mode** (**Y**, or a hold on a file): tick and untick; all / none (SELECT); then
  **Playlist**, **Copy**, **Move** or **Delete** for everything ticked; More adds Info for the row under the
  cursor. Back leaves it.
- **F19 (MUST)** Only files and folders inside a card's folder or a usable server folder can be ticked: not the
  places, Home, Recent or the connections ("Nothing to select here").
- **F20 (MUST)** Playlist takes only the ticked videos and songs ("Playlists take videos and songs"), in the order
  they were ticked.
- **F21 (MUST)** **Show in folder** (from the playing screen, a card, a playlist item, Music, Videos, Books) opens
  Files at the file's folder with the cursor on it. Back from there returns where it was asked.
- **F22 (MUST)** **Info** on a file: Name, Kind (Folder, Video, Song, Photo, Comic, PDF, Book (EPUB), Text, or
  "File (.ext)"), Size (a folder: its total and file count), Length, Where, Modified, Path. A network file adds
  Access: "Read and write" or "Read only (for this account)". A file gone meanwhile: "It isn't there any more".

### 3.4 Copy, move, rename, delete

- **F23 (MUST)** **Copy… / Move…** hold the item (or the selection) while the user walks to the target folder, on
  any card or a connection. A bar says what is held. **Copy here / Move here** (SELECT) drops it; Cancel lets go.
  This is the app's cut, copy and paste.
- **F24 (MUST)** A copy or a move never replaces anything: a clash becomes "name (2)". A copy into the same folder
  becomes "name (2)"; a move there says "It's already here".
- **F25 (MUST)** Refused, with the reason: a folder into itself ("Can't put it there"); a held item that has gone
  ("It isn't there any more"); a target on a card that is out ("The second card is out").
- **F26 (MUST)** A move within one card is instant. A copy, or a move across cards, shows a job sheet (Copying,
  Moving, Renaming, Deleting, or Opening for a network document) with progress and Cancel ("Stopping…"). Nothing
  half-copied is left. A move deletes its original only once the copy is whole.
- **F27 (MUST)** Before a copy: is there room, and is a file of 4 GB or more being put on a FAT card.
- **F28 (MUST)** A selection goes one file after another under one job sheet. Cancel stops after the file being
  written; the ones before it are done, and the message says how many.
- **F29 (MUST)** **Rename…** types the new name. Refused: an empty name, ".", "..", or one with "/" ("Type a name
  (no /)"); a leading dot ("A name starting with a dot would be hidden"); a name already there ("Something here
  already has that name": a rename never makes a "(2)"). The same name just closes.
- **F30 (MUST)** **Delete** asks in a sheet: "Delete "name"?" or "Delete N files?", saying it is removed for good,
  with Cancel focused. After: "Deleted N files", "Couldn't delete it: is the card read only?", or "Not all of it
  was deleted: X of N were removed".
- **F31 (MUST)** **What is playing can't be moved, renamed or deleted** until it is stopped ("It's playing: stop it
  first"). The same for a folder that holds it, on its own or in a selection.
- **F32 (MUST)** **A rename or a move is followed.** Recent, resume places, playlists and Liked, a document's place
  and bookmarks, and local Manga series and chapters all point at the new path. The libraries are read again.
- **F33 (MUST)** A **delete** leaves a file's entries in Recent and playlists marked gone (H9, L21). A deleted file
  elsewhere in the playing list leaves that list, and playback is not disturbed.
- **F34 (MUST)** A file job runs behind playback and never pauses it. It keeps the handheld awake (U53).

### 3.5 Search

- **F35 (MUST)** Search (**L3** on a list, or its key) searches the library: artists, albums, songs (title, artist,
  album, then file name), Music and Videos folders at any depth, videos, and the Books shelf. Not Files' other
  folders and not network folders.
- **F36 (MUST)** It is a tool, not a section: Back returns where the user was. The last query is kept; the empty
  field rests on the last eight searches (none kept in incognito). Choosing a recent search runs it; Edit (**Y**)
  puts it in the field. A search is remembered only once it is submitted or a result is opened.
- **F37 (MUST)** Results: tabs All, Music, Videos, Books with counts; sections in the order Artists, Albums, Music
  folders, Songs, Video folders, Videos, Books. Under All a section shows its first three and a See all row.
  Names that start with the text come first. Case and accents never matter.
- **F38 (MUST)** A result opens as its section would: a song or a video plays with its folder as the list, a book
  opens at its place, an album, artist or folder opens its page. Back from there returns to the results.
- **F39 (MUST)** Typing: the text field opens at once. Delete on an empty field closes it; Done (**START**) shows
  the results; Edit (**Y**) on the results opens the field again with the query. A new search starts on All. Recent
  searches can be cleared (**Clear recent searches**).
- **F40 (MUST)** Order within a section: an artist by name; albums by name, then the albums of an artist the text
  names ("lanterns": The Lanterns, then their albums); a folder by its own name (the Music and Videos folders
  themselves are never results); a song by title first, then those found only by artist or album words, then those
  found only by file name (extension off, `_ - .` read as spaces). A section with nothing is left out.
- **F41 (MUST)** See all: under All, a section that shows only its first three ends with **See all N songs**; opening
  it switches to that kind's tab at that section. The Music and Videos tabs list their sections whole.
- **F42 (MUST)** Returning: Back from an opened result lands on the results with the cursor on the row that was
  opened. From deeper inside an opened Music folder, Back first climbs back to that folder. Going to another section
  directly ends the link: that section is then its own, and Back no longer leads to the results.
- **F43 (MUST)** Each row says what it is: an artist its album and song counts, an album its artist and song count,
  a folder how much is under it at any depth (and its parent when it is not directly in Music or Videos).
- **F44 (MUST)** While the library is first being read, a notice row says so and results fill in as they come.
  Nothing found shows what was searched, says Files' other folders and network folders are not searched, and offers
  **Try another** (edit the query) and **Browse Files**.
- **F45 (MUST)** Searching never touches playback: what plays goes on, and picking a result is the only thing that
  can start something.
- Other searches are their own and behave as described in their sections: a catalog's **Search this catalog**
  (§8.6) and a manga source's Search (§9.2).

---

## 4. Network folders

Read: FEATURES.md "Network folders".

**Connections**

- **N1 (MUST)** A connection is SMB or FTP (FTPS by its Encryption row). The list is most recently used first; a
  save moves one to the top. A connection's More: Edit, Test, Delete (pressed twice).
- **N2 (MUST)** The form: Type, Server, Port, Share (SMB) or Folder (FTP), Sign in (with an account, or as a
  guest), User, Password, Name. Name is optional and defaults to "<kind> on <server>". Port defaults by type and
  follows a type change unless it was typed. An SMB Share may be "Any (choose after)": the server's shares are then
  listed at its root. Without a server: "Type the server first". Editing keeps the saved password ("Saved") unless
  a new one is typed.
- **N3 (MUST)** **Test connection**: "Testing…", then "It works" or the reason. The reasons, here and wherever a
  server fails: "No network. Is Wi-Fi on?", "Can't find <host>", "Wrong user or password", "No access here",
  "<host> isn't answering", "The connection was lost", "This folder can't be opened".
- **N4 (MUST)** **Find on the network** lists the computers sharing files nearby, by name (or address), in natural
  order: "Searching…", "No servers found", Search again, Type the address instead. Choosing one fills the form. A
  computer found by its name is found again by that name when its address changes.
- **N5 (MUST)** Passwords are stored sealed with a key only this handheld has. They are never shown, and never part
  of a path, a list or a log.

**Folders and files**

- **N6 (MUST)** A connection's folder is the Files page: the same rows, select mode and More. Adding a server folder
  or selection to a playlist reads its songs and videos first; a failure says "Couldn't add the folder: <reason>".
- **N7 (MUST)** A folder that can't be listed shows the reason and Try again. An empty one: "Nothing to play here".
  A connection deleted meanwhile: "This connection is gone".
- **N8 (MUST)** A folder the account can't write: Move, Rename and Delete refuse, and nothing can be copied in
  ("This account can't change anything in this network folder: you can copy from it, not into it").
- **N9 (MUST)** Copy, Move, Rename and Delete work between a card and a connection, and between connections, by
  the rules of §3.4. A server rename or delete says "Asking the server…". Nothing half-copied is left on either
  side. A job whose connection was deleted: "This connection is gone: add it again in Network".
- **N10 (MUST)** A network book, document or comic is copied to the card first (with progress), then opens. The
  kept copies total 2 GB at most, oldest out first. A network comic with the Manga reader off gives B7's alert.

**Playing**

- **N11 (MUST)** Network files play like local ones without being copied: the folder is the list, subtitles and a
  cover beside a file are found, Recent lists them (setting **Network files in Recent**), and they resume.
- **N12 (MUST)** The player reads ahead, so a short drop doesn't stop it ("Buffering").
- **N13 (MUST)** A connection lost for 20 s, or a server that can't be reached, **stops on that file** and offers
  **Retry**, which plays from where it stopped (U26). It never skips on through the rest of the list.
- **N14 (MUST)** A song from a network folder shows its visualizer still: the visualizer reads local files only.

---

## 5. Playlists

Read: FEATURES.md "Playlists" (all subsections), "Like and Add to playlist".

- **L1 (MUST)** A playlist is an ordered list of videos and songs. It can mix local and network files. No photos.
  The same file can be in it twice. It holds 2,000 items; an add past that adds what fits and says so.
- **L2 (MUST)** The list of playlists: Liked first, then the user's by name, each with its item count; the one that
  plays is marked.
- **L3 (MUST)** **Liked** is built in. Only Like adds to it (newest first). It can be reordered but not renamed or
  deleted. Its Remove is **Unlike**, and a tap on a row's heart unlikes. It holds 2,000; one more lets the oldest
  go.
- **L4 (MUST)** **New playlist…** asks a name: 40 characters at most, no "/", not one already used (capitals don't
  count).
- **L5 (MUST)** A playlist's menu: Play, Shuffle play, Rename…, Delete playlist (asked twice), Remove duplicates,
  Remove missing. Deleting a playlist leaves its files where they are.

**Adding**

- **L6 (MUST)** From anywhere: Add to playlist… (U30, U31). From Files: select mode's Playlist; a folder's Add
  folder to playlist…. From inside a playlist: Add files… and Add folder…, which open the file list to tick from.
- **L7 (MUST)** A folder adds only the files directly in it, in the folder's order. Photos are skipped, and the note
  says how many.

**Playing**

- **L8 (MUST)** Choosing an item plays the playlist from there. **Play** starts at the top. **Shuffle play** turns
  Shuffle on (the setting, S14) and starts at a random item.
- **L9 (MUST)** Next and Previous step it as a folder. With Repeat All it starts again after its last item.
- **L10 (MUST)** An item's More: Play from here, **Play next**, Move, Remove from playlist, Show in folder.
- **L11 (MUST)** The playing row shows where it has got to.
- **L12 (MUST)** Network items keep their subtitles and covers; the first one may start a moment later while its
  folder is read.

**Editing**

- **L13 (MUST)** Select mode: tick items, all / none; then **Remove** (asked twice; the files stay), **Move**, or
  **Add to…** another playlist.
- **L14 (MUST)** **Move**: the ticked items gather into one block that moves a row, a page, or to the top or foot,
  then is put down or put back. A single row can be dragged by its grip.
- **L15 (MUST)** **Remove duplicates** keeps the first of each. **Remove missing** takes out items whose file is on
  no card now, after saying how many. Network items are never taken out by it.
- **L16 (MUST)** A change is saved about a second after it is made, and on leaving. Each playlist is an `.m3u` file.
- **L17 (MUST)** A file renamed or moved in Files stays in its playlists and in Liked, at its new path (F32).

**Editing the list that plays**

- **L18 (MUST)** Editing the playlist that is playing changes what plays next, and nothing restarts: items added
  after the last one play after it, removed ones are skipped, moved ones play in their new place. With Shuffle,
  added items play after the rest of the round.
- **L19 (MUST)** **Remove from list** in Up next takes the item out of the list that plays only; the playlist's file
  is unchanged, and the row says so. Removing the playing item goes on to the next; with none after it, it stops.
- **L20 (MUST)** The queue is the list that plays. There is no separate queue: **Play next** (F17, L10) puts an item
  after the current one in that list.

**Missing items**

- **L21 (MUST)** An item whose file is gone (deleted, its card out, its connection deleted) reads **Gone**. While
  the playlist plays, Next and Previous skip gone local files with a note. A gone item offers Remove from playlist.

---

## 6. Music and Videos

### 6.1 The Music library

Read: FEATURES.md "The Music section", "Music".

- **M1 (MUST)** Four views: **Albums**, **Artists**, **Playlists** (§5), **Folders**. The library is every song
  under the folders named Music or Musics at the top of each card, however deep, plus the system's own music
  folder where there is one. A song elsewhere is not listed here: it is in Files, plays the same, and Search finds
  it. There is no list of all songs.
- **M2 (MUST)** The first start makes an empty Videos, Music and Books folder on the main card for each section
  that has none. Once, and never on a second card.
- **M3 (MUST)** The library fills by itself. While a card is first read a notice counts its progress, and the lists
  fill in. Pull to refresh reads the cards again. With no Music folder: "No music here yet", with Browse Files.
- **M4 (MUST)** **Where music comes from** (More; Videos and Books have the same): each folder read, with its
  count, opening in Files; one that holds nothing is dimmed.
- **M5 (MUST)** Tags and art: DT7. Art is decoded in the background; a placeholder stands in until it arrives.
- **M6 (MUST)** An **album**: its songs in disc, track and name order. Play (from the first song), a song (from
  that song), Shuffle. An **artist**: everything of theirs by album and track, then their albums newest first.
- **M7 (MUST)** **Folders**: with a Music folder on each card it opens on the two, named by card; with one, inside
  it. A folder's songs follow its subfolders. A song plays with its folder's songs as the list.
- **M8 (MUST)** A music video in a Music folder belongs to Music: it sits among the album's songs, marked, and
  plays as one item of that list.
- **M9 (MUST)** The album and the row that play are marked in every view.
- **M10 (MUST)** A row's More: Add to playlist…, Like / Unlike, Show in Files; an album's or artist's adds all its
  songs.
- **M11 (MUST)** **Play random** plays 50 songs of the library (music videos left out), none twice, as a list named
  Random.
- **M12 (MUST)** **Autoplay** (on by default): music started from the Music section plays on past its end. When
  the list's last song starts, 10 more songs not yet in the list are added in random order. Never for playlists,
  Files, Videos, or under Repeat All / One.
- **M13 (MUST)** Added songs sit in Up next under "Autoplay · songs picked for you", with Turn off. Off, the
  heading reads "Songs picked for you", with Turn on, and the list ends at its last song. Turning it off never
  takes the added songs out. Turned on while the last song plays, the 10 are added at once. Notes: "Autoplay on",
  "Autoplay off". The same switch is in the song's More and in Settings.

### 6.2 A song playing

- **M14 (MUST)** A song opened from a list starts from its beginning. Remember position is for videos.
- **M15 (MUST)** A list plays song after song with no action from the user. At the end, Repeat off: S9. (The app
  makes no promise of gapless joins, and has no lyrics.)
- **M16 (MUST)** Audiobooks (M4B) play as music, with chapters (U20).
- **M17 (MUST)** The playing screen and its sheets: §2.4. Sound: §2.6.

### 6.3 What a song shows

- **M18 (MUST)** **Display** has four modes, one always in use: Album art only, Art + visualizer, Visualizer only,
  None. Title, artist and album (with its year) are always shown. A song with no art shows a placeholder in the
  same arrangement. The Display sheet also carries the Ambient mode switch.
- **M19 (MUST)** A chapter's name shows under the title for an audiobook or a song with chapters.
- **M20 (MUST)** While Repeat is All or One, its mark shows with the song in every Display mode.
- **M21 (MUST)** The mode is a setting (**Music display**) and is kept.
- **M22 (MUST)** **Visualizer**: fifteen styles, drawn in the theme's colours at the visualizer frame rate. They
  follow the music's spectrum and stay still in silence. Changing mode or style, or to None and back, never
  interrupts the sound. A style no longer offered reads as Peaks.
- **M23 (MUST)** **Ambient mode**: the song's art, blurred and muted, is the backdrop behind the player and the
  pages while a song plays; text keeps its contrast. A new song's art cross-fades in. Art with no usable colour,
  or none, falls back to a plain ground. Never behind a book, a comic, a photo or a video.
- **M24 (MUST)** A title too long for its place scrolls once or twice, then rests (**Scroll long titles**; off, it
  is cut with "…"). Such a title also leaves out a start it shares with its artist, album, folder or playing list
  when that start ends at " - ", ": ", " | " or "_" and three letters or more are left. Lists, Search and Info
  keep the whole name.

### 6.4 Music in the background

- **M25 (MUST)** A song plays on behind every page, and under a photo, a book, a comic and the Manga reader.
  Nothing is asked, and the reader never pauses or quiets it.
- **M26 (MUST)** Under a reader or a photo the song is sound only: its visualizer rests.
- **M27 (MUST)** In a reader or the photo viewer the buttons are theirs. The song is reached through Quick
  settings' Now playing block (U9), and its Open goes to the playing screen; Back returns to the page.

### 6.5 The Videos library

Read: FEATURES.md "The Videos section".

- **V1 (MUST)** Three views: **All** (by name), **Folders**, **Not finished** (newest first; what V4 would resume).
  The library is every video under the folders named Videos or Movies at the top of each card, plus the system's
  own videos folder where there is one. A video elsewhere is in Files; one inside a Music folder belongs to Music.
- **V2 (MUST)** **Folders**: the folders directly inside the library's folders, each with its count, then the loose
  files. Opening one lists everything under it, however deep.
- **V3 (MUST)** Choosing a video plays it from where it was left (V4), with the view's rows as the list. More: Play
  from the start, Add to playlist…, Like, Show in Files, Info, Copy…, Move…, Rename…, Delete, and **Sort** (Name,
  Newest first, Biggest first; Not finished keeps its own order). After a delete, rename or move the library is
  read again. Rows, thumbnails and facts: DT2–DT5.

### 6.6 A video playing

Read: FEATURES.md "Controls › While playing", "Picture size", "Chapters".

- **V4 (MUST)** **Resume** (Remember position, on): reopening a video continues where it stopped, if that was 5 s
  or more in, and neither within 15 s of the end nor past 97%. Otherwise it starts again. Play from the start
  ignores the place. Places are kept for the 300 most recent files.
- **V5 (MUST)** The same rule decides Resume on Home's card, Not finished, and a row's "left at" line.
- **V6 (MUST)** **Audio**: the file's tracks. With Remember audio track, each file keeps its track, and a new file
  starts in the language chosen last.
- **V7 (MUST)** **Subtitles**: Off, the tracks in the file (SRT, ASS/SSA, PGS, VobSub, VTT), and files beside it
  (`movie.srt`, `movie.en.ass`). Remember subtitles works as for audio. **Subtitle style** (font, size, colour,
  border, text encoding) applies to plain subtitles; styled ones keep their own look.
- **V8 (MUST)** Changing a track, the picture size or the speed never reopens the file.
- **V9 (MUST)** **Picture**: Fit (whole picture, bars), Fill (cropped), Stretch. It applies to every video while
  the app runs and is not saved across a restart. **Adjust**: Brightness, Contrast, Saturation, Gamma, saved for
  every video, never applied to a photo.
- **V10 (MUST)** Seeking: U13, U14. Chapters: U20. Speed: U17. Shuffle and Repeat: S14.
- **V11 (MUST)** Videos are decoded by the CPU. A file that takes a moment shows Loading; **Info** shows how it
  keeps up. The app never freezes while a file opens.

### 6.7 A video in the background

- **V12 (MUST)** Leaving the playing screen keeps the video playing, picture and sound, while the user browses.
- **V13 (MUST)** Under a **photo**: the sound goes on; the picture is neither shown nor decoded. The photo closed,
  the picture is back where the video has got to.
- **V14 (MUST)** Under a **text or a PDF**: the reader shows its pages; the video's sound goes on, and the video
  keeps decoding unseen.
- **V15 (MUST)** A **comic or Manga** asks first (B41, R55).
- **V16 (MUST)** End of a video's list, Repeat off: it stops. If the playing screen was up, the user is back in
  the list on that file. If they were browsing, a note says **Finished** and the list stays put.

---

## 7. Photos (brief)

Read: FEATURES.md "Photos", "Controls › Looking at a photo", "Photo viewer's More".

- **P1 (MUST)** A photo opens in a viewer of its own. Previous / next step the folder's photos (held to keep
  going) and stop at the first and the last: no wrap. Zoom: 100, 150, 200, 300, 400, 600, 800%; one action toggles
  200% and the whole photo. Rotate turns a quarter. **Shown**: Fit or Fill.
- **P2 (MUST)** A zoomed photo pans by the stick or a drag. **A drag moves**: The box (a viewport over a small
  overview) or The photo (the photo itself, gliding on after a flick).
- **P3 (MUST)** With **Keep zoom between photos** on, the next photo opens at the same zoom, corner and Fit / Fill.
  Off, each opens whole. Rotation is per photo and resets each time.
- **P4 (MUST)** Sideways camera photos are shown upright. An animated GIF always plays. Repeat and Shuffle do not
  apply to photos, and a photo is never colour-adjusted (V9).
- **P5 (MUST)** Photos are not in the session, not in Recent, and keep no place. Back closes on one press, to where
  the photo was opened.
- **P6 (MUST)** **Slideshow** (More, with more than one photo): "Slideshow: a photo every 5 s"; the row becomes
  **Stop slideshow** ("Slideshow stopped"). Stepping by hand doesn't stop it. It ends at the last photo ("End of
  the slideshow") and when another screen takes over.
- **P7 (MUST)** More: Shown, Keep zoom, A drag moves (changed in place), Slideshow, Info, Show in folder, Photo
  settings, and for a photo on a card Copy…, Move…, Delete. Copy and Move close the viewer onto the photo's folder
  with the photo held (F23). Delete asks, then closes the viewer. None of the three is offered for a network photo.
- **P8 (MUST)** **Info**: Name, Folder, Size, Format, Resolution, an animation's length, Taken, Camera, and the
  view (zoom, turned).
- **P9 (MUST)** A photo stops nothing: a song plays on, a video's sound plays on (V13), a list goes on to its next
  item. A slideshow and a song run together.

---

## 8. Books and documents

Read: FEATURES.md "The Books section", "Catalogs (OPDS)", "Documents" (all subsections), "Comics ask before
stopping a video".

### 8.1 The Books section

- **B1 (MUST)** Three tabs: **Reading now**, **Shelf**, **Catalogs** (§8.6). The first two show their counts
  ("Reading now 3", "Shelf 21"). Books opens on Reading now while a book is in progress, else on the Shelf; back
  from a reader, on the tab left. Catalogs keeps its place.
- **B2 (MUST)** The **Shelf** holds EPUB, PDF and comics (CBZ, CBR) lying under the folders named Books, Ebook or
  Ebooks, by name. Not TXT. A book opened from elsewhere stays in Files and Recent, never here.
- **B3 (MUST)** **Reading now** is every shelf book with a place kept that still exists, newest first, with how
  far in. A book deleted or moved out of the Books folders drops off.
- **B4 (MUST)** A cover is the book's own (an EPUB's cover, a PDF's or comic's first page), decoded in the
  background. A book with none gets one drawn from its title: one of eight muted colours picked by the title, with
  the format's mark and the author where known. The same title looks the same wherever it shows.
- **B5 (MUST)** Choosing a book opens it at its place. More: **Read from the start** (the place forgotten), Info,
  Show in Files, **Where books come from** (M4), Web dashboard.
- **B6 (MUST)** Empty states: "No books yet" with Browse Files and Web dashboard; an empty Reading now: "Books you
  open show up here with your place kept"; an empty Shelf: "No book files in a Books or Ebooks folder yet".

### 8.2 Opening and places

- **B7 (MUST)** Files lists and opens every document. A **comic (CBZ, CBR) needs the Manga reader turned on**;
  without it: "Comics need the Manga reader: Turn it on in Extensions to read CBZ and CBR files". A comic EPUB and
  a PDF open without it.
- **B8 (MUST)** Every document opens where it was left and goes into Recent with its place (H4). In incognito the
  place and bookmarks are kept, and Recent is not written.
- **B9 (MUST)** A place and its bookmarks follow a document that is renamed or moved, even while it is open (F32).
- **B10 (MUST)** A place is shared with other readers of the same book (the web dashboard). The latest turn wins,
  but a move made elsewhere never jumps the open reader: Contents or More offers "Where <device> is · 42%" (or "·
  page 12") instead.
- **B11 (MUST)** A PDF locked with a password says so and does not open. A page that fails to load says so, and
  the confirm key tries again.
- **B12 (MUST)** Back from a reader returns to where the document was opened (Files, the shelf, Recent).

### 8.3 The text reader (TXT, text EPUB)

- **B13 (MUST)** The text scrolls: a few lines, a screenful, or smoothly; a bar shows how far through and jumps
  anywhere. **Text opens as** sets Scroll or Book mode for a new text.
- **B14 (MUST)** A TXT of any size opens at once and jumps anywhere at once: only the text shown is ever read.
- **B15 (MUST)** An EPUB keeps its headings, paragraphs, bold and italic, quotes and pictures, in the reader's own
  font and colours. **Contents** lists its chapters.
- **B16 (MUST)** **Book mode**: the text as pages, turned instead of scrolled, each page showing how far through.
  Pages are made from where the reader is, never from the start of the book. A turn says "Next page" or "Previous
  page" for a moment. **Page turn**: animated, or Off (the pages change at once); it is remembered.
- **B17 (MUST)** **Text options**: Go to, Find…, Bookmarks, View (Scroll, Book mode), Font (Serif, Sans, Mono,
  Pixel, Pixel CJK), Text size (five), Line spacing, Margins, Colours (Match theme, Dark, Light, Sepia, Black),
  Brightness & filter, Encoding (TXT). Each book's own options override Settings › Reading's defaults for that
  book. Match theme gives a light page with a light theme, black with High contrast, else dark; a colour picked by
  hand holds whatever the theme.
- **B18 (MUST)** **Encoding** is found by itself (UTF-8, UTF-16, or an old code page) and can be set by hand. A
  choice made by hand is not saved: it stays for every text opened until the app quits, then is Auto again.
- **B19 (MUST)** **Bookmarks**: Add a bookmark here keeps the place under its first words ("Bookmarked"; with no
  words, "Bookmark"). At a place that has one: "There's a bookmark here already". The list is in reading order;
  go to one, delete one (asked twice). There is no limit.
- **B20 (MUST)** **Find** (**L3**): goes to the next match from here, round past the end, every match marked:
  "Found "x"", with next and previous stepping them. None: "No "x" in this book" (or text). Letters match in any
  case. A TXT is searched as it lies on the card, an EPUB chapter by chapter; a long search shows progress and can
  be stopped ("Find stopped").

### 8.4 The page reader (PDF, comic EPUB, CBZ, CBR)

- **B21 (MUST)** A page at a time, sharp at any zoom: each page is drawn for the size it is shown at.
- **B22 (MUST)** Layouts: **Single page**, **Vertical scroll** (Strip), **Fullscreen** (the pages take the whole
  display; the controls show when asked and go after four seconds untouched). Leaving Fullscreen returns to the
  layout before it, and a line says so on the way in.
- **B23 (MUST)** The layout and the fit are kept for the next document.
- **B24 (MUST)** A new PDF opens by **PDF opens as** (Single page by default); a new comic by **Comics open as**
  (Strip by default).
- **B25 (MUST)** Single page: back / on moves through a zoomed page first, then to the next page; previous / next
  page go straight to it; the direction keys zoom and the stick pans; **Turn** rotates a quarter. Vertical scroll:
  a key moves a screenful and the stick scrolls. **Page fit**: Page or Width.
- **B26 (MUST)** **Pages**: every page small, the current one marked; choosing one goes there. Its tabs are Pages N
  and Bookmarks N; bookmarked pages are marked. With no bookmarks: "No bookmarks in this one yet", and how to make
  one. A page slider goes far quickly.
- **B27 (MUST)** **Bookmark this page** / **Remove this bookmark** (More): "Page N bookmarked", "Bookmark removed".
  Kept with the document's bookmarks, with no limit.
- **B28 (MUST)** More: Info, Show in folder, Light & filter, Reading settings, and another reader's place (B10).

### 8.5 Brightness while reading

- **B29 (MUST)** Every reader has **Brightness & filter**: the display's light (10–100%), **Extra dim** (the pages
  themselves darkened 10–80%, kept for every reader), and **Filter** (Off, Warm, Warmer, Dim; each reader keeps its
  own). While Extra dim or a filter is on, the reader says so.
- **B30 (MUST)** **Dim the controls while reading**: the controls dim after that long untouched (or never, Off).
  The touch that lifts the dim still turns the page.

### 8.6 Catalogs (OPDS)

- **B31 (MUST)** A catalog is an OPDS 1.2 server books are downloaded from, straight into a Books folder, so they
  are on the Shelf at once. **Try Gutenberg** saves a public one. A Calibre server found on the network is offered
  by itself.
- **B32 (MUST)** A catalog's row: its host, who is signed in, how many of its books are on the card, "Downloading
  1" while one comes. More: Open, Edit catalog…, Test connection, Remove catalog… (asks, and says the books stay).
- **B33 (MUST)** The form: Address (a bare host gets `http://`; a `user:password@` part moves into User and
  Password), Name (filled from the catalog's own title; a typed one wins), Sign in (None, or An account), User,
  Password (sealed; "Saved" when editing). **Copy from Manga's servers…** shows only when Manga has an OPDS or
  Kavita server this list hasn't. **Test**: "It works · N books", or why not. **Save** tests first; a failed test
  asks Save anyway / Edit.
- **B34 (MUST)** A catalog shows its folders, then books as covers or a two-line list (More › View). Refresh, or
  pull down, reads it again. The next page loads by itself near the end ("Loading the next page…"), and the count
  reads "20 of 1,204" where the catalog gives one. Back goes up one level. **Search this catalog** shows where the
  catalog has a search; its words are kept for the next.
- **B35 (MUST)** A book already downloaded says **On card**; one in no readable format says **Can't open**, names
  the formats it has, and says Calibre converts it.
- **B36 (MUST)** A book's page: cover, author, summary, and **Download**, with where it saves and the room left.
  Format chips show only when there are several, in the order EPUB, PDF, CBZ, CBR, TXT, each with its size.
- **B37 (MUST)** Downloading shows progress and can be cancelled. Leaving the page leaves it running. One at a
  time: a second says "One at a time: <title> is still coming". Done: "Saved to Books", and the key becomes
  **Read**. Failed: "Couldn't download it: nothing half-downloaded is left on the card", with the reason. A sign-in
  asked for or refused has its own sheet.
- **B38 (MUST)** A book saves to `<card>/Books/<catalog>/<Title> - <Author>.<ext>`, on the card with more room when
  both have a Books folder (one is made on the first card when there is none). It is written under a hidden
  temporary name and renamed when whole; leftovers are removed at the next start. Names are made safe for the
  card's filesystem.
- **B39 (MUST)** More on a book: Download again, **Download every format** (one after another into the same
  folder; a failure or a cancel stops the rest), Show in Files, Info, Delete from the card… (only the files this
  catalog downloaded).
- **B40 (MUST)** Sign-in is Basic or Digest, sent only when the catalog asks and only to the catalog's own host; a
  book's link on another host is fetched without it. Passwords are sealed and never logged. Covers are fetched
  only for what is shown, only from the catalog's host, into a 40 MB cache (least recently shown out first); the
  drawn cover stands in until one lands. A catalog that doesn't answer says why and offers Try again.

### 8.7 Reading while something plays

- **B41 (MUST)** **Comics ask before stopping a video.** A comic (CBZ, CBR, a comic EPUB) opened from Files, Recent
  or a connection while a video plays or is paused asks: **Stay** (focused; Back) or **Stop video & open comic**.
  On stop, the video's place waits in Continue (H2). **Don't ask again** stops the video without asking from then
  on. Music and photos are not affected.
- **B42 (MUST)** A song plays on under every reader (M25–M27). A video's sound plays on under a text or a PDF
  (V14).
- **B43 (MUST)** In a reader the direction keys are the reader's (lines, zoom, turns), not the volume. Volume is
  the volume keys and Quick settings.
- **B44 (MUST)** What played when a book opened is in the same state when it closes, unless the user changed it.
- **B45 (MUST)** Catalog downloads go on behind playback and behind other pages.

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
Repositories in a second format (an address ending `index.pb` or `index.min.json`) need the optional **manga
engine**: a separate download that takes about 25 to 30 s to start and about 300 MB of memory while one of its
sources is open. The app never names what is in it.

### 9.1 Turning it on, and the engine

- **R1 (MUST)** The first time the reader is turned on, a sheet says it reads the user's files and servers and
  sources from repositories the user adds, and that Banana Player doesn't provide or check their content: **Open
  Manga** / **Done**. Manage extensions also opens Manga settings (**X**).
- **R2 (MUST)** "Get the manga engine?" is asked once, the first time Manga is entered without it: Download
  (241 MB) / Not now, with progress and Cancel; a failure returns the sheet with the reason. After that it is a row
  in Sources › Repositories. A lighter engine (58 MB) is offered at each entry to an older install until taken.
- **R3 (MUST)** A second-format repository added without the engine is kept as "Waits for the engine" and sent to
  it once it runs. While the engine starts, a notice on every Manga page counts the seconds, then "Extensions
  ready".
- **R4 (MUST)** A chapter or Resume chosen while the engine starts shows a waiting state with a count ("usually
  about 30 s") and opens by itself when ready. Back cancels. No other key acts meanwhile. If the engine doesn't
  start or isn't installed, a note says so.
- **R5 (MUST)** Opening a source's series does not start the engine; Resume or a chapter does.

### 9.2 Library, History, Browse

- **R6 (MUST)** Four tabs: **Library**, **History**, **Browse**, **Downloads** (with a count while any are queued).
- **R7 (MUST)** Series come from four places and are read the same way afterwards:
  1. the **Manga** folder of each card: a folder of pictures is a chapter; a folder of chapters is a series; a CBZ,
     CBR or PDF is a chapter (alone in the Manga folder: a series of one); one level of volume folders;
     `ComicInfo.xml` gives the title, the numbers and the direction; chapters are listed in reading order;
  2. a saved **network connection** (§4): a folder laid out like a Manga folder opens as a series; a folder of
     series folders is browsed; an archive in a folder opens as a one-chapter series. A chapter is copied into
     the page cache first, then read;
  3. a saved **server** (Komga, Kavita, OPDS);
  4. an installed **source**.
- **R8 (MUST)** **Library**: covers, each with its unread count. A series found on a card is in the library to
  start with; a source's series enters it by the heart. After reading, the series moves to the front.
- **R9 (MUST)** **Remove missing** (Library's More) takes out series whose files are on no card now, and books
  Files now opens (EPUB, TXT) that were read here before, with their marks and History rows, on a second press.
  With none: "Nothing is missing".
- **R10 (MUST)** **History**: one row a series, newest first, with the chapter, the page and how far. Choosing it
  continues at that page. On a source's series whose chapter has left its list: "That chapter isn't in the list
  any more".
- **R11 (MUST)** History's More: Clear the selected item, the last hour, today, the last 24 hours, or all. None is
  asked twice; each acts and says so ("Removed from History", "Cleared the last hour", "Cleared today", "Cleared
  the last 24 hours", "History cleared").
- **R12 (MUST)** Turning **Reading history** off deletes the History rows, and the tab reads "Reading history is
  off · Turn it on in Manga settings (X)". Places and read marks are kept either way. Incognito keeps nothing in
  History; places and read marks still work.
- **R13 (MUST)** **Browse** lists: On this handheld, the saved network connections, the saved servers, the
  installed sources (each with its language), then Sources… and Add a server….
- **R14 (MUST)** **On this handheld** lists the cards' series with their chapter counts. A series' options: Open,
  Info, Delete (its files off the card, on a second press; its place and read marks go too; only inside a Manga
  folder). It also says how to add manga: the Manga folder's path and layout.
- **R15 (MUST)** A **server**'s form: Kind (Komga, Kavita, OPDS), Name (40 at most), Address (`http` or `https`),
  User, Password (Kavita: an API key). Test: "Connected · N items", or "The server answered, but not like a
  catalogue". The password or key is sealed, and never in a list, a link or a log. Edit; Delete (asked twice).
- **R16 (MUST)** A **source**: Popular, Latest (where it has one) and Search. Results fill in as the user moves
  down, each with its real cover once fetched. More: "Search this source", "Load this list again". An error offers
  Try again.
- **R17 (MUST)** **Filters**, where the source has them: each filter a row with its value; an include / exclude
  one cycles Off, Include, Exclude. **Reset** returns the defaults; **Apply** runs the search again from page 1.
  The values last while the app runs.
- **R18 (MUST)** Series and progress are keyed by a hashed id or a network path without credentials.
- **R19 (MUST)** A series that can't open now stays in Library and History, dimmed, with the reason ("source
  removed", "not on a card").

### 9.3 A series

- **R20 (MUST)** A series page: **Resume**, and for a source's series **Get**, **Info** and the heart; then the
  chapters, each showing its state. Resume reads "Start · Ch. N" when nothing is started, else "Resume · Ch. N ·
  p. X/Y". It opens the chapter the user was in, else the first unread, else the first. A single-file series opens
  straight in the reader.
- **R21 (MUST)** A source's series is shown from what was kept when last fetched. Nothing is asked of a source by
  itself: only **Check** asks again, and it replaces the kept list when the answer comes. A list 6 hours old or
  more says when it was checked. A failed check keeps the list and says so.

### 9.4 Sources and repositories

- **R22 (MUST)** **Sources** (from Browse): **Installed**, **Available**, **Repositories**. A check of the
  repositories says how it went ("Installed …", "Updated …", "Removed …", or why not).
- **R23 (MUST)** **Repositories**: add one by address; each shows when it was last checked. Refresh; Remove, which
  asks "Remove its sources too?" (Yes / No / Cancel). Also rows for "Add from the web dashboard" and, after the
  first offer, "Download manga engine".
- **R24 (MUST)** **Available**: what the repositories offer that isn't installed. Search needs every word, in a
  source's name, language or repository. Filter is languages plus Installed only. Both apply together. Empty: "No
  sources found", or "Nothing to install" with no repository. Installing checks the source against its repository.
- **R25 (MUST)** **Installed**: each source with its language and version; Update where there is one; Uninstall
  (asked twice).
- **R26 (MUST)** **Adult sources** are hidden until Manga settings shows them.
- **R27 (MUST)** An installed source no repository lists any more is marked **Obsolete** and sinks to the bottom of
  its list. Its series keep their chapters and downloads and say "Its source was removed from the repository; new
  chapters may not come." Obsolete sources not installed are never offered.

### 9.5 Downloads

- **R28 (MUST)** **Download** on a source's series: This chapter, Next 5 unread, All unread, Choose chapters…. The
  sheet says how much it will take, where known, and the room left. While the series has failed chapters the sheet
  opens on **Retry failed**, with their count.
- **R29 (MUST)** **Choose chapters**: tick, then download (**Y**). Each row shows its state; the foot counts the
  ticks and the room ("Nothing ticked · N free").
- **R30 (MUST)** The queue runs one chapter at a time, two pages at once. A page is tried three times before its
  chapter fails.
- **R31 (MUST)** A chapter already here or queued is never picked twice: "Nothing to download: already on the card
  or queued". Failed and Paused ones never count as already there.
- **R32 (MUST)** Picking a **Failed** chapter (by any of the four choices) retries it from the page it stopped on.
  One whose page list was never got stays Failed with no pages; its retry asks the source again, and works only
  while its series is open, else "Download it again from its series page".
- **R33 (MUST)** A **Paused** chapter resumes only when picked by name (This chapter, Choose chapters). Next 5 and
  All unread leave it paused and say so: "Download queued · N stay paused", or "Nothing new: N paused in
  Downloads".
- **R34 (MUST)** A chapter's row says its state: **Queued**, pages done (12/40), **Paused**, **On card**, or
  **Failed** with why: "Failed: no connection" (a dropped link, a name not found, a timeout), "Failed: the source
  didn't answer" (the source's server erred), else "Failed: <reason>".
- **R35 (MUST)** **Downloads** lists the queue, then what is on the card by series with sizes. Pause / Resume (a
  running chapter paused has its fetch cancelled), Pause all, Retry failed, **Clear failed** (the failed chapters
  and the pages they left; not asked; "Removed N failed downloads"). Remove from the queue (a failed or waiting
  one) and Delete from the card are chosen twice.
- **R36 (MUST)** The queue holds while the card has under 500 MB free. It looks again every 30 s and goes on by
  itself.
- **R37 (MUST)** Downloads resume where they stopped after a pause, a lost connection or a quit. They run behind a
  song, behind other sections and with the reader closed, and keep the handheld awake (U53).
- **R38 (MUST)** A download is stored in the card's Manga folder as `<Series>/<Chapter>.cbz` with a
  `ComicInfo.xml`, and shows in On this handheld. Deleting it from the card removes it there too.
- **R39 (MUST)** A downloaded chapter opens from its file, with no network and without waiting for the engine.
- **R40 (MUST)** A chapter read online is fetched as the reader needs it (**Preload**) and kept in the **page
  cache**, least recently read out first. The cache also holds chapters copied from a network folder. Covers have
  50 MB more.
- **R41 (MUST)** A source that needs a browser check says so plainly and offers Try again. It never hangs.

### 9.6 Read marks and bookmarks

- **R42 (MUST)** Each chapter has a place (its page; in Vertical scroll also the place inside the page), a read
  mark and a time. A read chapter is dimmed and ticked; a started one shows its page; the one Resume opens has a
  dot. A cover's unread count follows the marks.
- **R43 (MUST)** A chapter is marked read or unread by hand (**X** on it; **Mark read** in the reader's More).
  Held, **Read marks** offers this chapter, **Mark previous as read**, and **Mark all as read** (or unread). Each
  is one change and one save.
- **R44 (MUST)** A downloaded chapter is matched to its source chapter by number or title. The two share one
  place, one read mark, one History row and one set of bookmarks, whichever way it is opened.
- **R45 (MUST)** **Page bookmarks**: Bookmark this page / Remove this bookmark; "Page N bookmarked", "Bookmark
  removed". Up to 200 a chapter ("No room for another bookmark"), kept with the place, marked on the Pages grid
  and listed in its Bookmarks tab.

### 9.7 Reading

- **R46 (MUST)** The reader shows the page, with its controls: the series and chapter, "Page 4 of 12", the reading
  mode, a page slider, and keys for the chapter before, **Pages**, **View**, **Fullscreen**, **Light**, the chapter
  after.
- **R47 (MUST)** What the reader does:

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

- **R48 (MUST)** **Reading modes**: Right to left, Left to right, Vertical scroll. A series keeps its own once
  chosen; a chapter whose `ComicInfo.xml` says right-to-left opens that way when the series has none.
- **R49 (MUST)** **Page fit**: Page, Width, Fill. It applies at once. It is dimmed in Vertical scroll (which fits
  the width), and Book has none.
- **R50 (MUST)** **Layouts**: the page with its controls; **Fullscreen** (the pages take the whole display, the
  controls shown on request); **Book** (held sideways, a spread of two pages, following the reading mode; a double
  page drawn as one picture is one spread; turns animate unless switched off). In Book a Vertical-scroll series
  reads a page at a time ("Vertical scroll (paged)"). Book is kept for the series; the layout carries to the next
  chapter (**Open fullscreen**).
- **R51 (MUST)** At a chapter's end a card names the next chapter for about 4 s ("End of chapter"), and forward
  opens it. The last chapter: "You're caught up · That was the last chapter". Back on a chapter's first page opens
  the one before at its last page.
- **R52 (MUST)** **Get this chapter** (More) is dimmed with its reason ("on the card", "a server's", "queued",
  "failed: see Downloads"). Otherwise it says "Download queued", "Already here or queued", or "Its source isn't
  installed now".
- **R53 (MUST)** The reader's **Info**: Series, Chapter, "N of M", Page, Bookmarks, Read, and the source or file.
- **R54 (MUST)** A source's chapter still being fetched says so; one that didn't open says why and offers Try
  again. A page not yet decoded says Loading.

### 9.8 Manga and what plays

- **R55 (MUST)** **Manga asks before stopping a video.** No video plays in the Manga reader or while the engine
  runs. While a video plays or is paused the Manga row is marked "Stops the video", and opening it asks **Stay**
  (focused; Back) or **Stop video & open Manga**, with **Don't ask again** (setting **Manga and a video**). The
  place is kept as Stop keeps it, and Continue reads **Stopped for Manga**. Any other way in stops the video as
  Stop would, with a note.
- **R56 (MUST)** Arriving on the Extensions page starts and stops nothing. Coming back to it lands on Manga where
  the user left it, unless a video plays.
- **R57 (MUST)** A song plays on under every Manga page and the reading page; nothing is asked. In the reader
  every button is the reader's; the song is reached through Quick settings' Now playing block, on every Manga
  page.
- **R58 (MUST)** A video started outside Manga while the engine runs stops the engine at once. Otherwise the
  engine stops five minutes after Manga is left.

### 9.9 Manga settings

- **R59 (MUST)** The reader's own page, not part of the app's Settings:

  | Setting | Values (default first) |
  |---|---|
  | Reading mode | Vertical scroll / Right to left / Left to right |
  | Page fit | Page / Width / Fill |
  | Swap Left/Right | Off / On |
  | Wide pages as one spread | On / Off |
  | Chapter and page in Book | On turn / Hide / Always |
  | Page turn animation | On / Off |
  | Open fullscreen | On / Off |
  | Preload | 3 / 2 / 6 pages |
  | Page cache | 1 GB / 100 MB / 300 MB |
  | Clear cache | an action, pressed twice |
  | Extension support (the engine) | Not installed; install, or remove (pressed twice) |
  | Adult sources | Hidden / Shown |
  | Reading history | On / Off (Off clears it) |
  | Secure DNS | Off / on (looks names up over HTTPS) |
  | Manga and a video | Ask / stop without asking |

---

## 10. Acceptance scenarios

Each is run by hand. "Plays on" means: no gap, the clock keeps running, the same item.

**The session**

1. Play a song from Files. Leave the playing screen. Open Music, Search, Settings, then Home. The song plays on
   through all of it; each page shows the Now playing key and the chip on its row.
2. From Home, open Now playing (SELECT). The playing screen shows that song, not from its start. Back: Home again,
   the cursor where it was.
3. Stop. The sound ends, and the user is back where they were. Stop is a key of the playing screen and in the Now
   playing key's menu; it is not in More.
4. Turn Shuffle and Repeat All on. Restart the app. Play another folder: both are still on, and the folder's list is
   shown in its own order.
5. Let a three-song album run out with Repeat off and Autoplay off. The last song is shown at 0:00, paused. Play
   starts it again.
6. Let a video's folder run out while browsing Files. A note says Finished; the list has not moved.
7. Twelve seconds into a song press Previous: it restarts. Again within 5 s: the song before. Twelve seconds into a
   video press Previous: the video before. On the first video: "This is the first one". Next on the last item:
   "This is the last one".
8. Press Next fifteen times quickly. One file loads: the one fifteen on.
9. **Repeat One.** Let a song end: it plays again from 0:00. Press Next: the next song. On the first song press
   Previous in its first 5 s: the last song. Do the same on the first video: "This is the first one".
10. **Resume thresholds.** Stop a ten-minute video at 0:03, at 5:00, at 9:50 and at 9:42 (past 97%). Only 5:00
    resumes; the others start again, and Home's card reads Last played for them.
11. Set Speed to 1.5× and Picture to Fill; play the next video: both hold. Restart the app: 1× and Fit.

**Files and network**

12. Try to delete the playing file, then the folder that holds it. Both refuse: "It's playing: stop it first".
    Stop, and they can be deleted.
13. Copy a file into a folder that has one of the same name. Both are there; the new one is "name (2)". Move a file
    into the folder it is in: "It's already here".
14. **Rename clash.** Rename a file to a name already in the folder: refused, "Something here already has that
    name", and nothing is renamed. A name starting with a dot, or holding "/", is refused with its reason.
15. **A move is followed.** Like a video, add it to a playlist, stop it part-way, then move it to another folder
    and rename it. Recent, Liked and the playlist all open it at its new place, and it resumes where it stopped.
    Do the same with a PDF that has a bookmark: the place and the bookmark are still there.
16. Copy a large file to the other card while a song plays, and cancel half-way. The song played on; nothing
    half-copied is left.
17. Tick five files, Move, walk to another folder, Move here. All five are there and gone from the first folder.
18. With a song playing, choose Play next on another file: "Plays next". When the song ends, that file plays, then
    the list goes on.
19. Hide a folder: it leaves the list, and its files leave Recent. Show hidden folders: it is back, and its More
    reads Show folder.
20. Search for part of an artist's name. The artist comes before their albums; opening an album and pressing Back
    returns to the results on that row.
21. Play a song from a network folder and turn the server off. Within about 20 s: "Lost the connection", stopped on
    that song, Play reads Retry. Nothing else in the folder was tried.
22. Pull the second card out while inside it: the alert shows and the list goes back to the places. Its Recent
    cards are dimmed with "Card 2 is out", not removed. Put it back: they open.
23. Test a connection with a wrong password: "Wrong user or password". Edit it without retyping the password:
    Password reads "Saved" and the old one still works.

**Playlists**

24. Like the playing song: "Added to Liked", the heart shows on its row in Files. Like it again: "Removed from
    Liked".
25. Add a song to a playlist that already has it: "Add again?" is asked.
26. Play a playlist. Add a song to its end, remove the one after the current, move another up. Nothing restarts;
    Next follows the edited order.
27. In Up next, remove the playing row: the next one plays. The playlist's own page still has the removed item.
28. Delete a file that is in a playlist. Its row reads Gone, and Next skips it with a note. Remove missing takes it
    out after saying how many.
29. Try to rename or delete Liked: not offered.

**Music and videos**

30. Play an album from Music with Autoplay on. When its last song starts, ten songs appear under "Autoplay · songs
    picked for you", and the music goes on past the album. Turn it off there: the songs stay, the heading changes.
31. While a song plays, step the Display modes and visualizer styles. The sound never breaks.
32. Set an equalizer preset and an effect, leave the player, play another list, restart the app. Both still apply.
    Play a video: its sound is unchanged by them.
33. Set a 15-minute sleep timer. In the last minute the sound fades and the system volume does not move; the
    snooze brings it back. At the end it is paused where the fade began, and the first key says "Paused by the
    sleep timer".
34. Stop a video part-way, play something else, open the video again: it continues where it stopped, with the audio
    track and subtitles chosen before.
35. Change subtitles, audio track, picture size and speed while a video plays. The video never reopens.
36. With a song playing, open a video. The video plays; the song is in Recent.
37. **Screen off.** On the playing screen choose More › Screen off. The display is off; play / pause, seek and Next
    still work. Press another key: the display comes on and nothing else happens. Then leave a song playing
    untouched with Screen off (music) at 30 s: the display dims for the last 5 s and turns off; paused, it stays
    on.
38. Lock touch: the on-screen controls do nothing, the buttons work, and a one-second hold on the lock unlocks.

**Photos, books and comics**

39. With a song playing, open a photo, zoom, start a slideshow, step by hand, close. The slideshow went on after
    the step; the song played on, and went on to its next song by itself. Previous on the first photo does nothing.
40. With a video playing, open a photo and close it. The sound never stopped; the picture is back, further on.
41. With a song playing, open a TXT, add a bookmark, add it again ("There's a bookmark here already"), use Find,
    switch to Book mode, close. The song played on. Open the TXT again: it is at the place it was left, and the
    bookmark is listed.
42. Set a TXT's Encoding by hand, open another TXT: the choice holds. Restart the app: it is Auto again.
43. With a video playing, open a PDF. The page shows and the video is heard. Open Now playing: the video shows.
    Back: the PDF page again.
44. With a video playing, open a CBZ. A sheet asks Stay / Stop video & open comic, Stay focused. Stay: the video
    plays on. Again, with Stop: the comic opens, and Home's card reads Stopped for Manga with the place.
45. With the Manga reader turned off, open a CBZ from Files: "Comics need the Manga reader…". A PDF opens.
46. A new PDF opens as a single page; a new comic opens as a strip.
47. **Catalog downloads.** Add a catalog with a bare host name: Test says "It works · N books". Download a book,
    and try a second meanwhile: "One at a time…". Leave the page: the download finishes, "Saved to Books", it is
    on the Shelf, and Read opens it. Cancel another half-way: nothing is left on the card. A song played through
    all of it.
48. Pull the headphones out while a song plays: it pauses. Plug them in: it stays paused.

**The Manga reader** (when it is built)

49. Play an album, read a chapter from the Manga folder in each layout and reading mode. The song plays on; Quick
    settings pauses and skips it from the reading page.
50. Play a video and open Manga. The row says "Stops the video"; it asks, Stay focused. With Stop: Manga opens and
    Continue reads Stopped for Manga.
51. Mark previous as read on chapter 5: chapters 1 to 4 are ticked in one step, and the cover's unread count
    follows. Resume names the next unread chapter.
52. Queue five chapters from a source, turn Wi-Fi off mid-way, then on. The failed one reads "Failed: no
    connection"; the Download sheet opens on Retry failed, and the retry goes on from the page it stopped on. Read
    a downloaded chapter with Wi-Fi off: it opens at once, and its online twin shows the same place and mark.
53. Pause a chapter, then choose All unread: it stays paused and the note says so. Choose it by This chapter: it
    resumes.
54. In History's More choose Clear today: today's rows go at once, with "Cleared today".
55. With the engine running, play a video from Files. The video plays; the engine has stopped.
