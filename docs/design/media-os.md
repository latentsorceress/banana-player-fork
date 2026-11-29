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
- **S8 (MUST)** Stop keeps the place: Home's Continue card resumes it (by the rule in V5). Stop also keeps the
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
- **S21 (MUST)** The session's own notes: "Stopped: the file was deleted"; "<name> can't be played · skipped";
  "Removed: nothing after it" (the playing row removed, with none after it); and those of U59.

### 1.4 What is not in the session

- **S22 (MUST)** Photos never enter the list that plays. They have a viewer and a list of their own (§7).
- **S23 (MUST)** Reading is not playback. A book's or a chapter's place, bookmarks and options belong to the reader.
  Opening or closing one changes nothing in the session, except a comic or Manga over a video (B54, MG70).
- **S24 (MUST)** The sleep timer pauses (never stops) and is never saved (§2.7).

### 1.5 What plays over what

| Opened → while ↓ | A song | A video | A photo | A text or a PDF | A comic or Manga |
|---|---|---|---|---|---|
| **A song plays** | replaces it | replaces it | song plays on | song plays on | song plays on |
| **A video plays** | replaces it | replaces it | sound on; picture not shown or decoded | sound on; picture not shown (it still decodes) | **asks**: Stay / Stop video & open |

- **S25 (MUST)** "Replaces" is one change with no question: the new item's list becomes the list, and the old
  item's place goes to Recent.
- **S26 (MUST)** While a photo or a page is open, opening the playing screen shows the video again; Back returns to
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
  in Quick settings' Now playing block (U15).
- **U6 (MUST)** Short messages ("Added to Liked", "This is the first one") are one note, shown about 3 s, red for a
  failure. Loading and Buffering are one state card.
- **U7 (MUST)** Back at a section's home (Home, Files' places, Network, the list of playlists, each section's first
  page) asks "Quit Banana Player?" with Cancel focused.
- **U8 (MUST)** Status marks say what is unusual, on every page: the boosted volume ("110%", with a warning
  look past 120%), the browser a dashboard page plays in, Wi-Fi off, incognito, a running sleep timer (what is
  left), and the playing mark of U1.
- **U9 (MUST)** A note over a video shows about 1.5 s and keeps clear of the subtitles; over a song or a
  page, at least 3 s. A note that says "couldn't", "can't" or "failed" is shown as an error. Loading shows only
  after about 300 ms of waiting. Buffering shows on a stalled read-ahead and on any seek that takes over 500 ms,
  local files included.
- **U10 (MUST)** Every list: UP / DOWN move and wrap; LEFT / RIGHT move a page and stop at the ends; a held
  direction repeats. A finger drags the list and a flick glides on; a touch on a gliding list stops it and opens
  nothing; a tap acts as the finger lifts, on the row it went down on; a drag selects nothing. The stick scrolls
  it; a finger on the list wins over the stick.
- **U11 (MUST)** A hold of about half a second on a row opens its menu (a folder, a playlist, a card). On a file
  in Files, and on a playlist's item, it starts select mode with that row ticked.
- **U12 (MUST)** Pull to refresh (Files, a connection's folder, Music, Videos, Books, Manga's lists): "Pull to
  refresh", then "Release to refresh", then "Refreshing…". A shorter pull does nothing.
- **U13 (MUST)** A tap outside a sheet, a menu or a question closes it (a question: as Cancel), and that tap
  does nothing else.

### 2.2 Quick settings

Read: FEATURES.md "Quick settings".

- **U14 (MUST)** Quick settings opens from any screen, readers and the playing screen included (**F**, pressed alone).
  The same key, Back, or a tap outside closes it.
- **U15 (MUST)** Its first block is **Now playing**: art, title, artist, time, a progress line, the state marks
  (speed, Repeat one, the EQ, "Playing in <browser>"), and Previous, Play / Pause, Next. Choosing it plays or
  pauses; LEFT / RIGHT seek 5 s back and 10 s on; L / R step from any row; opening it goes to the playing screen.
  A hold on Play takes playback over from a browser. With nothing loaded it is idle ("Nothing playing"), its keys
  dimmed, and the cursor passes it.
- **U16 (MUST)** Then **Volume** and **Brightness** (the system's own levels, kept after a restart), the **Web
  dashboard** switch, **Incognito mode**, **Screen off now** (the display turns off and the sheet closes; U87) and
  **Quit**, which quits at once with no question.
- **U17 (MUST)** **Incognito**: while on, nothing played or read goes into Recent or Manga's History. Places,
  bookmarks, read marks, playlists, Liked and downloads work as usual. It is never saved: off at every start. The
  web dashboard is off while it is on.
- **U18 (MUST)** Volume and Brightness act live while held or dragged. LEFT / RIGHT step them: volume to the
  next five, brightness by tenths, never under 10%. With Max volume past 100 the volume bar marks 100%, and its
  number warns past 100% and more past 120%.
- **U19 (MUST)** Turning incognito on asks "Turn on incognito?" (Cancel focused) when a browser is signed in;
  then "Incognito on" / "Incognito off". Its entry says what a lid closing or a sleep will do ("Lid or sleep:
  closes all", or "quits"). While it is on, the Web dashboard switch refuses ("Leave incognito to use the Web
  dashboard") and Play on… is not offered.
- **U20 (MUST)** Key combinations work from anywhere, and a combination never opens Quick settings: **quit at
  once**, the place kept (F + START); **screenshot** to the card's screenshots folder (F + L2: "Screenshot saved" /
  "Screenshot couldn't be saved"); brightness (F + a volume key).
- **U21 (MUST)** Choosing the status marks opens Quick settings too.

### 2.3 Home and Recent

Read: FEATURES.md "Finding something to play".

- **H1 (MUST)** Home's **Continue** card is the last **song or video** played, never a book. A video left part-way
  (by V5's rule): where it was, and **Resume**. Otherwise **Last played**, and **Play**; a song always counts as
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
- **H14 (MUST)** A card shows: its picture (a video's thumbnail, a song's album art or a drawn record, a book's
  cover once read, else the kind's mark), its kind (MUSIC, VIDEO, BOOK) or "NOW" when it plays, a progress bar
  (full when played), a heart if liked, a network mark for a server's file, and where the file lives (a
  connection's name, a card, a place). The playing Continue card adds marks for a speed other than 1×, Repeat and
  the equalizer. A missing card drops its picture and its Resume key.
- **H15 (MUST)** Home shows at most four Recent cards, then a way to All recent.
- **H16 (MUST)** A hold on a card opens its More. A hold on the playing Continue card's key takes playback over
  from a browser.
- **H17 (MUST)** Notes: "Removed from Recent", "Recent cleared", "Play history cleared", "Nothing missing in
  Recent", "Nothing liked yet" (Shuffle Liked with none). With the history off: "Play history is off (Settings)".

### 2.4 The playing screen

Read: FEATURES.md "Controls › While playing", "Chapters", "Picture size", "Music", "Sound: equalizer and effects".

One screen plays a song and a video. Its frame is the same; what differs is listed first, then each element.

| Element | A song | A video |
|---|---|---|
| What is shown with it | Its display: art, visualizer, title lines (§6.3) | Its picture, with subtitles |
| Context line, title, state, times | Same | Same |
| Transport and progress bar | Same | Same |
| Previous | Restarts first when 5 s or more in (S17) | Always the video before |
| Like, Add to playlist, Sleep timer, Stop | Same | Same |
| Chip 1 | **Equalizer**: the preset, or Off | **Subtitles**: the track, or Off |
| Chip 2 | **Sound FX**: the effect | **Audio**: the track |
| Chip 3 | **Display**: Art, Art + viz, Visualizer, None | **Picture**: Fit, Fill, Stretch |
| Chip 4 | **Speed** | **Speed** |
| Chip 5 | **Shuffle**: On / Off | **Repeat**: Off / All / One |
| Repeat | A mark on the Next line; the List sheet | Its chip; the List sheet |
| Shuffle | Its chip; the List sheet | The List sheet |
| Equalizer and effects | Apply | Never apply |
| Resume | Starts at 0:00 (M19) | Where it was left (V5) |
| End of the list, Repeat off | Stays loaded at 0:00, paused (S9) | Stops; back to the list (V17) |
| Autoplay | In More and Up next (Music lists only) | Not offered |
| Chapters | Audiobooks and songs that have them | Films that have them |
| While a browser plays it | Equalizer, Sound FX, Display refuse | Picture refuses |
| Ambient backdrop | Yes (M28) | Never |
| Automatic display-off | Screen off (music) | Screen off (video) |

**Context, title and state**

- **U22 (MUST)** The context line says where it plays from: a folder's place, or "Playlist · <name>" (Liked with
  its heart), with the server's name added for a network item; then its place in the list ("3 / 12", in the list's
  own order even with Shuffle).
- **U23 (MUST)** Under it the title, and its state: "Playing", "Paused", "Loading…" while it opens, or the
  browser that plays it ("In Chrome on Mac"). "· buttons off" is added while Button hotkeys is off.
- **U24 (MUST)** Three times: played, left (at the current speed), total.

**Transport and progress**

- **U25 (MUST)** **Play / Pause** (A), **back 5 s / on 10 s** (LEFT / RIGHT, held to repeat), **Previous /
  Next** (L / R), **previous / next chapter** (L2 / R2), **volume** (UP / DOWN). Previous is never dimmed. Next is
  dimmed when nothing follows and still answers "This is the last one".
- **U26 (MUST)** The progress bar seeks only when the finger lifts: sliding moves the place on from where
  it was, a tap jumps there, a touch alone changes nothing. While sliding it shows "m:ss / total" and, in place of
  the time left, the chapter under the finger ("3 · title"). It carries a mark at each chapter's start, and nothing
  else: no buffered range, no resume mark.
- **U27 (MUST)** Only the progress bar waits for the lift. Every other slider acts live while held: the readers'
  page and progress sliders move the page as the finger slides (a page reader at most ten times a
  second), and the light, Quick settings' Volume and Brightness and the equalizer's bands change at once. All
  share the rest: sliding moves on from where it was, a tap jumps, and nothing else under the finger reacts.
- **U28 (MUST)** On-screen keys act when the finger lifts; sliding off one cancels it.
- **U29 (MUST)** With **Button hotkeys** off, the buttons do nothing on this screen except volume and
  opening Settings; touch still works.

**The four keys**

- **U30 (MUST)** **Like** (a filled heart when liked), **Add to playlist** (a check for a moment once added),
  **Sleep timer** (reads what is left while one runs), **Stop**. They are keys of this screen, not rows of More.
  Rules: §2.5, §2.7, S7.

**The chips**

- **U31 (MUST)** Five chips, each showing its value, each opening its own sheet (Shuffle and Repeat change in
  place, with no note). A chip whose value is not the normal one is highlighted: a speed other than 1×, Repeat All
  or One, Shuffle on, Fill or Stretch, an equalizer or an effect on. Display is a choice and is never highlighted.
- **U32 (MUST)** In a chip's sheet: UP / DOWN move, LEFT / RIGHT page a long list, the confirm key
  chooses, SELECT or Back closes. L / R do nothing there. A file that failed to open dims every chip.

**Subtitles (video)**

- **U33 (MUST)** Rows: **Off**, then every subtitle track (those in the file, then files beside the video),
  then **Subtitle style…**. The header counts them: "N tracks", "1 track", or "None in this file"; with none, Off
  reads "No subtitles in this file".
- **U34 (MUST)** A track's row reads: its language (or "Track N" when it names none) · its format (audio:
  with its channels, "AAC Stereo", "5.1") · its title when that says more than the language · "Forced" · "File"
  for one from a file beside the video.
