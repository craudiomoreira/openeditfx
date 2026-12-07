# OpenEdit FX — User Guide

**Version 1.0 · free and open source (MIT)**

Auto Edit, multicam sync, silence removal, cuts, animated captions, titles, sound effects, presets and mixing — inside Adobe Premiere Pro.

Premiere Pro 2022 or newer · Windows and macOS · Português, English, Español

> **In one sentence:** open the panel, import the SRT from Premiere's transcript, choose the caption template and click **Run Auto Edit**. Every tool also works on its own tab.

## Contents

0. Installation
1. Getting to know the panel
2. Auto Edit
3. Auto Edit — step settings
4. Sync cameras and audio
5. Remove silences
6. Cuts (Auto Cut)
7. Sound FX — library and auto SFX
8. Transcript
9. Captions — 4 steps
10. Captions — style, placement and Re-transcribe
11. Animated titles
12. Audio — Auto Ducking and Normalize
13. Presets and transitions
14. Text animation
15. Motion Presets
16. Settings
17. Undo, safety and FAQ
18. Glossary
19. Tips: After Effects templates, name and title, credits

---

## 0. Installation

OpenEdit FX has **no serial, no trial period and no activation**. Everything is unlocked.

1. Close Premiere Pro.
2. Double-click **`INSTALAR - Windows.bat`** (Windows) or **`INSTALAR - macOS.command`** (macOS — first time: right-click › Open).
3. Open Premiere: **Window › Extensions › OpenEdit FX**.

The installer waits for Premiere to close, copies the plugin to your user folder and enables unsigned extensions. If anything goes wrong, open **COMO INSTALAR.html** (English tab) › Troubleshooting.

To remove: **`DESINSTALAR - Windows.bat`** or **`DESINSTALAR - macOS.command`**.

---

## 1. Getting to know the panel

| Part | What it does |
|---|---|
| Header | Name and version, tool search (type “whoosh”, “caption”, “zoom”…), PT / EN / ES language button, link to the project page and Settings (gear). |
| Tabs | All, Favorites, Auto Edit, Silences, Retakes, Cuts, B-roll, Sound FX, Captions, Transcript, Audio, Sync, Motion Presets, Text animation, Presets and transitions, Settings. Hover to see the name. |
| Footer | Shortcuts to Transcribe, Import SRT and Captions; on the right, the active sequence (resolution, fps, duration) and the tracks the plugin will use. |
| Undo bar | Appears at the top of each area after an action, with the time and an Undo button. Keeps the last 5 actions per area. |
| ? icon | Next to each option: explains what it does. |

![Home: each card is a tool. The ★ adds it to Favorites. Tabs on top; the footer shows the open sequence.](img/en/01-inicio.png)

**All and Favorites.** The All tab shows each tool on a card with a one-line description. The ★ star sends a tool to Favorites.

**Language, theme and size.** Switch between Portuguese, English and Spanish with the header button. Settings offers Dark, Graphite and Light themes. The layout adapts to the panel width.

---

## 2. Auto Edit

Does the whole edit at once: syncs, cuts, captions, adds titles and zoom, and mixes the audio. You choose the steps.

![Auto Edit: turn each step on or off and run everything at once.](img/en/06-auto-edit.png)

1. **Build the sequence** with the video and voice (plus extra cameras, recorder and music if you have them).
2. **Import the SRT** from Premiere's transcript (see Transcript) — needed for filler words, captions and titles.
3. **Turn on the steps** you want; steps with settings open a box below.
4. **Choose the caption template** in *3. Style* (same as the Captions tab) and the text language.
5. **Click Run Auto Edit** and confirm. The progress timeline shows each step; a summary appears at the end.