- **U35 (MUST)** The chip shows the chosen track's language, or "Track N", or "Off". When two tracks share
  a language it adds what tells them apart: the title, else "Forced", else the format.
- **U36 (MUST)** Choosing a row switches at once, without reopening the file, and notes "Subtitles: <label>"
  or "Subtitles: Off". With **Remember subtitles** on, the file keeps its choice, and a new file starts in the
  language chosen last (Off counts as a choice).
- **U37 (MUST)** **Subtitle style…** opens the Subtitles settings (ST6) with a live sample, "Subtitles
  look like this"; Back returns to this sheet. A video whose subtitles are styled says they keep their own look.

**Audio (video)**

- **U38 (MUST)** Rows: every audio track, labelled as U34. Header as U33. With none: "No audio in
  this file". Choosing one switches at once ("Audio: <label>"), without reopening the file. With **Remember audio
  track** on, the file keeps its track and a new file starts in the language chosen last.

**Picture (video)**

- **U39 (MUST)** Rows: **Fit** ("The whole picture"), **Fill** ("Screen filled, edges cut"), **Stretch**
  ("Screen filled, stretched"), then **Adjust…**. The picture changes at once ("Aspect: <name>"). The size holds
  for every video while the app runs and is Fit again after a restart.
- **U40 (MUST)** **Adjust**: Brightness, Contrast, Saturation, Gamma, each −100 to 100 in steps of 5, shown
  live. One key resets the row to 0 (A), another all four (X). Back returns to Picture. Saved, for every video;
  never applied to a photo.

**Speed**

- **U41 (MUST)** Five choices: 0.5×, 1×, 1.5×, 2×, 2.5×, for songs and videos, with the note "Speed 1.5×". It
  holds from item to item while the app runs and is 1× after a restart. The time left follows it.

**Repeat and Shuffle**

- **U42 (MUST)** Repeat steps Off → All → One → Off: on a video by its chip, on a song by the mark on the Next
  line (which names the new state in a note), and on both in the List sheet's header. Rules: S14–S18.
- **U43 (MUST)** Shuffle is a switch: a song's chip, and the List sheet's header for both. Rules: S15.

**Equalizer, Sound FX, Display (song)**

- **U44 (MUST)** **Equalizer** and **Sound FX**: §2.6. **Display**: the four modes, the visualizer
  styles and the Ambient mode switch: §6.3.

**The Next line and the List sheet**

- **U45 (MUST)** The Next line names what plays after this: its length or place ("2 of 7", "shuffled"), "A
  new shuffled round", "Nothing after this", or "This song again" under Repeat One. Choosing it opens the List
  sheet.
- **U46 (MUST)** **List** (**Y**, or the Next line) has two tabs, **Up next** and **Chapters** (a file without
  chapters has only Up next), with Shuffle's switch and Repeat in its header. L / R switch tabs without wrapping;
  previous / next chapter still work; Y or Back closes. On a playlist's item, List opens that playlist's own page
  instead, on the item.
- **U47 (MUST)** **Up next** is the list that plays, in its own order, each row with its length where known.
  The playing row is marked "Now", "Paused" or "Browser", and the sheet opens scrolled to it. Choosing a row plays
  it as picking it from its list would (with Shuffle, a new order from there); choosing the playing row just goes
  back. A row's More (X): Play from here, Remove from list, Autoplay on / off.
- **U48 (MUST)** **Chapters** (videos, and audiobooks, which play as music): previous chapter goes to the
  start of the current one when more than 5 s into it, else to the one before; before the first chapter it goes to
  the file's start ("Start of the file"). Next chapter on the last one does nothing; it never runs into the next
  file. A note names the chapter on each jump, and only then: **Chapter 3 of 12** and the chapter's title. Nothing
  about chapters pops up over a film by itself. With none: "No chapters in this file".
  - The progress bar carries a mark where each chapter starts.
  - A line by the progress bar names the chapter playing (its title, or "Chapter 3 of 12" when it has none);
    choosing that line opens the Chapters list.
  - The Chapters list shows every chapter with its start time and the playing one marked; choosing one plays from
    its start, and previous / next chapter still work while the list is open.
  - Buttons: previous chapter **L2**, next chapter **R2**; next file stays on **R**.

**More, Info, Lock**

- **U49 (MUST)** **More** (**X** or SELECT): the five chips, then Lock touch, Screen off, Sleep timer, Info,
  Show in folder, **Autoplay** (a song; On / Off, toggled in place) and Play on… (only while a dashboard page that
  can play is open). On a chip, the confirm key opens its sheet and More closes; Repeat and Shuffle change in place.
- **U50 (MUST)** **Info**: DT6.
- **U51 (MUST)** **Lock touch**: "Touch locked: hold the lock 1 s to unlock". Locked, the on-screen controls,
  sheets and menus ignore touch (a touch repeats the note) and the buttons still work. Holding the lock shows its
  progress and unlocks after a second; so does More › Unlock touch.
- **U52 (MUST)** **Screen off**: U87.

**Volume**

- **U53 (MUST)** Volume steps five at a time; a held press repeats after 0.4 s, eight steps a second, and
  going up stops at 100%. Past 100% the player adds its own gain up to **Max volume**; going down takes the gain
  off first. The boost starts again at 100% each time the app opens.
- **U54 (MUST)** Every volume or brightness change, on any screen, shows a level card for about 1.5 s: its
  name, percent, and a bar whose whole is Max volume with a mark at 100%. Past 100% it reads "Boosted"; past 120%,
  "Very loud: can harm hearing and the speakers".

**While a browser is the output**

- **U55 (MUST)** The state names the browser, and Play reads "Hold: play it here" ("Keep holding…" while
  held); the hold takes playback over ("Playing on the handheld"). Transport, seeking, the List sheet, Speed,
  Repeat and Shuffle act on what the browser plays.
- **U56 (MUST)** Equalizer, Sound FX, Display and Picture read "Handheld", dimmed; choosing one says "Plays on
  the handheld only".
- **U57 (MUST)** Volume changes that browser's volume (0–100, five a press; the card reads "Browser volume"),
  not the handheld's, and the boost does not apply.
- **U58 (MUST)** A page that waits for a tap before it may play says so; Back then plays it on the handheld
  instead of leaving.