| Step | What it does |
|---|---|
| 1. Sync cameras and audio | Runs first, as a separate phase — same as the Sync tab. |
| 2. Remove silences | Removes long pauses on every unlocked track, keeping everything in sync. |
| 3. Cut filler words | “uh”, “um”, “like”, “you know” and repeated words (“I I”). Done in the same cut as silences. |
| 4. Cut retakes | When the speaker restarts a sentence, only the last take stays. Only exact, near-identical repeats are cut; review the rest in the Retakes tab. |
| 5. Detect cuts | Splits clips at speech pauses. |
| 6. Automatic multicam cut | Switches camera according to who is speaking (off by default). |
| 7. Auto Zoom | Zooms on some takes: fast, medium or smooth. |
| 8. Create captions | MOGRT captions with the Captions tab template and style. |
| 9. Animated titles | High-impact phrases in UPPERCASE with the title template. |
| 10. Auto Ducking | Lowers the music under speech. |
| 11. Normalize audio | Keeps speech at a constant level (off by default). |

> **Tip:** before touching the timeline the plugin asks for confirmation and copies the sequence to the **OpenEdit FX Backups** bin. Undo reverts everything at once. If a finishing step fails (e.g. no caption template) it turns red and Auto Edit continues; the summary lists the warnings.

---

## 3. Auto Edit — step settings

### Filler words

The transcript finds the word and the audio finds where it starts and ends: the cut goes pause to pause. Only words with a clear pause on both sides are removed.

| Option | What it does |
|---|---|
| Words and phrases | List per language. Click a word to toggle it, × to remove, + field to add, ↺ to reset. |
| Hesitations | ah, eh, hum, hmm, mm, uh… |
| Repeated words | “I I”, “the the” — the first one goes. |

### Automatic multicam cut