- **U59 (MUST)** Notes: "This one plays on the handheld" (the browser can't play it), "Nothing more plays in
  this browser", "Your browser went · paused here".

**Errors and leaving**

- **U60 (MUST)** A file that fails says "Can't play this file" with the reason. A network item says that, "Lost
  the connection" or "Can't reach it", and Play becomes **Retry** ("A tries again from where it stopped"; N14).
- **U61 (MUST)** Back leaves the screen and keeps playing (S6). Stop stops.

### 2.5 Like and Add to playlist

Read: FEATURES.md "Like and Add to playlist".

- **U62 (MUST)** A song or a video can be liked; photos, books and folders cannot. A like belongs to the file,
  wherever it plays from. Like is on the playing screen (its key; **L3**), in the Now playing key's menu, and on a
  card's or row's More.
- **U63 (MUST)** Liking adds to **Liked**: "Added to Liked". Again: "Removed from Liked". A save that fails:
  "Couldn't save Liked". A liked file wears a heart in Files, Network, Home, playlists and Music.
- **U64 (MUST)** **Add to playlist…** opens a picker: New playlist… first, then playlists by last change. One that
  already has the item says so; choosing it asks **Add again?**.
- **U65 (MUST)** Add to playlist… is offered for: what plays, a file, a selection, a folder, an album, an artist, a
  Recent card, a playlist's ticked items.
- **U66 (MUST)** "Added to Liked" carries the title, and the Like key shows a filled heart while the file is
  liked. After Add to playlist the note says where it went, and the key shows a check for a moment. A second copy:
  "Added again to <name>".

### 2.6 Sound

Read: FEATURES.md "Sound: equalizer and effects".

- **U67 (MUST)** The equalizer and the effects change music only (songs, audiobooks). A video's sound is never
  changed.
- **U68 (MUST)** **Equalizer**: ten bands, 31 Hz to 16 kHz, ±12 dB, heard at once. A double-tap on a band sets it
  to 0 dB. Twelve built-in presets; loud ones are turned down a little so they don't distort. A changed preset
  becomes **Custom**, keeps playing, and is remembered.
- **U69 (MUST)** **Save** writes over the user's own preset it came from; after a built-in it makes a new one,
  named (24 characters at most, not a built-in's name). Options: All presets, Save as new preset, Rename, Delete
  (asks), Reset (back to the preset's own values).
- **U70 (MUST)** **Effects**: None, Room, Concert hall, Church, Cave, Wide stereo, Headphones (crossfeed). The
  effect is separate from the equalizer's switch.
- **U71 (MUST)** Both hold across songs, lists, screens and restarts. Changing them never interrupts the song. A
  note says when the preset, the effect, or the equalizer's on / off changes.
- **U72 (MUST)** In the equalizer: LEFT / RIGHT choose a band, UP / DOWN change it by 1 dB, heard at once (a
  dragged band acts live); previous / next preset (L2 / R2); on / off (Y); Save (A); the preset's options (X).
- **U73 (MUST)** The note names all three: "Equalizer · Rock · On". The equalizer chip reads the preset's
  name, "Custom", or "Off"; the Sound FX chip the effect (None, Room, Hall, Church, Cave, Wide, Phones).
- **U74 (SHOULD)** The reverbs (Room, Concert hall, Church, Cave) use more of the processor than the rest.

### 2.7 Sleep timer

Read: FEATURES.md "Sleep timer".

- **U75 (MUST)** Choices: pause after 15, 30, 45, 60 or 90 min, **End of this song** (video; chapter where there
  are chapters), Off. The sheet opens on the one in use, or on 30 min. Setting one replaces a running one and
  counts from now, playing or paused: "Sleep timer · 30 min · pauses at 22:17". Off: "Sleep timer off".
- **U76 (MUST)** While it runs, what is left shows on the playing screen's Sleep key and as a badge on every page.
  The sheet can add the snooze to a running one. Snoozing End of this song makes it a length counted from the
  song's end.
- **U77 (MUST)** The last minute fades the player's own volume to silence; the system volume does not move. A card
  counts down ("Sleeping in 0:48"). Only three things act then: **snooze** (A), **off** (B), and the volume. The
  volume returns within a second. End of this song has no fade.
- **U78 (MUST)** At its end it pauses, at the place where the fade began. The display turns off and the handheld
  sleeps 3 s later (setting **When the sleep timer ends**). A key or touch in those 3 s wakes the display, calls
  the sleep off, and leaves it paused. A copy, a move or a download in progress keeps it awake, paused (while
  **Stay awake for copies and downloads** is on).
- **U79 (MUST)** After the timer's pause, the first key shows "Paused by the sleep timer" and "A plays", and still
  does its job.
- **U80 (MUST)** Stop, any sleep, and a quit turn it off. If the list ends first, the last minute starts then.
  With the lid shut under Keep playing, the power key in the last minute is the snooze.
- **U81 (MUST)** End of this song has its own last-minute card: "Sleeping after this song · 0:48". During
  a last-minute card every other key only wakes a dark display. A song's display carries a quiet "N min" mark
  while a timer runs.
- **U82 (MUST)** In the sheet: the confirm key sets the focused length and closes; **snooze** (X) adds to a
  running timer and closes; Back closes.
- **U83 (MUST)** A browser signed in to the dashboard does not keep the handheld awake after the timer.

### 2.8 Power, lid, display and keys

Read: FEATURES.md "More" (Lock, Screen off, Lid, Power key, Volume keys, Headphones out, Sleep). The settings named
here are listed in §2.10.

- **U84 (MUST)** **When the lid closes**. Pause: closing pauses and the handheld sleeps; opening keeps it paused.
  Keep playing: while something is loaded, playback goes on with the lid shut and the handheld does not sleep. The
  first start with no value saved asks once (Pause first) and says where to change it.
- **U85 (MUST)** With the lid shut under Keep playing and something loaded:
  - the power key plays and pauses; held 2 s it sleeps the handheld. While a browser is the output, it takes
    playback to the handheld ("Playing on the handheld");
  - a volume key pressed is one volume step; held 0.6 s it is next / previous, one step a hold;
  - the shoulder keys do nothing, act on a 0.6 s hold, or act at once, by their setting;
  - everything else is ignored.
- **U86 (MUST)** Headphones pulled out, Bluetooth headphones gone, or a USB sound card unplugged pauses, when the
  handheld itself plays. Plugging back in does not play. Headphones connecting while something plays move the
  sound there without changing play, pause or the place.
- **U87 (MUST)** **Screen off** (More, or Quick settings' Screen off now) turns the display off. On the playing
  screen the playback buttons keep working with it off (play / pause, seek, volume, previous / next, chapters,
  Like); any other key or a touch turns it on and does nothing else. On any other page any key only turns it on.
- **U88 (MUST)** The display also turns off by itself after the **Screen off (music)** or **(video)** time with no
  key or touch, on any page, but only while something plays (not paused, loading or in error), and not while a
  photo or a comic is shown, a slideshow runs, or text entry or a dialog is open.
- **U89 (MUST)** **Dim before turning off**: for the last 5 s before U88 the display dims smoothly to a third. A
  key or touch then only brings it back. It applies only when the time is longer than 5 s.
- **U90 (MUST)** The handheld does not idle-sleep while: a song or video plays (paused is not playing), a
  dashboard page plays or was used in the last 2 minutes, a file job or a download runs (U92), or the charger is
  in. With nothing playing it sleeps after the system's idle minutes, counted from the last key, touch or page
  turn.
- **U91 (MUST)** Waking leaves what was paused paused (S10).
- **U92 (MUST)** **Stay awake for copies and downloads**: on, a copy, a move, a book or chapter download, or an
  update holds off the sleep until it is done. Off, the handheld may sleep mid-job.
- **U93 (MUST)** In incognito, a lid closing or a sleep does **Close all** (stop everywhere, close books and
  photos, go Home, leave incognito), **Nothing**, or **Quit**. Close all and Quit win over Keep playing.
- **U94 (MUST)** **Text entry** is one component everywhere a name, an address, a password or a search is typed.
  Delete removes a character and, on an empty field, closes it keeping what was there before. Done submits. A
  password shows as stars; a port takes digits only.
- **U95 (MUST)** Under the shut lid: volume stops at 100% (a boost set before stays); a key held 5 s is
  taken as stuck and ignored until let go; with Button hotkeys off the shoulder keys do nothing. With nothing
  loaded, shutting the lid sleeps the handheld as usual. While the lid is set to Pause, the three lid-key settings
  are dimmed and read "The lid pauses".
- **U96 (MUST)** Text entry also has: moving the caret (L / R), space, a shift that stays on until pressed
  again, clear all, switching letters, numbers and symbols, and a cancel that leaves the field as it was.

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
- **DT10 (MUST)** A video's row also says its folder, size and date ("Movies · 2.1 GB · 12 Nov"). A folder shown
  while Show hidden folders is on is marked "hidden". A read-only folder says "Read only" with a lock.
- **DT11 (SHOULD)** A long name with no spaces wraps after "-", "_", "." or "/" before it breaks mid-word.

### 2.10 Settings

Read: FEATURES.md "Settings", "Settings from START". Source: `settingDefs()` in `src/settings.cpp`,
`src/ui_settings.cpp`, `src/substyle.cpp`.

- **ST1 (MUST)** Settings opens from any screen (**START**) on its groups, and closes back to where the user
  was: the player, the page of a book, the folder. Each group's entry shows a one-line summary of its state
  ("Resume on · …", "History off · …").
- **ST2 (MUST)** In a group: UP / DOWN choose a row, LEFT / RIGHT change it in place, the confirm key steps it
  on or runs an action row; a touch on a value's left side steps back, elsewhere on. L / R go to the neighbouring
  group, without wrapping. Back returns to the groups, then closes. The help of the row under the cursor is shown.
- **ST3 (MUST)** A change applies at once and is saved. Nothing needs a restart.
- **ST4 (MUST)** Ten groups, in this order: Playback, Subtitles, Music & sound, Photos, Reading, Files &
  history, Power & screens, Web dashboard, Updates, About. Rows are listed below in the order shown, default first.
- **ST5 (MUST)** **Playback**

  | Row | Values | What it does | Rule |
  |---|---|---|---|
  | Remember position | On / Off | A video opens where it was stopped. Songs always start at the beginning | V5 |
  | Remember audio track | On / Off | Keeps each file's audio track; a new file starts in the language chosen last | U38 |
  | Remember subtitles | On / Off | The same, for subtitles | U36 |
  | Max volume | 120% / 100% / 150% | How far volume goes; past 100% the player adds its own gain. Choosing 150% first shows a warning, "Up to 150%": over 120% can damage hearing and the speakers | U53 |
  | Button hotkeys | On / Off | Off: buttons can't pause, skip or close while something plays; touch still can | U29 |

- **ST6 (MUST)** **Subtitles**: how plain subtitles (SRT, VTT…) look, with a live sample, "Subtitles look like
  this". Styled subtitles keep their own look, and while such a video plays the page says so.

  | Row | Values | What it does |
  |---|---|---|
  | Font | Inter / Inter Bold / Pixelify Sans / Fusion Pixel | The typeface |
  | Size | Medium / Small / Large / Extra large | The text size |
  | Colour | White / Yellow / Cyan / Green / Pink / Grey | The text colour |
  | Border | Normal / None / Thin / Thick | The outline's width |
  | Border colour | Black / Dark grey / Dark blue | The outline's colour |
  | Text encoding | Auto / Central European (1250, 8859-2, 852) / Cyrillic (1251, KOI8-R) / Greek / Turkish / Baltic / Hebrew / Arabic / Western | How a subtitle file's letters are read. Auto reads UTF-8 or detects the code page |

- **ST7 (MUST)** **Music & sound**

  | Row | Values | What it does | Rule |
  |---|---|---|---|
  | Music display | Art + visualizer / Album art only / Visualizer only / None | What shows with a song | M23 |
  | Ambient mode | On / Off | The song's art, blurred, as the backdrop | M28 |
  | Autoplay | On / Off | Music-section lists play on past their end | M12 |
  | Visualizer style | Ribbon / the other fourteen | Which visualizer is drawn | M27 |
  | Visualizer frame rate | 45 / 30 / 60 fps | How smoothly they move; 30 is lightest | M27 |
  | Equalizer | (opens it) | Music only | §2.6 |
  | Sound effect | (opens it) | Music only | §2.6 |

- **ST8 (MUST)** **Photos**

  | Row | Values | What it does | Rule |
  |---|---|---|---|
  | Keep zoom between photos | On / Off | The next photo opens at the same zoom and place | P3 |
  | Drag moves | The box / The photo | What a drag moves while zoomed | P2 |

- **ST9 (MUST)** **Reading**: the defaults for every TXT and EPUB; a book's own Text options override them.

  | Row | Values | What it does | Rule |
  |---|---|---|---|
  | Font | Serif / Sans / Mono / Pixel / CJK pixel | The text's font | B19 |
  | Text size | Large / Small / Medium / Larger / Largest | Five sizes | B19 |
  | Line spacing | Normal / Tight / Loose | | B19 |
  | Margins | Normal / Narrow / Wide | | B19 |
  | Colours | Match theme / Dark / Light / Sepia / Black | The page's colours | B19 |
  | Text opens as | Scroll / Book mode | How a new text opens | B15 |
  | PDF opens as | Single page / Strip | How a new PDF opens | B31 |
  | Comics open as | Strip / Single page | How a new comic opens | B31 |
  | Dim the controls while reading | 1 minute / Never / 15 s / 30 s / 2 min / 5 min | The controls dim after that long untouched | B40 |

- **ST10 (MUST)** **Files & history**

  | Row | Values | What it does | Rule |
  |---|---|---|---|
  | Remember last folder | Off / On | Files opens where the user last was | F7 |
  | Show hidden folders | Off / On | Lists hidden folders so they can be unhidden | F8 |
  | Keep play history | On / Off | Keeps Recent. Off also deletes it | H13 |
  | Network files in Recent | On / Off | Off: left out, and the ones there go | N12 |
  | Clear play history | an action, pressed twice | Empties Recent; places are kept. Its value is the count ("12 files", "Empty"), then "Press again to clear"; after, "Play history cleared" | H11 |

- **ST11 (MUST)** **Power & screens**

  | Row | Values | What it does | Rule |
  |---|---|---|---|
  | Brightness | 10% to 100% | The display's light, the system's own level; shown only where it can be set | U16 |
  | Screen off (music) | 30 s / Never / 15 s / 1, 2, 5 min | The display turns off after that long untouched while a song plays | U88 |
  | Screen off (video) | 30 s / Never / 15 s / 1, 2, 5 min | The same while a video plays | U88 |
  | Dim before turning off | On / Off | The last 5 s before that, the display dims | U89 |
  | When the lid closes | Pause / Keep playing | What closing the lid does | U84 |
  | Power key, lid shut | Play / pause / Sleep | Dimmed, reading "The lid pauses", while the lid is set to Pause | U85 |
  | Volume keys, lid shut | Volume and skip / Volume only | The same condition | U85 |
  | Shoulder keys, lid shut | Ignored / Hold / As usual | The same condition | U85 |
  | Lid or sleep in incognito | Close all / Nothing / Quit | What a lid closing or a sleep does in incognito | U93 |
  | When the sleep timer ends | Sleep / Pause | Whether the handheld sleeps after the timer's pause | U78 |
  | Sleep timer snooze | 10 / 5 / 15 / 30 min | How much the snooze adds | U77 |
  | Scroll long titles | On / Off | A long title moves along; off, it is cut with "…" | M29 |
  | Stay awake for copies and downloads | On / Off | A job holds off the handheld's own sleep | U92 |

- **ST12 (MUST)** **About**: the version, the licence and warranty, the note that manga sources are added by
  the user, the libraries used, and a support line. Nothing there changes behaviour.
- **ST13 (MUST)** The Manga reader's settings are a page of its own, not a group here: MG74.
- **ST14 (MUST)** Left out of this section: the Web dashboard and Updates groups; Theme; the rows that exist only
  for a second display (one brightness for both, the second display's own off timer and brightness, the photo
  overview's side, which side Book mode is held); Clock and Battery percentage; and Picture look, which is
  switched off in the app.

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
  removed unasked (H9, PL26).
- **F12 (MUST)** A folder's page shows its path ("Files › Videos › Movies"), how many items it has, and the
  room left on its card.
- **F13 (MUST)** Quiet states: "This folder is empty"; "This folder can't be opened"; a card that is out:
  "This card isn't in the handheld. Its folders come back when it's in again."

### 3.2 What opening a file does

| Kind | Opening it |
|---|---|
| Video, song | Plays it, with the folder's other videos and songs after it (F14) |
| Photo | Opens the photo viewer on the folder's photos (§7) |
| TXT, text EPUB | Opens the text reader at the kept place (§8) |
| PDF, comic EPUB | Opens the page reader at the kept place (§8) |
| CBZ, CBR | Opens the page reader, when the Manga reader is turned on; otherwise says to turn it on (B8) |
| Playlist file | Opens the playlist |
| Anything else | Says nothing here opens it |

- **F14 (MUST)** **The folder is the playlist.** Playing a video or a song from Files makes a list of its own,
  with no playlist to save or pick:
  - It holds every video and song directly in that folder, the ones before the chosen file as well as after it;
    never its subfolders, photos, documents or other files. Videos and songs mix in one list.
  - It is in natural name order, whatever order the folder is shown in: numbers by their value ("Ep 2" before
    "Ep 10"), letters without regard to case.
  - It starts at the chosen file. Next and Previous step it (S17), and the next one starts when one ends. At its
    end it stops (Repeat off), goes round to the first file (Repeat All) or plays the file again (Repeat One).
  - Shuffle, being a lasting setting, applies to it as to any list; the list itself is never shown shuffled.
  - It is taken once, when the file is chosen: files added to the folder later join it the next time something
    there is played.
  - Up next shows it, and the context line names the folder (U22). Recent remembers it as "this folder" (H8).
    Stop or Back from the playing screen lands in the folder on the file that played.
  - A network folder works the same way, from the listing Files already has (N12).
  - A photo makes a list of the folder's photos instead (§7). Playing a photo doesn't stop what plays.
- **F15 (MUST)** Choosing the playing file's row goes back to it (U3).

### 3.3 More and select mode

- **F16 (MUST)** A file's More: **Open** (a document, a folder) or **Play from the start** (a song, a video),
  **Play next**, Add to playlist…, Like / Unlike (only what can be liked), Info, Copy…, Move…, Rename…, Delete. Go
  to album and Go to artist are listed for a song but disabled ("Comes with Music").
- **F17 (MUST)** The folder's More: Select files, **Play all N**, **Shuffle play**, Add folder to playlist…,
  Refresh, Hide folder, Show hidden folders.
- **F18 (MUST)** **Play all N** counts only videos and songs and starts at the top. **Shuffle play** turns Shuffle
  on (the lasting setting) and starts at a random item. With none: "Nothing to play here".
- **F19 (MUST)** **Play next** queues the file right after the one playing ("Plays next"; with Shuffle: next in the
  shuffled order). With nothing playing, or only a photo shown, it plays the file.
- **F20 (MUST)** **Select mode** (**Y**, or a hold on a file): tick and untick; all / none (SELECT); then
  **Playlist**, **Copy**, **Move** or **Delete** for everything ticked; More adds Info for the row under the
  cursor. Back leaves it.
- **F21 (MUST)** Only files and folders inside a card's folder or a usable server folder can be ticked: not the
  places, Home, Recent or the connections ("Nothing to select here").
- **F22 (MUST)** Playlist takes only the ticked videos and songs ("Playlists take videos and songs"), in the order
  they were ticked.
- **F23 (MUST)** **Show in folder** (from the playing screen, a card, a playlist item, Music, Videos, Books) opens
  Files at the file's folder with the cursor on it. Back from there returns where it was asked.
- **F24 (MUST)** **Info** on a file: Name, Kind (Folder, Video, Song, Photo, Comic, PDF, Book (EPUB), Text, or
  "File (.ext)"), Size (a folder: its total and file count), Length, Where, Modified, Path. A network file adds
  Access: "Read and write" or "Read only (for this account)". A file gone meanwhile: "It isn't there any more".
- **F25 (MUST)** Picking files for a playlist (Add files…, Add folder…) is the same page with its own actions:
  All, Cancel, "Add N"; or Cancel, "Add this folder".

### 3.4 Copy, move, rename, delete

- **F26 (MUST)** **Copy… / Move…** hold the item (or the selection) while the user walks to the target folder, on
  any card or a connection. A bar says what is held. **Copy here / Move here** (SELECT) drops it; Cancel lets go.
  This is the app's cut, copy and paste.
- **F27 (MUST)** A copy or a move never replaces anything: a clash becomes "name (2)". A copy into the same folder
  becomes "name (2)"; a move there says "It's already here".
- **F28 (MUST)** Refused, with the reason: a folder into itself ("Can't put it there"); a held item that has gone
  ("It isn't there any more"); a target on a card that is out ("The second card is out").
- **F29 (MUST)** A move within one card is instant. A copy, or a move across cards, shows a job sheet (Copying,
  Moving, Renaming, Deleting, or Opening for a network document) with progress and Cancel ("Stopping…"). Nothing
  half-copied is left. A move deletes its original only once the copy is whole.
- **F30 (MUST)** Before a copy: is there room, and is a file of 4 GB or more being put on a FAT card.
- **F31 (MUST)** A selection goes one file after another under one job sheet. Cancel stops after the file being
  written; the ones before it are done, and the message says how many.
- **F32 (MUST)** **Rename…** types the new name. Refused: an empty name, ".", "..", or one with "/" ("Type a name
  (no /)"); a leading dot ("A name starting with a dot would be hidden"); a name already there ("Something here
  already has that name": a rename never makes a "(2)"). The same name just closes.
- **F33 (MUST)** **Delete** asks in a sheet: "Delete "name"?" or "Delete N files?", saying it is removed for good,
  with Cancel focused. After: "Deleted N files", "Couldn't delete it: is the card read only?", or "Not all of it
  was deleted: X of N were removed".
- **F34 (MUST)** **What is playing can't be moved, renamed or deleted** until it is stopped ("It's playing: stop it
  first"). The same for a folder that holds it, on its own or in a selection.
- **F35 (MUST)** **A rename or a move is followed.** Recent, resume places, playlists and Liked, a document's place
  and bookmarks, and local Manga series and chapters all point at the new path. The libraries are read again.
- **F36 (MUST)** A **delete** leaves a file's entries in Recent and playlists marked gone (H9, PL26). A deleted file
  elsewhere in the playing list leaves that list, and playback is not disturbed.
- **F37 (MUST)** A file job runs behind playback and never pauses it. It keeps the handheld awake (U92).
- **F38 (MUST)** While something is held the bar reads "Copy: open the folder it goes in, then SELECT" (or
  Move). Letting go: "Let go". A stopped job: "Cancelled". No name left to give: "There's no free name for "X" in
  this folder."

### 3.5 Search

- **F39 (MUST)** Search (**L3** on a list, or its key) searches the library: artists, albums, songs (title, artist,
  album, then file name), Music and Videos folders at any depth, videos, and the Books shelf. Not Files' other
  folders and not network folders.
- **F40 (MUST)** It is a tool, not a section: Back returns where the user was. The last query is kept; the empty
  field rests on the last eight searches (none kept in incognito). Choosing a recent search runs it; Edit (**Y**)
  puts it in the field. A search is remembered only once it is submitted or a result is opened.
- **F41 (MUST)** Results: tabs All, Music, Videos, Books with counts; sections in the order Artists, Albums, Music
  folders, Songs, Video folders, Videos, Books. Under All a section shows its first three and a See all row.
  Names that start with the text come first. Case and accents never matter.
- **F42 (MUST)** A result opens as its section would: a song or a video plays with its folder as the list, a book
  opens at its place, an album, artist or folder opens its page. Back from there returns to the results.
- **F43 (MUST)** Typing: the text field opens at once. Delete on an empty field closes it; Done (**START**) shows
  the results; Edit (**Y**) on the results opens the field again with the query. A new search starts on All. Recent
  searches can be cleared (**Clear recent searches**).
- **F44 (MUST)** Order within a section: an artist by name; albums by name, then the albums of an artist the text
  names ("lanterns": The Lanterns, then their albums); a folder by its own name (the Music and Videos folders
  themselves are never results); a song by title first, then those found only by artist or album words, then those
  found only by file name (extension off, `_ - .` read as spaces). A section with nothing is left out.
- **F45 (MUST)** See all: under All, a section that shows only its first three ends with **See all N songs**; opening
  it switches to that kind's tab at that section. The Music and Videos tabs list their sections whole.
- **F46 (MUST)** Returning: Back from an opened result lands on the results with the cursor on the row that was
  opened. From deeper inside an opened Music folder, Back first climbs back to that folder. Going to another section
  directly ends the link: that section is then its own, and Back no longer leads to the results.
- **F47 (MUST)** Each row says what it is: an artist its album and song counts, an album its artist and song count,
  a folder how much is under it at any depth (and its parent when it is not directly in Music or Videos).
- **F48 (MUST)** While the library is first being read, a notice row says so and results fill in as they come.
  Nothing found shows what was searched, says Files' other folders and network folders are not searched, and offers
  **Try another** (edit the query) and **Browse Files**.
- **F49 (MUST)** Searching never touches playback: what plays goes on, and picking a result is the only thing that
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

- **N6 (MUST)** A connection's row shows its name, then its kind and address ("SMB host"), never the password.
  With none: "No connections yet", offering Find nearby and adding one by address. The first listing of a server's
  folder shows "Loading…".
- **N7 (MUST)** A connection's folder is the Files page: the same rows, select mode and More. Adding a server folder
  or selection to a playlist reads its songs and videos first; a failure says "Couldn't add the folder: <reason>".
- **N8 (MUST)** A folder that can't be listed shows the reason and Try again. An empty one: "Nothing to play here".
  A connection deleted meanwhile: "This connection is gone".
- **N9 (MUST)** A folder the account can't write: Move, Rename and Delete refuse, and nothing can be copied in
  ("This account can't change anything in this network folder: you can copy from it, not into it").
- **N10 (MUST)** Copy, Move, Rename and Delete work between a card and a connection, and between connections, by
  the rules of §3.4. A server rename or delete says "Asking the server…". Nothing half-copied is left on either
  side. A job whose connection was deleted: "This connection is gone: add it again in Network".
- **N11 (MUST)** A network book, document or comic is copied to the card first (with progress), then opens. The
  kept copies total 2 GB at most, oldest out first. A network comic with the Manga reader off gives B8's alert.

**Playing**

- **N12 (MUST)** Network files play like local ones without being copied: the folder is the list, subtitles and a
  cover beside a file are found, Recent lists them (setting **Network files in Recent**), and they resume.
- **N13 (MUST)** The player reads ahead, so a short drop doesn't stop it ("Buffering").
- **N14 (MUST)** A connection lost for 20 s, or a server that can't be reached, **stops on that file** and offers
  **Retry**, which plays from where it stopped (U60). It never skips on through the rest of the list.
- **N15 (MUST)** A song from a network folder shows its visualizer still: the visualizer reads local files only.
- **N16 (MUST)** The read-ahead is up to 64 MB.

---

## 5. Playlists

Read: FEATURES.md "Playlists" (all subsections), "Like and Add to playlist".

- **PL1 (MUST)** A playlist is an ordered list of videos and songs. It can mix local and network files. No photos.
  The same file can be in it twice. It holds 2,000 items; an add past that adds what fits and says so.
- **PL2 (MUST)** The list of playlists: Liked first, then the user's by name, each with its item count; the one that
  plays is marked.
- **PL3 (MUST)** **Liked** is built in. Only Like adds to it (newest first). It can be reordered but not renamed or
  deleted. Its Remove is **Unlike**, and a tap on a row's heart unlikes. It holds 2,000; one more lets the oldest
  go.
- **PL4 (MUST)** **New playlist…** asks a name: 40 characters at most, no "/", not one already used (capitals don't
  count).
- **PL5 (MUST)** A playlist's menu: Play, Shuffle play, Rename…, Delete playlist (asked twice), Remove duplicates,
  Remove missing. Deleting a playlist leaves its files where they are.

**Adding**

- **PL6 (MUST)** The list's header counts them ("N playlists", or "No playlists yet"); a row reads "N items"
  ("Empty" for Liked with none). A playlist's page has **Play**, **Shuffle** and, on the user's own, **Add**; its
  header reads "N items · total time".
- **PL7 (MUST)** An item's row: its place, kind, name, a heart if liked, its length. The playing one has the
  play mark in place of its number, "Now", and how far it has got.
- **PL8 (MUST)** Empty states: Liked, "Nothing liked yet" and how to like; another, "<name> is empty" with Add
  files and Add folder. A playlist whose file can't be read: "This playlist can't be opened".
- **PL9 (MUST)** From anywhere: Add to playlist… (U64, U65). From Files: select mode's Playlist; a folder's Add
  folder to playlist…. From inside a playlist: Add files… and Add folder…, which open the file list to tick from.
- **PL10 (MUST)** A folder adds only the files directly in it, in the folder's order. Photos are skipped, and the note
  says how many.

**Playing**

- **PL11 (MUST)** Choosing an item plays the playlist from there. **Play** starts at the top. **Shuffle play** turns
  Shuffle on (the setting, S14) and starts at a random item.
- **PL12 (MUST)** Next and Previous step it as a folder. With Repeat All it starts again after its last item.
- **PL13 (MUST)** An item's More: Play from here, **Play next**, Move, Remove from playlist, Show in folder.
- **PL14 (MUST)** The playing row shows where it has got to.
- **PL15 (MUST)** Network items keep their subtitles and covers; the first one may start a moment later while its
  folder is read.

**Editing**

- **PL16 (MUST)** Select mode: tick items, all / none; then **Remove** (asked twice; the files stay), **Move**, or
  **Add to…** another playlist.
- **PL17 (MUST)** **Move**: the ticked items gather into one block that moves a row, a page, or to the top or foot,
  then is put down or put back. A single row can be dragged by its grip.
- **PL18 (MUST)** **Remove duplicates** keeps the first of each. **Remove missing** takes out items whose file is on
  no card now, after saying how many. Network items are never taken out by it.
- **PL19 (MUST)** A change is saved about a second after it is made, and on leaving. Each playlist is an `.m3u` file.
- **PL20 (MUST)** A file renamed or moved in Files stays in its playlists and in Liked, at its new path (F35).

**Editing the list that plays**

- **PL21 (MUST)** Select mode's title counts ("N selected"); a move's says where the block would land
  ("Moving N", "to place N of M", "to places A and B of M"). Every row shows a grip while selecting.
- **PL22 (MUST)** Notes: "Deleted <name>", "Removed N from <name>".
- **PL23 (MUST)** Editing the playlist that is playing changes what plays next, and nothing restarts: items added
  after the last one play after it, removed ones are skipped, moved ones play in their new place. With Shuffle,
  added items play after the rest of the round.
- **PL24 (MUST)** **Remove from list** in Up next takes the item out of the list that plays only; the playlist's file
  is unchanged, and the row says so. Removing the playing item goes on to the next; with none after it, it stops.
- **PL25 (MUST)** The queue is the list that plays. There is no separate queue: **Play next** (F19, PL13) puts an item
  after the current one in that list.

**Missing items**

- **PL26 (MUST)** An item whose file is gone (deleted, its card out, its connection deleted) reads **Gone**. While
  the playlist plays, Next and Previous skip gone local files with a note. A gone item offers Remove from playlist.
- **PL27 (MUST)** A Gone row states why: "not found", or "connection deleted".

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
  the list's last song starts, 10 more songs not yet in the list are added in random order, and again when the
  last of those starts, so the music never runs out. Never for playlists, Files, Videos, or under Repeat All /
  One. A list reopened from Recent brings its added songs back, and Autoplay goes on from there as it is set now.
- **M13 (MUST)** Added songs sit in Up next under "Autoplay · songs picked for you", with Turn off. Off, the
  heading reads "Songs picked for you", with Turn on, and the list ends at its last song. Turning it off never
  takes the added songs out. Turned on while the last song plays, the 10 are added at once. Notes: "Autoplay on",
  "Autoplay off". The same switch is in the song's More and in Settings. An added song stays marked as added,
  even after it has been chosen from Up next or played; its row's note reads "Picked by Autoplay".
- **M14 (MUST)** A line says where the list comes from and how much: "From Music on both cards · 148 albums ·
  N artists · 1,912 songs". With none: "No Music folder on either card". During the first read it counts live ("N
  songs so far"), under a notice "Reading Music on <card>" with "N of M folders · N songs read". Videos and Books
  have the same line.
- **M15 (MUST)** An album's tile: cover, name, artist, "year · N songs", and a play or pause mark while one of
  its songs plays. An artist's row: "3 albums · 34 songs"; the unknown artist sorts last. Untagged songs are under
  "Unknown artist" / "Unknown album".
- **M16 (MUST)** An album's page: cover, artist · year, "12 songs, 1 a video · 41 min", and Play, Shuffle, Add
  to playlist. A song's row: track number, length, heart, "VIDEO" on a music video, and the play or pause mark in
  the number's place on the one playing. An artist's page: "N albums · N songs · total time", their albums, then
  "Songs · N" with each song's album and length.
- **M17 (MUST)** Folders: the path ("Music › X · 4 songs"); a folder's row counts the songs under it at
  any depth; a song's row has artist, length, heart and "Now". Back climbs, the cursor on the folder left.
- **M18 (MUST)** Play random with an empty library: "No songs in the library yet".

### 6.2 A song playing

- **M19 (MUST)** A song opened from a list starts from its beginning. Remember position is for videos.
- **M20 (MUST)** A list plays song after song with no action from the user. At the end, Repeat off: S9. (The app
  makes no promise of gapless joins, and has no lyrics.)
- **M21 (MUST)** Audiobooks (M4B) play as music, with chapters (U48).
- **M22 (MUST)** The playing screen and its sheets: §2.4. Sound: §2.6.

### 6.3 What a song shows

- **M23 (MUST)** **Display** has four modes, one always in use: Album art only, Art + visualizer, Visualizer only,
  None. Title, artist and album (with its year) are always shown. A song with no art shows a placeholder in the
  same arrangement. The Display sheet also carries the Ambient mode switch.
- **M24 (MUST)** A chapter's name shows under the title for an audiobook or a song with chapters.
- **M25 (MUST)** While Repeat is All or One, its mark shows with the song in every Display mode.
- **M26 (MUST)** The mode is a setting (**Music display**) and is kept.
- **M27 (MUST)** **Visualizer**: fifteen styles, drawn in the theme's colours at the visualizer frame rate. They
  follow the music's spectrum and stay still in silence. Changing mode or style, or to None and back, never
  interrupts the sound. A style no longer offered reads as Peaks.
- **M28 (MUST)** **Ambient mode**: the song's art, blurred and muted, is the backdrop behind the player and the
  pages while a song plays; text keeps its contrast. A new song's art cross-fades in. Art with no usable colour,
  or none, falls back to a plain ground. Never behind a book, a comic, a photo or a video.
- **M29 (MUST)** A title too long for its place scrolls once or twice, then rests (**Scroll long titles**; off, it
  is cut with "…"). Such a title also leaves out a start it shares with its artist, album, folder or playing list
  when that start ends at " - ", ": ", " | " or "_" and three letters or more are left. Lists, Search and Info
  keep the whole name.
- **M30 (MUST)** The fifteen styles, in order: Peaks, Ribbon, Mirror bars, Faders, Horizon, Grid, Starfield,
  Strings, Helix, Sparks, Bouncy keys, Rocket, Lanterns, Sleepy moon, Dance line.
- **M31 (MUST)** The Display sheet: the four modes, then "Visualizer · <style>" and the styles. With Album
  art only or None the line reads "<style> · not shown now"; the style can still be set, and is kept. Moving the
  cursor changes nothing; choosing sets the mode or style at once. SELECT steps the mode.
- **M32 (MUST)** The visualizer freezes in place while paused.
- **M33 (MUST)** None shows the title, then "artist · album". A song with no art shows a drawn record in its
  sleeve.
- **M34 (MUST)** Ambient's backdrop fades out over half a second when the song stops; the previous art stays
  until the new one is read.
- **M35 (MUST)** The moving title also runs on the focused row of a list (one pass, once the cursor rests)
  and in Quick settings' Now playing block. One title moves at a time, and a sheet over it holds it at its start.

### 6.4 Music in the background

- **M36 (MUST)** A song plays on behind every page, and under a photo, a book, a comic and the Manga reader.
  Nothing is asked, and the reader never pauses or quiets it.
- **M37 (MUST)** Under a reader or a photo the song is sound only: its visualizer rests.
- **M38 (MUST)** In a reader or the photo viewer the buttons are theirs. The song is reached through Quick
  settings' Now playing block (U15), and its Open goes to the playing screen; Back returns to the page.

### 6.5 The Videos library

Read: FEATURES.md "The Videos section".

- **V1 (MUST)** Three views: **All** (by name), **Folders**, **Not finished** (newest first; what V5 would resume).
  The library is every video under the folders named Videos or Movies at the top of each card, plus the system's
  own videos folder where there is one. A video elsewhere is in Files; one inside a Music folder belongs to Music.
- **V2 (MUST)** **Folders**: the folders directly inside the library's folders, each with its count, then the loose
  files. Opening one lists everything under it, however deep.
- **V3 (MUST)** Choosing a video plays it from where it was left (V5), with the view's rows as the list. More: Play
  from the start, Add to playlist…, Like, Show in Files, Info, Copy…, Move…, Rename…, Delete, and **Sort** (Name,
  Newest first, Biggest first; Not finished keeps its own order). After a delete, rename or move the library is
  read again. Rows, thumbnails and facts: DT2–DT5.
- **V4 (MUST)** The views show their counts ("All N", "Folders N", "Not finished N") once the first read has
  ended. A Not finished row shows its place. With none: "No videos here yet".

### 6.6 A video playing

Read: FEATURES.md "Controls › While playing", "Picture size", "Chapters".

- **V5 (MUST)** **Resume** (Remember position, on): reopening a video continues where it stopped, if that was 5 s
  or more in, and neither within 15 s of the end nor past 97%. Otherwise it starts again. Play from the start
  ignores the place. Places are kept for the 300 most recent files.
- **V6 (MUST)** The same rule decides Resume on Home's card, Not finished, and a row's "left at" line.
- **V7 (MUST)** **Audio**: the file's tracks. With Remember audio track, each file keeps its track, and a new file
  starts in the language chosen last.
- **V8 (MUST)** **Subtitles**: Off, the tracks in the file (SRT, ASS/SSA, PGS, VobSub, VTT), and files beside it
  (`movie.srt`, `movie.en.ass`). Remember subtitles works as for audio. **Subtitle style** (font, size, colour,
  border, text encoding) applies to plain subtitles; styled ones keep their own look.
- **V9 (MUST)** Changing a track, the picture size or the speed never reopens the file.
- **V10 (MUST)** **Picture**: Fit (whole picture, bars), Fill (cropped), Stretch. It applies to every video while
  the app runs and is not saved across a restart. **Adjust**: Brightness, Contrast, Saturation, Gamma, saved for
  every video, never applied to a photo.
- **V11 (MUST)** Seeking: U25, U26. Chapters: U48. Speed: U41. Shuffle and Repeat: S14.
- **V12 (MUST)** Videos are decoded by the CPU. A file that takes a moment shows Loading; **Info** shows how it
  keeps up. The app never freezes while a file opens.

### 6.7 A video in the background

- **V13 (MUST)** Leaving the playing screen keeps the video playing, picture and sound, while the user browses.
- **V14 (MUST)** Under a **photo**: the sound goes on; the picture is neither shown nor decoded. The photo closed,
  the picture is back where the video has got to.
- **V15 (MUST)** Under a **text or a PDF**: the reader shows its pages; the video's sound goes on, and the video
  keeps decoding unseen.
- **V16 (MUST)** A **comic or Manga** asks first (B54, MG70).
- **V17 (MUST)** End of a video's list, Repeat off: it stops. If the playing screen was up, the user is back in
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
  apply to photos, and a photo is never colour-adjusted (V10).
- **P5 (MUST)** Photos are not in the session, not in Recent, and keep no place. Back closes on one press, to where
  the photo was opened.
- **P6 (MUST)** **Slideshow** (More, with more than one photo): "Slideshow: a photo every 5 s"; the row becomes
  **Stop slideshow** ("Slideshow stopped"). Stepping by hand doesn't stop it. It ends at the last photo ("End of
  the slideshow") and when another screen takes over.
- **P7 (MUST)** More: Shown, Keep zoom, A drag moves (changed in place), Slideshow, Info, Show in folder, Photo
  settings, and for a photo on a card Copy…, Move…, Delete. Copy and Move close the viewer onto the photo's folder
  with the photo held (F26). Delete asks, then closes the viewer. None of the three is offered for a network photo.
- **P8 (MUST)** **Info**: Name, Folder, Size, Format, Resolution, an animation's length, Taken, Camera, and the
  view (zoom, turned).
- **P9 (MUST)** A photo stops nothing: a song plays on, a video's sound plays on (V14), a list goes on to its next
  item. A slideshow and a song run together.
- **P10 (MUST)** A double-tap zooms to 200% at that spot, and again shows the whole photo. A tap on the
  overview looks there. A flick after a drag glides on; a touch ends it.
- **P11 (MUST)** Shown with a photo: "Zoom N%" and its size "W × H"; "Loading…" while it opens; "This photo
  can't be shown:" with the reason. Notes: "Turned 90°", "Zoom N%". Previous and Next are dimmed at the ends ("This
  is the first one", "This is the last one").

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
- **B7 (MUST)** Only Reading now's covers carry a progress bar. The Shelf is in natural name order.

### 8.2 Opening and places

- **B8 (MUST)** Files lists and opens every document. A **comic (CBZ, CBR) needs the Manga reader turned on**;
  without it: "Comics need the Manga reader: Turn it on in Extensions to read CBZ and CBR files". A comic EPUB and
  a PDF open without it.
- **B9 (MUST)** Every document opens where it was left and goes into Recent with its place (H4). In incognito the
  place and bookmarks are kept, and Recent is not written.
- **B10 (MUST)** A place and its bookmarks follow a document that is renamed or moved, even while it is open (F35).
- **B11 (MUST)** A place is shared with other readers of the same book (the web dashboard). The latest turn wins,
  but a move made elsewhere never jumps the open reader: Contents or More offers "Where <device> is · 42%" (or "·
  page 12") instead.
- **B12 (MUST)** A PDF locked with a password says so and does not open. A page that fails to load says so, and
  the confirm key tries again.
- **B13 (MUST)** Back from a reader returns to where the document was opened (Files, the shelf, Recent).
- **B14 (MUST)** A file that can't open says why. A text: "This file is empty", "This file can't be opened",
  "This EPUB has no chapters (it may be damaged)" and the like. Pages: "This PDF has no pages", "This page is
  locked with a password", "This page is too big", "This page can't be read", "Not enough memory for this page",
  "Too many files in this archive", "This kind of file can't be read". A text EPUB sent to the page reader: "This
  EPUB is a book of text: open it from Files".

### 8.3 The text reader (TXT, text EPUB)

- **B15 (MUST)** The text scrolls: a few lines, a screenful, or smoothly; a bar shows how far through and jumps
  anywhere. **Text opens as** sets Scroll or Book mode for a new text.
- **B16 (MUST)** A TXT of any size opens at once and jumps anywhere at once: only the text shown is ever read.
- **B17 (MUST)** An EPUB keeps its headings, paragraphs, bold and italic, quotes and pictures, in the reader's own
  font and colours. **Contents** lists its chapters.
- **B18 (MUST)** **Book mode**: the text as pages, turned instead of scrolled, each page showing how far through.
  Pages are made from where the reader is, never from the start of the book. A turn says "Next page" or "Previous
  page" for a moment. **Page turn**: animated, or Off (the pages change at once); it is remembered.
- **B19 (MUST)** **Text options**: Go to, Find…, Bookmarks, View (Scroll, Book mode), Font (Serif, Sans, Mono,
  Pixel, Pixel CJK), Text size (five), Line spacing, Margins, Colours (Match theme, Dark, Light, Sepia, Black),
  Brightness & filter, Encoding (TXT). Each book's own options override Settings › Reading's defaults for that
  book. Match theme gives a light page with a light theme, black with High contrast, else dark; a colour picked by
  hand holds whatever the theme.
- **B20 (MUST)** **Encoding** is found by itself (UTF-8, UTF-16, or an old code page) and can be set by hand. A
  choice made by hand is not saved: it stays for every text opened until the app quits, then is Auto again.
- **B21 (MUST)** **Bookmarks**: Add a bookmark here keeps the place under its first words ("Bookmarked"; with no
  words, "Bookmark"). At a place that has one: "There's a bookmark here already". The list is in reading order;
  go to one, delete one (asked twice). There is no limit.
- **B22 (MUST)** **Find** (**L3**): goes to the next match from here, round past the end, every match marked:
  "Found "x"", with next and previous stepping them. None: "No "x" in this book" (or text). Letters match in any
  case. A TXT is searched as it lies on the card, an EPUB chapter by chapter; a long search shows progress and can
  be stopped ("Find stopped").
- **B23 (MUST)** Shown while reading: how far through ("N%"), and for a TXT the encoding found. The scroll
  slider shows its percent while dragged. Before it opens: "Opening…", or the error.
- **B24 (MUST)** By touch: a drag scrolls and stops where the finger lifts, a flick glides, a tap on the
  upper half goes a screen back and on the lower half a screen on.
- **B25 (MUST)** In Book mode a swipe turns the page, a tap near either end turns that way, and a tap in the
  middle shows the **Book bar**: the title, how far (an EPUB: "Chapter N of M"), Contents, Text, Light, Find, Back
  to scrolling. Book mode is entered by its key (SELECT); there, that key or Back returns to scrolling, and Back in
  scrolling closes the document.
- **B26 (MUST)** Back leaves Find and the text stays where it is; during a search Back stops it.
- **B27 (MUST)** A bookmark's row shows its words and its percent. Deleting asks by a second press ("X again
  to delete it").

### 8.4 The page reader (PDF, comic EPUB, CBZ, CBR)

- **B28 (MUST)** A page at a time, sharp at any zoom: each page is drawn for the size it is shown at.
- **B29 (MUST)** Layouts: **Single page**, **Vertical scroll** (Strip), **Fullscreen** (the pages take the whole
  display; the controls show when asked and go after four seconds untouched). Leaving Fullscreen returns to the
  layout before it, and a line says so on the way in.
- **B30 (MUST)** The layout and the fit are kept for the next document.
- **B31 (MUST)** A new PDF opens by **PDF opens as** (Single page by default); a new comic by **Comics open as**
  (Strip by default).
- **B32 (MUST)** Single page: back / on moves through a zoomed page first, then to the next page; previous / next
  page go straight to it; the direction keys zoom and the stick pans; **Turn** rotates a quarter. Vertical scroll:
  a key moves a screenful and the stick scrolls. **Page fit**: Page or Width.
- **B33 (MUST)** **Pages**: every page small, the current one marked; choosing one goes there. Its tabs are Pages N
  and Bookmarks N; bookmarked pages are marked. With no bookmarks: "No bookmarks in this one yet", and how to make
  one. A page slider goes far quickly.
- **B34 (MUST)** **Bookmark this page** / **Remove this bookmark** (More): "Page N bookmarked", "Bookmark removed".
  Kept with the document's bookmarks, with no limit.
- **B35 (MUST)** More: Info, Show in folder, Light & filter, Reading settings, and another reader's place (B11).
- **B36 (MUST)** Shown while reading: the file's name, "Page N of M · zoom% · Fit page" (or Fit width). The
  slider shows "Page N" while held. "Loading…" while a page is drawn; "A page didn't load · A: try again". A zoom
  change shows "Zoom N%".
- **B37 (MUST)** A double-tap zooms to 200% at that spot, or back to the fit. A tap or drag on the overview
  moves the view; a drag pans (in Strip, scrolls). The confirm key moves a screenful on in Strip, and toggles 200%
  and the fit in Single page.
- **B38 (MUST)** In Fullscreen a tap in the middle shows the navigation: the name, "Page 4 of 30", the page
  slider, Page back and on, Pages, View, and the way out. A tap near an edge turns a screenful. **View** is a
  sheet: Layout, Page fit, Zoom, Turn, Light & filter; a change applies at once.

### 8.5 Brightness while reading

- **B39 (MUST)** Every reader has **Brightness & filter**: the display's light (10–100%), **Extra dim** (the pages
  themselves darkened 10–80%, kept for every reader), and **Filter** (Off, Warm, Warmer, Dim; each reader keeps its
  own). While Extra dim or a filter is on, the reader says so.
- **B40 (MUST)** **Dim the controls while reading**: the controls dim after that long untouched (or never, Off).
  The touch that lifts the dim still turns the page.

### 8.6 Catalogs (OPDS)

- **B41 (MUST)** A catalog is an OPDS 1.2 server books are downloaded from, straight into a Books folder, so they
  are on the Shelf at once. **Try Gutenberg** saves a public one. A Calibre server found on the network is offered
  by itself.
- **B42 (MUST)** A catalog's row: its host, who is signed in, how many of its books are on the card, "Downloading
  1" while one comes. More: Open, Edit catalog…, Test connection, Remove catalog… (asks, and says the books stay).
- **B43 (MUST)** The form: Address (a bare host gets `http://`; a `user:password@` part moves into User and
  Password), Name (filled from the catalog's own title; a typed one wins), Sign in (None, or An account), User,
  Password (sealed; "Saved" when editing). **Copy from Manga's servers…** shows only when Manga has an OPDS or
  Kavita server this list hasn't. **Test**: "It works · N books", or why not. **Save** tests first; a failed test
  asks Save anyway / Edit.
- **B44 (MUST)** A catalog shows its folders, then books as covers or a two-line list (More › View). Refresh, or
  pull down, reads it again. The next page loads by itself near the end ("Loading the next page…"), and the count
  reads "20 of 1,204" where the catalog gives one. Back goes up one level. **Search this catalog** shows where the
  catalog has a search; its words are kept for the next.
- **B45 (MUST)** A book already downloaded says **On card**; one in no readable format says **Can't open**, names
  the formats it has, and says Calibre converts it.
- **B46 (MUST)** A book's page: cover, author, summary, and **Download**, with where it saves and the room left.
  Format chips show only when there are several, in the order EPUB, PDF, CBZ, CBR, TXT, each with its size.
- **B47 (MUST)** Downloading shows progress and can be cancelled. Leaving the page leaves it running. One at a
  time: a second says "One at a time: <title> is still coming". Done: "Saved to Books", and the key becomes
  **Read**. Failed: "Couldn't download it: nothing half-downloaded is left on the card", with the reason. A sign-in
  asked for or refused has its own sheet.
- **B48 (MUST)** A book saves to `<card>/Books/<catalog>/<Title> - <Author>.<ext>`, on the card with more room when
  both have a Books folder (one is made on the first card when there is none). It is written under a hidden
  temporary name and renamed when whole; leftovers are removed at the next start. Names are made safe for the
  card's filesystem.
- **B49 (MUST)** More on a book: Download again, **Download every format** (one after another into the same
  folder; a failure or a cancel stops the rest), Show in Files, Info, Delete from the card… (only the files this
  catalog downloaded).
- **B50 (MUST)** Sign-in is Basic or Digest, sent only when the catalog asks and only to the catalog's own host; a
  book's link on another host is fetched without it. Passwords are sealed and never logged. Covers are fetched
  only for what is shown, only from the catalog's host, into a 40 MB cache (least recently shown out first); the
  drawn cover stands in until one lands. A catalog that doesn't answer says why and offers Try again.
- **B51 (MUST)** With none saved: "No catalogs yet", what a catalog is, **Add a catalog** and **Try
  Gutenberg**. Looking for servers: "Looking on this network…"; ones already saved are not offered again.
- **B52 (MUST)** In a grid a book shows a format badge when it is not an EPUB, "On card", a bar while it
  downloads, or "Can't open". A folder's row shows a count where the catalog gives one. A book's page adds year ·
  language · tags and four lines of the summary; while downloading its key reads "0.2 of 0.6 MB · 37%".
- **B53 (MUST)** Notes: "Saved <name>" / "Couldn't save it" (the form); "Removed <name>. Its books stay on
  the Shelf"; "Can't reach …"; "Not a catalog: it answers with something else"; "It leads nowhere"; "No EPUB, PDF,
  TXT, CBZ or CBR of this book"; "Nothing was left to delete". A download that fails: "<title> wasn't saved:" and
  why ("It came empty.", "The catalog sent a web page, not a book.", "It couldn't be written on the card."). With
  no network a catalog says "No Wi-Fi" first. A Kavita address keeps its key sealed and shows it as dots.

### 8.7 Reading while something plays

- **B54 (MUST)** **Comics ask before stopping a video.** A comic (CBZ, CBR, a comic EPUB) opened from Files, Recent
  or a connection while a video plays or is paused asks: **Stay** (focused; Back) or **Stop video & open comic**.
  On stop, the video's place waits in Continue (H2). **Don't ask again** stops the video without asking from then
  on. Music and photos are not affected.
- **B55 (MUST)** A song plays on under every reader (M36–M38). A video's sound plays on under a text or a PDF
  (V15).
- **B56 (MUST)** In a reader the direction keys are the reader's (lines, zoom, turns), not the volume. Volume is
  the volume keys and Quick settings.
- **B57 (MUST)** What played when a book opened is in the same state when it closes, unless the user changed it.
- **B58 (MUST)** Catalog downloads go on behind playback and behind other pages.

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

- **MG1 (MUST)** The Extensions page lists each extension that is on, with a line of what is in it (series read,
  downloads); with none: "No extensions are on" and Manage extensions, which lists each with what it does and an On
  / Off switch. The first time the reader is turned on, a sheet says it reads the user's files and servers and
  sources from repositories the user adds, and that Banana Player doesn't provide or check their content: **Open
  Manga** / **Done**. Manage extensions also opens Manga settings (**X**).
- **MG2 (MUST)** "Get the manga engine?" is asked once, the first time Manga is entered without it: Download
  (241 MB) / Not now, with progress and Cancel; a failure returns the sheet with the reason. After that it is a row
  in Sources › Repositories. A lighter engine (58 MB) is offered at each entry to an older install until taken.
- **MG3 (MUST)** A second-format repository added without the engine is kept as "Waits for the engine" and sent to
  it once it runs. While the engine starts, a notice on every Manga page counts the seconds, then "Extensions
  ready".
- **MG4 (MUST)** A chapter or Resume chosen while the engine starts shows a waiting state with a count ("usually
  about 30 s") and opens by itself when ready. Back cancels. No other key acts meanwhile. If the engine doesn't
  start or isn't installed, a note says so.
- **MG5 (MUST)** Opening a source's series does not start the engine; Resume or a chapter does.
- **MG6 (MUST)** The waiting state names its stage: "Starting the manga engine…" with "12 s · usually about
  30 s" (later "taking longer than usual"), then "Checking this series…", "Getting the chapters…". Notes: "Manga
  engine ready"; "Lighter engine ready: used from its next start"; "Couldn't <do it>: the manga engine isn't
  installed".

### 9.2 Library, History, Browse

- **MG7 (MUST)** Four tabs: **Library**, **History**, **Browse**, **Downloads** (with a count while any are queued).
- **MG8 (MUST)** Series come from four places and are read the same way afterwards:
  1. the **Manga** folder of each card: a folder of pictures is a chapter; a folder of chapters is a series; a CBZ,
     CBR or PDF is a chapter (alone in the Manga folder: a series of one); one level of volume folders;
     `ComicInfo.xml` gives the title, the numbers and the direction; chapters are listed in reading order;
  2. a saved **network connection** (§4): a folder laid out like a Manga folder opens as a series; a folder of
     series folders is browsed; an archive in a folder opens as a one-chapter series. A chapter is copied into
     the page cache first, then read;
  3. a saved **server** (Komga, Kavita, OPDS);
  4. an installed **source**.
- **MG9 (MUST)** **Library**: covers, each with its unread count. A series found on a card is in the library to
  start with; a source's series enters it by the heart. After reading, the series moves to the front.
- **MG10 (MUST)** **Remove missing** (Library's More) takes out series whose files are on no card now, and books
  Files now opens (EPUB, TXT) that were read here before, with their marks and History rows, on a second press.
  With none: "Nothing is missing".
- **MG11 (MUST)** **History**: one row a series, newest first, with the chapter, the page and how far. Choosing it
  continues at that page. On a source's series whose chapter has left its list: "That chapter isn't in the list
  any more".
- **MG12 (MUST)** History's More: Clear the selected item, the last hour, today, the last 24 hours, or all. None is
  asked twice; each acts and says so ("Removed from History", "Cleared the last hour", "Cleared today", "Cleared
  the last 24 hours", "History cleared").
- **MG13 (MUST)** Turning **Reading history** off deletes the History rows, and the tab reads "Reading history is
  off · Turn it on in Manga settings (X)". Places and read marks are kept either way. Incognito keeps nothing in
  History; places and read marks still work.
- **MG14 (MUST)** **Browse** lists: On this handheld, the saved network connections, the saved servers, the
  installed sources (each with its language), then Sources… and Add a server….
- **MG15 (MUST)** **On this handheld** lists the cards' series with their chapter counts. A series' options: Open,
  Info, Delete (its files off the card, on a second press; its place and read marks go too; only inside a Manga
  folder). It also says how to add manga: the Manga folder's path and layout.
- **MG16 (MUST)** A **server**'s form: Kind (Komga, Kavita, OPDS), Name (40 at most), Address (`http` or `https`),
  User, Password (Kavita: an API key). Test: "Connected · N items", or "The server answered, but not like a
  catalogue". The password or key is sealed, and never in a list, a link or a log. Edit; Delete (asked twice).
- **MG17 (MUST)** A **source**: Popular, Latest (where it has one) and Search. Results fill in as the user moves
  down, each with its real cover once fetched. More: "Search this source", "Load this list again". An error offers
  Try again.
- **MG18 (MUST)** **Filters**, where the source has them: each filter a row with its value; an include / exclude
  one cycles Off, Include, Exclude. **Reset** returns the defaults; **Apply** runs the search again from page 1.
  The values last while the app runs.
- **MG19 (MUST)** Series and progress are keyed by a hashed id or a network path without credentials.
- **MG20 (MUST)** A series that can't open now stays in Library and History, dimmed, with the reason ("source
  removed", "not on a card").
- **MG21 (MUST)** Shown: the tab and its count ("Library · 9 series"); on a cover its unread count; on a
  History row "<source> · <chapter> · p. X of Y", its age ("2 h ago") and a bar, or the reason it can't open ("It's
  not on a card now"). Empty Library: "Your library is empty", and where to put files. Browse with no sources:
  "Add sources in Sources". Note: "Removed N missing series".
- **MG22 (MUST)** How to add manga, on On this handheld: "Copy manga into this folder", "Each series is a
  folder".

### 9.3 A series

- **MG23 (MUST)** A series page: **Resume**, and for a source's series **Get**, **Info** and the heart; then the
  chapters, each showing its state. Resume reads "Start · Ch. N" when nothing is started, else "Resume · Ch. N ·
  p. X/Y". It opens the chapter the user was in, else the first unread, else the first. A single-file series opens
  straight in the reader.
- **MG24 (MUST)** A source's series is shown from what was kept when last fetched. Nothing is asked of a source by
  itself: only **Check** asks again, and it replaces the kept list when the answer comes. A list 6 hours old or
  more says when it was checked. A failed check keeps the list and says so.
- **MG25 (MUST)** A series' header: "N chapters · N unread", and for a source's series "· Checked 7h ago" once
  the list is 6 hours old; "Checking for new chapters…" while a check runs. A chapter gone since: "That chapter
  isn't there now". A failed ask: "Couldn't ask the source".

### 9.4 Sources and repositories

- **MG26 (MUST)** **Sources** (from Browse): **Installed**, **Available**, **Repositories**. A check of the
  repositories says how it went ("Installed …", "Updated …", "Removed …", or why not).
- **MG27 (MUST)** **Repositories**: add one by address; each shows when it was last checked. Refresh; Remove, which
  asks "Remove its sources too?" (Yes / No / Cancel). Also rows for "Add from the web dashboard" and, after the
  first offer, "Download manga engine".
- **MG28 (MUST)** **Available**: what the repositories offer that isn't installed. Search needs every word, in a
  source's name, language or repository. Filter is languages plus Installed only. Both apply together. Empty: "No
  sources found", or "Nothing to install" with no repository. Installing checks the source against its repository.
- **MG29 (MUST)** **Installed**: each source with its language and version; Update where there is one; Uninstall
  (asked twice).
- **MG30 (MUST)** **Adult sources** are hidden until Manga settings shows them.
- **MG31 (MUST)** An installed source no repository lists any more is marked **Obsolete** and sinks to the bottom of
  its list. Its series keep their chapters and downloads and say "Its source was removed from the repository; new
  chapters may not come." Obsolete sources not installed are never offered.
- **MG32 (MUST)** A source's row: its language and version, and a mark: Installed, Update, "Updating…". Its
  detail: repository, version, language, with Update greyed as "Up to date" when there is none. An Obsolete one
  lists Uninstall first and no Update, and warns "It may stop working, and it won't get updates."
- **MG33 (MUST)** A repository's row: its address, "Not checked yet" or when, and "Failed" with the error. An
  address starts with `https://`; its index is fetched and checked before its sources show.
- **MG34 (MUST)** Searching Available counts as the user types ("12 of 340 sources"); a line then shows the
  words, the count and Clear. Search and Filter each show when they narrow the list. The search lasts for the
  visit. With nothing installed: "No sources yet".
- **MG35 (MUST)** Notes: "Checking repositories…", "Checking extensions…", "Adding repository…", "Added. Its
  sources come with the manga engine", "Removed the repository and its sources", "Already up to date", "Installed
  <name>", "Updated <name>".

### 9.5 Downloads

- **MG36 (MUST)** **Download** on a source's series: This chapter, Next 5 unread, All unread, Choose chapters…. The
  sheet says how much it will take, where known, and the room left. While the series has failed chapters the sheet
  opens on **Retry failed**, with their count.
- **MG37 (MUST)** **Choose chapters**: tick, then download (**Y**). Each row shows its state; the foot counts the
  ticks and the room ("Nothing ticked · N free").
- **MG38 (MUST)** The queue runs one chapter at a time, two pages at once. A page is tried three times before its
  chapter fails.
- **MG39 (MUST)** A chapter already here or queued is never picked twice: "Nothing to download: already on the card
  or queued". Failed and Paused ones never count as already there.
- **MG40 (MUST)** Picking a **Failed** chapter (by any of the four choices) retries it from the page it stopped on.
  One whose page list was never got stays Failed with no pages; its retry asks the source again, and works only
  while its series is open, else "Download it again from its series page".
- **MG41 (MUST)** A **Paused** chapter resumes only when picked by name (This chapter, Choose chapters). Next 5 and
  All unread leave it paused and say so: "Download queued · N stay paused", or "Nothing new: N paused in
  Downloads".
- **MG42 (MUST)** A chapter's row says its state: **Queued**, pages done (12/40), **Paused**, **On card**, or
  **Failed** with why: "Failed: no connection" (a dropped link, a name not found, a timeout), "Failed: the source
  didn't answer" (the source's server erred), else "Failed: <reason>".
- **MG43 (MUST)** **Downloads** lists the queue, then what is on the card by series with sizes. Pause / Resume (a
  running chapter paused has its fetch cancelled), Pause all, Retry failed, **Clear failed** (the failed chapters
  and the pages they left; not asked; "Removed N failed downloads"). Remove from the queue (a failed or waiting
  one) and Delete from the card are chosen twice.
- **MG44 (MUST)** The queue holds while the card has under 500 MB free. It looks again every 30 s and goes on by
  itself.
- **MG45 (MUST)** Downloads resume where they stopped after a pause, a lost connection or a quit. They run behind a
  song, behind other sections and with the reader closed, and keep the handheld awake (U92).
- **MG46 (MUST)** A download is stored in the card's Manga folder as `<Series>/<Chapter>.cbz` with a
  `ComicInfo.xml`, and shows in On this handheld. Deleting it from the card removes it there too.
- **MG47 (MUST)** A downloaded chapter opens from its file, with no network and without waiting for the engine.
- **MG48 (MUST)** A chapter read online is fetched as the reader needs it (**Preload**) and kept in the **page
  cache**, least recently read out first. The cache also holds chapters copied from a network folder. Covers have
  50 MB more.
- **MG49 (MUST)** A source that needs a browser check says so plainly and offers Try again. It never hangs.
- **MG50 (MUST)** Downloads' header says what the downloads take and the card's free room. A chapter's mark in
  a series: "N / M", "Downloading", "Failed · R retries".
- **MG51 (MUST)** Notes: "No chapters to download", "Downloads paused", "Downloads resumed", "Download
  cancelled". A chapter that can't be kept says why: "This chapter has no pages", "Can't write on the card", "No
  place for the chapter", "The second card is out".

### 9.6 Read marks and bookmarks

- **MG52 (MUST)** Each chapter has a place (its page; in Vertical scroll also the place inside the page), a read
  mark and a time. A read chapter is dimmed and ticked; a started one shows its page; the one Resume opens has a
  dot. A cover's unread count follows the marks.
- **MG53 (MUST)** A chapter is marked read or unread by hand (**X** on it; **Mark read** in the reader's More).
  Held, **Read marks** offers this chapter, **Mark previous as read**, and **Mark all as read** (or unread). Each
  is one change and one save.
- **MG54 (MUST)** A downloaded chapter is matched to its source chapter by number or title. The two share one
  place, one read mark, one History row and one set of bookmarks, whichever way it is opened.
- **MG55 (MUST)** **Page bookmarks**: Bookmark this page / Remove this bookmark; "Page N bookmarked", "Bookmark
  removed". Up to 200 a chapter ("No room for another bookmark"), kept with the place, marked on the Pages grid
  and listed in its Bookmarks tab.

### 9.7 Reading

- **MG56 (MUST)** The reader shows the page, with its controls: the series and chapter, "Page 4 of 12", the reading
  mode, a page slider, and keys for the chapter before, **Pages**, **View**, **Fullscreen**, **Light**, the chapter
  after.
- **MG57 (MUST)** What the reader does:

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

- **MG58 (MUST)** **Reading modes**: Right to left, Left to right, Vertical scroll. A series keeps its own once
  chosen; a chapter whose `ComicInfo.xml` says right-to-left opens that way when the series has none.
- **MG59 (MUST)** **Page fit**: Page, Width, Fill. It applies at once. It is dimmed in Vertical scroll (which fits
  the width), and Book has none.
- **MG60 (MUST)** **Layouts**: the page with its controls; **Fullscreen** (the pages take the whole display, the
  controls shown on request); **Book** (held sideways, a spread of two pages, following the reading mode; a double
  page drawn as one picture is one spread; turns animate unless switched off). In Book a Vertical-scroll series
  reads a page at a time ("Vertical scroll (paged)"). Book is kept for the series; the layout carries to the next
  chapter (**Open fullscreen**).
- **MG61 (MUST)** At a chapter's end a card names the next chapter for about 4 s ("End of chapter"), and forward
  opens it. The last chapter: "You're caught up · That was the last chapter". Back on a chapter's first page opens
  the one before at its last page.
- **MG62 (MUST)** **Get this chapter** (More) is dimmed with its reason ("on the card", "a server's", "queued",
  "failed: see Downloads"). Otherwise it says "Download queued", "Already here or queued", or "Its source isn't
  installed now".
- **MG63 (MUST)** The reader's **Info**: Series, Chapter, "N of M", Page, Bookmarks, Read, and the source or file.
- **MG64 (MUST)** A source's chapter still being fetched says so; one that didn't open says why and offers Try
  again. A page not yet decoded says Loading.
- **MG65 (MUST)** Zoom has sixteen steps from 100 to 800%, with a readout that fades. A double-tap zooms to 200%
  at the finger, or back to the fit. A quarter turn is kept for the chapter.
- **MG66 (MUST)** After a turn in Fullscreen or Book a tag names the chapter, then the page ("Ch. 1 · 12 / 30").
  In Book, at the end it says to turn once more for the next chapter. The end card names the keys that open it.
- **MG67 (MUST)** By touch: a drag turns the page, following the finger (in Vertical scroll it scrolls). In
  Fullscreen a tap in the middle raises the navigation and another closes it; a tap at an edge turns the way the
  pages run. In Book a swipe turns the spread, a tap shows the page numbers and the Book bar, and a zoomed drag
  pans without turning. Controls over the pages hide when a drag starts.
- **MG68 (MUST)** The Pages grid says "You are on page N" and marks that page "Here".
- **MG69 (MUST)** Notes: "Getting the chapter…", "The chapter didn't open", "Can't open this".

### 9.8 Manga and what plays

- **MG70 (MUST)** **Manga asks before stopping a video.** No video plays in the Manga reader or while the engine
  runs. While a video plays or is paused the Manga row is marked "Stops the video", and opening it asks **Stay**
  (focused; Back) or **Stop video & open Manga**, with **Don't ask again** (setting **Manga and a video**). The
  place is kept as Stop keeps it, and Continue reads **Stopped for Manga**. Any other way in stops the video as
  Stop would, with a note.
- **MG71 (MUST)** Arriving on the Extensions page starts and stops nothing. Coming back to it lands on Manga where
  the user left it, unless a video plays.
- **MG72 (MUST)** A song plays on under every Manga page and the reading page; nothing is asked. In the reader
  every button is the reader's; the song is reached through Quick settings' Now playing block, on every Manga
  page.
- **MG73 (MUST)** A video started outside Manga while the engine runs stops the engine at once. Otherwise the
  engine stops five minutes after Manga is left.

### 9.9 Manga settings

- **MG74 (MUST)** The reader's own page, not part of the app's Settings:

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
  | Clear cache | an action, pressed twice; reads "Clear · 214 MB" or "Empty" |
  | Extension support (the engine) | Not installed / Downloading / Installed · 344 MB / Running / Failed; install, or remove (pressed twice) |
  | Adult sources | Hidden / Shown |
  | Reading history | On / Off (Off clears it) |
  | Secure DNS | Off / Cloudflare (1.1.1.1): looks names up over HTTPS |
  | Manga and a video | Ask / Stop (without asking) |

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

**The playing screen and Settings**

39. Play a video with two English audio tracks and one Japanese. The Audio sheet's header reads "3 tracks"; the
   chip names the track's language and, for English, what tells the two apart. Choose another: "Audio: <label>",
   and the film does not reopen. Play a song: its first three chips are Equalizer, Sound FX and Display instead.
40. On a video with no subtitles the sheet reads "None in this file", Off says "No subtitles in this file", and
   Subtitle style… still opens, shows its sample, and Back returns to the sheet.
41. Drag the progress bar: the time and the chapter under the finger show, and nothing seeks until the finger
   lifts. Drag Quick settings' Volume and an equalizer band: each is heard while it moves.
42. While a browser plays a song, choose the Equalizer chip: "Plays on the handheld only". Volume shows "Browser
   volume". Hold Play: it plays on the handheld.
43. Open Settings from a book's page, change Text size, close: the book is where it was, with the new size. Set the
   lid to Pause: the three lid-key rows read "The lid pauses" and do not change.

**Photos, books and comics**

44. With a song playing, open a photo, zoom, start a slideshow, step by hand, close. The slideshow went on after
    the step; the song played on, and went on to its next song by itself. Previous on the first photo does nothing.
45. With a video playing, open a photo and close it. The sound never stopped; the picture is back, further on.
46. With a song playing, open a TXT, add a bookmark, add it again ("There's a bookmark here already"), use Find,
    switch to Book mode, close. The song played on. Open the TXT again: it is at the place it was left, and the
    bookmark is listed.
47. Set a TXT's Encoding by hand, open another TXT: the choice holds. Restart the app: it is Auto again.
48. With a video playing, open a PDF. The page shows and the video is heard. Open Now playing: the video shows.
    Back: the PDF page again.
49. With a video playing, open a CBZ. A sheet asks Stay / Stop video & open comic, Stay focused. Stay: the video
    plays on. Again, with Stop: the comic opens, and Home's card reads Stopped for Manga with the place.
50. With the Manga reader turned off, open a CBZ from Files: "Comics need the Manga reader…". A PDF opens.
51. A new PDF opens as a single page; a new comic opens as a strip.
52. **Catalog downloads.** Add a catalog with a bare host name: Test says "It works · N books". Download a book,
    and try a second meanwhile: "One at a time…". Leave the page: the download finishes, "Saved to Books", it is
    on the Shelf, and Read opens it. Cancel another half-way: nothing is left on the card. A song played through
    all of it.
53. Pull the headphones out while a song plays: it pauses. Plug them in: it stays paused.

**The Manga reader** (when it is built)

54. Play an album, read a chapter from the Manga folder in each layout and reading mode. The song plays on; Quick
    settings pauses and skips it from the reading page.
55. Play a video and open Manga. The row says "Stops the video"; it asks, Stay focused. With Stop: Manga opens and
    Continue reads Stopped for Manga.
56. Mark previous as read on chapter 5: chapters 1 to 4 are ticked in one step, and the cover's unread count
    follows. Resume names the next unread chapter.
57. Queue five chapters from a source, turn Wi-Fi off mid-way, then on. The failed one reads "Failed: no
    connection"; the Download sheet opens on Retry failed, and the retry goes on from the page it stopped on. Read
    a downloaded chapter with Wi-Fi off: it opens at once, and its online twin shows the same place and mark.
58. Pause a chapter, then choose All unread: it stays paused and the note says so. Choose it by This chapter: it
    resumes.
59. In History's More choose Clear today: today's rows go at once, with "Cleared today".
60. With the engine running, play a video from Files. The video plays; the engine has stopped.