Needs the cameras synced, one per video track, and one microphone per person on its own audio track. Every 10 ms the plugin measures who is speaking (mic bleed doesn't confuse it).

| Option | What it does |
|---|---|
| Person 1, 2… (up to 4) | Microphone (audio track) and camera (video track) for each person. Pre-filled from the timeline. |
| Wide camera | Wide shot used when two people talk at once. Optional. |
| Cut pace | Calm (min shot 3 s), Normal (2 s) or Fast (1.2 s). Short replies (“yes”, “uh-huh”) don't switch camera. |
| Vary with wide camera | On long talks, shows the wide shot for a few seconds in the middle. |

The cut lands 0.2 s before the person starts speaking and silence holds the shot. Off-air shots are **disabled**, never deleted.

### Auto Zoom

| Option | What it does |
|---|---|
| Speed | Fast (~0.2 s punch), Medium (~0.7 s ramp) or Smooth (slow push over the whole take). |
| Amount | Few, Medium or Many. Never on two takes in a row; alternates in and out. |
| Formats | Scale is relative to the clip: works in horizontal, vertical, 1:1 and 4K. Already animated clips are left alone. |

---

## 4. Sync cameras and audio

Aligns several cameras and external audio (recorder, lav, phone) by waveform, with sub-millisecond accuracy.

1. **Put everything on the timeline**, ideally one camera per track.
2. **Click Analyze** (or turn on *Use selected clips only*).
3. **Check the list** — each source shows its offset and confidence (high, medium, low). The reference is the longest external audio; click another source's circle to change it.
4. **Click Sync** — clips are moved (video to the exact frame, external audio to the sample) without touching the reference.

| Option | What it does |
|---|---|
| Use selected clips only | Syncs only what is selected. |
| Disable camera audio | When there is external audio, mutes the camera sound. |

**How it works:** the plugin compares the sound attacks of each source, finds the delay by cross-correlation (seconds or minutes apart) and fine-tunes on the waveform at 8 spots. A source with no sound in common with the reference is chained through another synced source.

**For multicam editing afterwards:** select the synced clips › Clip › Nest › right-click the nested sequence › Multi-Camera › Enable. Or let Auto Edit's automatic multicam cut do the switching.

> **Note:** a camera that is on the timeline as video only needs ffmpeg so the plugin can read the file's audio.

---

## 5. Remove silences

1. **Choose the range** (whole sequence or between In and Out) and the analyzed track.
2. **Click Analyze** — the waveform shows silences in red. Changing settings recalculates instantly.
3. **Click Remove** and confirm.

![Remove silences: pick the voice track, analyze and review before applying.](img/en/08-silencios.png)

| Option | What it does |
|---|---|
| Analyzed track | Automatic (voice) picks the speech track. With background music, analyze only the voice track. |
| Don't cut the music | The music track stays whole. Locked tracks are preserved too. |
| Auto backup | Duplicates the sequence before any change. |
| Sensitivity | 1 to 10. Higher finds softer pauses. |
| Minimum silence | Shorter pauses are kept. |
| Volume threshold | Automatic (between noise and speech) or manual in dB. |
| Safety margins | Milliseconds kept before and after speech. Raise it if words get clipped. |

**How it works:** video, voice, titles and SFX move together — the plugin razors the edges, deletes the silent pieces and pulls each clip left by the sum of the previous gaps.

### Retakes (the speaker stumbled and repeated the sentence)

When people record themselves talking they often stumble, stop and start the sentence again. Each attempt is a **take**. This tool finds those repeats and keeps **only the last take**.

![Retakes: the list shows what is cut (struck through) and what stays, with the time of each passage.](img/en/11-tomadas.png)

**Example.** “Today I’ll show you how… uh… Today I’ll show you how to edit faster.” The plugin cuts “Today I’ll show you how… uh…” and keeps “Today I’ll show you how to edit faster.” Several attempts in a row also work: all but the last are cut.

**Before you start:** import the transcript SRT (section 8).

1. Open the **Retakes** tab (two arrows in a circle) or search “retake”.
2. Pick the **Strictness**: **Strict** (near-identical only), **Normal** (recommended) or **Loose** (finds attempts with more different words; review carefully).
3. Click **Find retakes**.
4. **Review the list**: **Cut** (struck through), **Keep**, time and seconds removed. **Exact time** (green) means the cut is on a transcript block start; **Approximate time** (yellow) means the word time is estimated, so those come **unchecked**.
5. Click **▶** to move the playhead to 1 s before the passage and press **space** in Premiere to listen.
6. Uncheck what you don’t want and click **Cut N checked**. All tracks stay in sync and the transcript is adjusted.

> **Style, not a mistake?** Intentionally similar sentences (“I think this is good. I think that is bad.”) are not cut: a repeat only counts when the first attempt appears almost whole, in order, at the start of the second.

> **In Auto Edit:** turn on **Cut retakes**. Only exact, near-identical repeats are cut there. **Mistake?** Use the panel’s Undo or Ctrl+Z.

---

## 6. Cuts (Auto Cut)

Finds natural cut points and splits the clips without deleting anything.

1. **Choose where to cut** — Speech pauses, End of each sentence (SRT) or Scene change (video).
2. **Adjust precision** and click Analyze cuts.
3. **Untick** the cuts you don't want and click Apply.

| Option | What it does |
|---|---|
| Sensitivity | Higher finds softer pauses. |
| Scene threshold | Lower detects smaller image changes (scene mode). |
| Minimum pause | Only cuts on longer pauses. |
| Minimum clip | Never creates shorter clips. |
| Margins | The cut stays inside the pause, respecting these margins. |

> **Note:** Scene change needs ffmpeg. End of sentence uses the imported SRT.

### B-roll from folder (automatic cutaways)

**B-roll** is the cutaway footage shown over the speaker to illustrate what is being said. Example: the speaker says “we went to the beach” and a beach clip appears for 3 seconds. Paid tools do this with online stock libraries. OpenEdit FX uses **your own folders** of videos and photos, with no internet and no subscription.

![B-roll from folder: your folder and the options.](img/en/12-broll.png)

**How the clip is chosen.** The plugin reads the **file names** and **folder names**. When a spoken word appears in a name, that file goes in at that moment.

| The speaker says | File in the folder | Goes in? |
|---|---|---|
| “we went to the **beach**” | beach-sunset.mp4 | Yes |
| “the **beaches** up north” | beach-sunset.mp4 | Yes (plurals don’t matter) |
| “back at the **office**” | office computer.mov | Yes |
| “the **travel** was great” | Travel/airplane-takeoff.mp4 | Yes (folder names count) |
| “the **car** broke down” | (no file with “car”) | No: nothing goes there |

> **Naming tip:** use words that describe the shot, separated by hyphens, spaces or underscores: “dog-running-park.mp4”, “coffee cup table.jpg”. Words like “4K”, “HD”, “final” and numbers are ignored.

**Before you start:** import the transcript SRT (section 8).

1. Open the **B-roll** tab (picture icon) or search “b-roll”.
2. Under **B-roll folders**, click **Add folder** and pick the folder (an external drive works) with your videos and photos. Subfolders are read too. The number of videos and images found is shown below. After adding new files, click **Rescan**.
3. Set the **Options**: **Length of each B-roll** (default 3 s), **Minimum gap between B-rolls** (default 8 s, so the speaker is not covered all the time), **Maximum B-rolls**, **Mute B-roll audio** (on: only the voice is heard) and **Fill the frame** (on: the clip is scaled to cover the frame, no black bars).
4. Click **Find B-roll spots**.
5. **Review the list**: thumbnail, timeline time, the matched word (highlighted in the sentence) and the chosen file. Hover a video thumbnail to play it.

![The list: time, matched word, sentence and the clip that goes in.](img/en/13-broll-lista.png)

6. When several files match a word, a drop-down lets you **change the clip**. Click **▶** to move the playhead there.
7. Uncheck what you don’t want and click **Insert N B-rolls**.

**On the timeline.** Each clip goes on a **free video track above the main video** (V2, V3…) at the word’s time. The plugin picks a track whose audio track with the same number is also free, so it **never overwrites your music or voice**; if there is none, it adds tracks. Files go to the **OpenEdit FX B-roll** bin. Nothing in your video is cut or deleted.

> **Don’t like it?** Use the panel’s Undo (removes all B-rolls at once) or delete the clip. **No results?** No file name contains a spoken word; rename some files with words from the video’s topic.

---

## 7. Sound FX — library and auto SFX

**Library.** Reads the plugin's pack (`packs/Sound Effects`) and any folders you add. The first time it scans everything in the background; afterwards only new or changed files. Tens of thousands of files work.

| Option | What it does |
|---|---|
| Automatic categories | Whoosh, Hit, Impact, Rise, Transition, Bass drop, Click, Glitch, Pop, Swoosh, UI, Cinematic — from file and folder names. Changeable per sound. |
| ▶ / ★ / + | Play in the panel, favorite, place at the playhead. |
| Add selected | Tick several and they are placed one after another. |
| Clear SFX | Removes only the sounds the plugin placed. |

**Auto SFX**

| Trigger / setting | Sound chosen |
|---|---|
| Cuts and transitions | whoosh/swoosh starting slightly before the cut. |
| Text and title entrances | click/pop — or hit/glitch/whoosh depending on the template name. |
| Strong words in speech | hit/impact on numbers and emphasis words. |
| Minimum spacing / volume | Distance between sounds and level in dB. Files rotate and favorites are preferred. |

Click **Preview** to see the time → sound list, then **Generate SFX**. Sounds go to the **SFX** track (configurable name), created if missing.

---

## 8. Transcript

The plugin uses Premiere's own transcript — free, on your computer, no API key.

![Transcript: the Premiere steps are shown right in the panel. Highlighted words are the “strong” ones used for titles and SFX.](img/en/07-transcricao.png)

1. **Open the Text panel** — Window › Text, Transcript tab.
2. **Click Transcribe sequence** — pick the language and the voice track.
3. **Create captions and export the SRT** — Captions tab, ••• menu › Export to SRT file.
4. **Import the SRT here** — Transcript tab or the Import SRT footer button.

| Option | What it does |
|---|---|
| Text language | Portuguese, English or Spanish: defines strong words and the filler-word list. |
| Copy text | Copies the full transcript. |
| Create captions | Jumps to the Captions tab. |

> **Tip:** import the SRT of the original sequence, before removing silences. After the cuts, the plugin remaps the times by itself.

---

## 9. Captions — 4 steps

**1. File** — drag or choose an `.srt`, `.vtt` or `.csv`.

![Captions tab: each step is a section that opens and closes; the summary on the right shows what is set.](img/en/02-legendas-arquivo.png)

**2. Text**

| Option | What it does |
|---|---|
| Keep as is / Rearrange | Uses the file's blocks or re-splits them. |
| Characters per caption | Letters per line (the real template width is also respected). |
| Lines per caption | 1 to 6, each in a template text field. |
| Max duration / Split pause | Breaks long blocks and splits at pauses. |
| Word by word | One word per caption, at speech rhythm (TikTok/Reels style). |
| Remove punctuation / breaks, UPPERCASE | Text adjustments. |

Click a line's text to fix it; use “ / ” to break the line. Click the time to jump there.

**How it works:** no line overflows the screen — the limit comes from the MOGRT composition width, font size and real glyph widths. If a line is still too wide, only that clip is scaled down.

---

## 10. Captions — style, placement and Re-transcribe

**3. Style**

![Step 3. Style: the template library. The AE tag marks templates made in After Effects; the filters above separate the ones that work without it.](img/en/03-legendas-estilo.png)

| Option | What it does |
|---|---|
| Library | Choose the MOGRT (folder and 16:9 / 9:16 / 1:1 filters, search, − / + preview size). The panel shows the template's own controls. |
| Line 1, 2… | Links each caption line to a template text field. |
| Font | Lists installed fonts. Changes only the font. Warns when the template font is missing. |
| From timeline | Style a MOGRT in Essential Graphics, select it and click Grab style. |
| Native captions | Creates a Premiere caption track. |

**4. Placement**

| Option | What it does |
|---|---|
| Video track | New or existing track. |
| Ask before overwriting | Warns if the track already has clips. |
| Fit to frame | Fit, fill width or original size — adapts 4K, vertical or square templates. |

Click **Add N captions**. Then *Update style on track* re-applies the style keeping the text; *Copy / Paste style* passes a MOGRT's look to the selected ones.

**Re-transcribe captions** replaces the captions on the timeline with the template chosen now — same times, same track. Choose the new template, choose the text source (current captions or transcript) and click Re-transcribe.

### Full example: your first captions

An end-to-end test with **a single template**, to learn the path. You need two things: the **text** (an SRT file, made by Premiere) and the **look** (a MOGRT file, the animation template).

**Setup (once).** Create a folder, e.g. `D:\Captions test`, and put **one** `.mogrt` file in it. Vertical (phone) video: use a **9x16** template; horizontal: **16x9**.

**Part 1 — make the text in Premiere**

1. Open the video's sequence.
2. **Window › Text**, **Transcript** tab › **Transcribe sequence** › pick the language › OK.
3. Click **Create captions** › OK.
4. In the **Captions** tab of the Text panel, click **•••** › **Export to SRT file** and save it, e.g. `my-video.srt`.

**Part 2 — apply the look in OpenEdit FX (Captions tab)**

1. **1. Captions file:** drop `my-video.srt`. The list of lines appears.
2. **3. Style:** click the **+** button (Add folder), next to the search box, and pick `D:\Captions test`. Only your template shows up: click it.
3. **4. Placement:** leave **New track**.
4. Click **Add N captions**. The captions land on the timeline, already animated.

> **Don't like it?** Use the panel's Undo. To try another look, put another `.mogrt` in the folder, pick it in step 3 and click **Re-transcribe**: text and timing stay, only the look changes.

> **"This SRT file is empty or malformed"?** You dropped a `.mogrt` (the look) into field 1. Field 1 only takes text: `.srt`, `.vtt` or `.csv`.

### Which template works? (AE tag)

Some `.mogrt` templates are made in **Premiere**, others in **After Effects**. The plugin detects it and shows it in the library:

| What you see | Meaning |
|---|---|
| **No tag** | Made in Premiere. Always works. |
| Purple **AE** tag | Made in After Effects, and After Effects is installed: works. |
| Red **AE** tag | Made in After Effects, but it is **not** installed: Premiere will show an error. Pick another or install After Effects. |
| **All / Works without After Effects / Needs After Effects** filters | Shown above the search when there are After Effects templates. |

> **Safety:** with a red-tagged template the plugin won't start; it warns you first instead of letting Premiere open one error per caption.

### Missing font: install with one click

Each template uses one or more **fonts**. If a font isn't installed, Premiere replaces it and the look changes. OpenEdit FX warns you and fixes it:

![Missing fonts note in the library, with the Install button.](img/en/10-fontes.png)

- **In the library:** a yellow note shows how many fonts are missing, with **Install the N missing fonts**.
- **On the chosen template:** the “Template font not installed” warning has an **Install fonts** button.
- **On cards:** the yellow **(i)** icon marks templates with missing fonts.

**What happens when you click:**

1. The plugin lists the fonts it will look for and asks you to confirm.
2. It looks **inside the pack** first (many packs ship `.ttf`/`.otf` files in a “Fonts” folder).
3. Then it searches **your font folders** (see below), if you saved any.
4. Anything still missing is looked up on **Google Fonts**, Google’s free font library (needs internet).
5. Installs **for your user only**, no admin password.
6. Shows the result: installed fonts, the ones not found (with a web search link) and the font links that came with the pack.

> **Important:** after installing, **close and reopen Premiere**. It only sees new fonts after restarting.

> **Have a drive full of fonts?** In the result window, click **Search a folder on this PC…** and choose the folder (e.g. the external drive). The plugin searches all subfolders and installs what it finds. The first search reads every file and may take a few minutes on a large drive; then the index is saved and later searches are fast. The folder is saved and used automatically next time (with the drive connected). Click **×** to remove a folder. Fonts inside `.zip` files are not read: unzip them first.

> **Font not found?** Many template fonts are paid or personal use only. Download from the font’s site, double-click the `.ttf` or `.otf` file and click **Install**, or pick another font in the template’s **Font** field.

---

## 11. Animated titles

Finds the most impactful phrases and creates UPPERCASE titles with the chosen template (end of the Captions tab; Auto Edit step 8).

![Animated titles is at the end of the Captions tab.](img/en/05-titulos-animados.png)

| Option | What it does |
|---|---|
| Title template | The MOGRT used for titles. |
| Number of titles | Few (≈ 1 every 30 s), Medium (15 s) or Many (8 s). |
| Preview | Lists titles with times before creating. |
| Create titles | Places titles on a free track. |

---

## 12. Audio — Auto Ducking and Normalize

Keyframes and clip gain only. Your audio files are never changed.

| Auto Ducking option | What it does |
|---|---|
| Voice / music track | Detected automatically or chosen by hand. |
| Reduction | -6 to -18 dB. -12 dB works for most speech with music. |
| Attack / Release | Time for the music to dip and return (ms). |

| Normalize option | What it does |
|---|---|
| Track | The speech track. |
| Target speech level | -18 dB is a good default for YouTube and social. Peaks stay below -1 dB. |

---

## 13. Presets and transitions

Library of effect packs with video + sound previews. Drop a whole pack into `packs/Presets/` and it shows up.

| Option | What it does |
|---|---|
| Double-click | Applies at the playhead on free tracks, without covering your footage, scaled to the sequence. |
| Right-click | Apply (copy/paste), apply as adjustment layer, import only, favorite, show in folder. |
| Fit to frame / Sound | Toggles auto-fit and effect sound. |

> **Note:** applying uses Premiere copy/paste (the only way to keep adjustment layers, effects and keyframes intact). Don't touch keyboard or mouse for ~2 s. On macOS, allow Premiere in System Settings › Privacy & Security › Accessibility.

**Quick moves:** smooth zoom, punch in/out, camera shake, pan, rotation, speed ramp, motion blur, scale, center and reset, intensity 1 to 10.

**Clone style:** copy Motion, Opacity, Lumetri, Transform and other effects (values and keyframes) from clip A to the selected clips.

---

## 14. Text animation

Replaces titles and texts on the timeline with animated versions (Decode, Fade, Position, Scale, Skew, Tracking…). Select the texts, hover the cards to preview, then double-click or *Apply to selected text*.

| Option | What it does |
|---|---|
| Keep text style | Keeps font, size, color and position. |
| Replace original | Off: the animation goes on a track above and the original is disabled. |
| At playhead | Inserts the animation on a new track with no text selected. |

Templates come from `packs/Text Animation/`.

---

## 15. Motion Presets

In/out animations for selected clips: 2D/3D Rotation, Blur, Flicker, Glitch, Position, Scale, Shake… Select clips, choose In, Out or In + Out, and double-click a preset. The animated adjustment layer is pasted above each clip and trimmed to its end. Presets are read from `packs/Motion Presets/` (`_IN` / `_OUT` suffixes).

---

## 16. Settings

| Setting | What it does |
|---|---|
| Language / Theme | Português, English, Español; Dark, Graphite or Light. |
| Auto backup | Duplicates the sequence before any change. |
| Preview before applying | Shows the SFX list before placing. |
| Confirm changes | Asks before modifying the timeline. |
| Use the plugin packs folder | Toggles the bundled content. |
| Extra SFX / MOGRT folders | Your folders, on any drive. |
| SFX track name | Created at the end if missing. |
| ffmpeg path | Auto-detected; only needed for scene change and video-only camera audio. |
| Open-source project | *Project page* and *Report a bug* open the repository. |
| Support | Creates an error report (.txt) to attach to bug reports. |
| Reset settings | Back to defaults (library and favorites stay). |

![Settings: language, theme, template and sound folders, project links.](img/en/09-configuracoes.png)

Plugin data lives in `%APPDATA%\OpenEditFX` (Windows) or `~/Library/Application Support/OpenEditFX` (macOS).

---

## 17. Undo, safety and FAQ

Nothing the plugin does is permanent, and no original media is changed. Every timeline action shows an Undo bar (last 5 per area). Additive actions undo by removing only the added clips; cutting actions restore the copy made before, and the edited version stays in the **OpenEdit FX Backups** bin. Everything is also in Premiere's history (Ctrl+Z / Cmd+Z).

| Situation | What to do |
|---|---|
| Captions not created in Auto Edit | Choose a template in Captions › 3. Style. |
| 9:16 template in a 16:9 sequence | Choose a template with the sequence's aspect ratio. |
| Template font not installed | Click **Install fonts** in the warning (step 3) and restart Premiere. If not found, install it manually or pick another font. |
| Preset landed in the wrong place | The plugin undoes and retries. If interrupted, use Unlock tracks. |
| Scene change doesn't work | Install ffmpeg or set its path in Settings. |
| Low sync confidence | Check that sources recorded the same sound; pick the cleanest as reference. |
| Panel doesn't appear / is blank | See **COMO INSTALAR.html** › Troubleshooting. |

## 18. Glossary

| In the panel | Meaning |
|---|---|
| MOGRT (.mogrt) | Ready-made animation template (Motion Graphics Template): color, font and how text animates in and out. |
| SRT (.srt) | Text file with what was said and when. It is the caption **content**; the MOGRT is the **look**. |
| Captions | The full speech as text, start to finish. |
| Animated titles | Big ALL-CAPS **highlight** phrases. The plugin picks only the strongest lines (numbers, words like “never”, “free”) and shows a few of them. Not the full captions. |
| Word highlight | Colors the important words inside a caption. |
| Re-transcribe | Swap the look of captions already on the timeline, keeping text and timing. |
| Track (V1, A1…) | A timeline row. V = video, A = audio. |
| Bin | A folder inside the Premiere project. |
| SFX | Sound effects (whoosh, hit, glitch…). |
| Ducking | Lowering the music automatically when someone speaks. |
| Normalize | Bringing all clips to the same loudness. |
| Preset | A ready effect applied in one click. |
| Pack | A bundle of content (templates, sounds or presets) you add to the plugin. |
| Lower third | A bar at the bottom of the screen with the speaker’s name and title. |
| Credits | End-of-video text listing who took part; usually rolls up the screen. |
| 9x16 / 16x9 / 1x1 | Vertical (phone), horizontal (TV/YouTube) and square video. |

## 19. Tips: After Effects templates, name and title, credits

### Does OpenEdit FX work in After Effects?

**No.** OpenEdit FX runs only inside **Premiere Pro**. It does use `.mogrt` templates made in After Effects, with one condition:

| Template type | Works in Premiere? |
|---|---|
| Made in **Premiere** | Yes, nothing extra. |
| Made in **After Effects** | Only with **After Effects installed** on the same computer (no need to open it). Premiere uses it behind the scenes to render the animation. |

Without After Effects, Premiere shows **“Error importing the Motion Graphics template… install After Effects”**. This happens with any such template, with or without the plugin. Either install After Effects or use templates made in Premiere (look for **“Premiere Pro”** and **“No plugins required”**).

> **Matching version:** After Effects must be the **same year** as Premiere (Premiere 2026 → After Effects 2026, Premiere 2027 → After Effects 2027).

> **The error won't close?** It is usually many dialogs in a row: Premiere places one caption at a time and each attempt opens it again. Press **Enter** repeatedly. If it never ends, quit Premiere from **Task Manager** (Ctrl+Shift+Esc). Unsaved work is lost, but Premiere keeps copies in the **Adobe Premiere Pro Auto-Save** folder under Documents.

### Speaker name and title (lower third)

The bar with the speaker’s name and title at the bottom of the screen is a **lower third**. OpenEdit FX has a tool for it: **Captions tab › Name and title (lower third)**, at the end of the tab.

![Name and title: template gallery with preview, Import .mogrt button, fields, saved people and position.](img/en/04-nome-e-cargo.png)

**1. Pick (or import) the template**

- The **gallery** shows templates with thumbnails. Click one to choose it; hover to see the animation when the template has a preview video.
- **Look like name bars** shows only templates whose folder or name has “lower”, “third”, “name”… **All** shows the whole library. **Search** filters by name.
- No lower third template? Download a lower thirds pack (`.mogrt` files) and click **Import .mogrt**. The files are copied to the OpenEdit FX templates folder and the first one is selected. The **folder** button adds a whole folder.
- A **preview box** shows the template name, whether it is from Premiere or After Effects, and how many text fields it has.

> **Note:** **caption** templates (e.g. “Subtitle Maker”, field “Paste SRT Here”) are not name bars. They work, but look like captions.

**2. Check the fields**

- **Name field** / **Title field**: the plugin picks the template’s first two fields.
- Template with **a single field**: the title is set to **“In a second clip, below the name”**. The name goes in the template and the title in a **second identical clip right below**, so they are always on separate lines.

**3. Type and position**

1. Type the **Name** and **Title or description**.
2. **Time on screen:** 4 to 6 seconds is typical.
3. **Position:**

| Option | What it does |
|---|---|
| **Automatic** (recommended) | If there are **captions** at that point, the bar **moves up** so it doesn’t cover them. |
| **Template default** | Leaves the position alone. |
| **A bit higher** | Always moves up. |
| **Top of the screen** | Moves the bar to the top. |

4. Move the **playhead** to where the person **starts speaking**.
5. Click **Insert at playhead**. The bar goes on a free video track **above** the video (V2, V3…), never on the captions track.

**Saved people:** **Save person** adds them to the list; one click fills the fields next time. **×** removes them.

> **Mistake?** Use the panel’s Undo or Ctrl+Z. To adjust later, select the clip and use **Essential Graphics** (text) or **Effect Controls › Motion › Position**.

**Without the plugin:** **Window › Essential Graphics**, **Browse** tab, search “lower third”, drag it above the video and type in the **Edit** tab.

### End credits

1. Go to the **end of the timeline**.
2. Use the **Type** tool (**T**), click the screen and type the credits, **one per line**.
3. In **Essential Graphics**, click an empty area of the layer list and check **Roll**.
4. **Stretch the text clip** to make it roll slower.

---

*OpenEdit FX is free software under the MIT license. Contributions, translations and bug reports are welcome.*
