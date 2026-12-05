---
name: omnicommsai-video-content
description: Use when editing or planning video content - a launch video, a long form video edit, short form clips, reels, shorts or TikToks cut from longer footage, turning 16:9 video into 9:16 vertical clips, stacking two clips, a picture-in-picture or FaceTime style face inset, green screen or chroma key edits, logo or watermark placement, burned-in captions, safe zones, hooks and openings, or when asked for a contact sheet or storyboard of frames before a render.
---

# Video Content: Editing Rules And Layouts

## Overview

How a video is cut, opened, framed and checked, whatever tool renders it. Three kinds of piece are covered: the launch video, the long form edit, and short form clips cut from longer footage.

**Core principle: the first second decides whether anyone watches the rest, and the owner decides whether anything ships.** So every piece opens on a person speaking, and nothing is rendered in full until the owner has seen its frames.

For building a video from a website's animations (recording scenes, title cards, music, effects, voice cloning, grading Log footage), use the `omnicommsai-video-presentation` skill. This skill is the editorial layer above it.

## The rules

These are not preferences. Each came from a correction.

### Openings

1. **Never start a video with dead air.** The first frame has picture and the first half second has sound. No black, no logo sting, no silence, no slow fade up.
2. **If there is a person in the video, start with the human face, speaking.** Their first word is on or within a few frames of frame one. Trim the breath, the "so", the look to camera.
3. **The first sentence is the hook.** It states the problem or the claim. Introductions ("Hi, I'm...") come after it or not at all.
4. **Music is under the speaker from the first frame,** low and filtered so the voice is clear, building to the first big moment. A person talking over silence reads as a mistake.

### Before any final render

5. **Give the owner a contact sheet of frames before any final render.** One still from every shot, in order, numbered, with the on-screen words legible. They mark changes on it. Only after they approve it is the full piece rendered.
6. **Let them hear before you build.** Music as short samples in a few styles, a voice as one test line, an effect as a short excerpt. Each full generation costs money.
7. **Render the smallest thing that answers the question:** a still for framing, a ten second excerpt for a sound or a transition. The whole piece only when asked.
8. **Say what you could not check.** You can read stills and measure loudness. You cannot watch motion or hear a mix. Report "I checked stills; I have not watched it through."

### Pictures and words

9. **Real things only.** Real footage, real product screens, the real logo. No stand-in or placeholder media in anything that can reach the public, and no fallback that points at someone else's content. Check whose a video or image is before using it.
10. **Five words at most on a title card.** A longer line is a run of short cards.
11. **Action first, then the words,** for a hero moment.
12. **Never resize or move an approved shot to fit something new.** Ask where the new thing goes.
13. **Check any accent color against what is behind it.**

### Sound

14. **Motion without sound reads as unfinished.** A hit has an impact; a fall has wind before it; a card arriving has a breath of air.
15. **Effects have room in them:** an echo, a tail. Dry thumps get rejected.
16. **Measure where things happen in a track** and align by arithmetic. Do not place a beat drop by eye.

### People

17. **Ask before uploading anyone's voice or face to an outside service.**
18. **Crop to the person the owner means.** In a picture of two people, the other one is fully out of frame, not half in.
19. **Say when footage is soft, noisy or flat.** A grade improves it; it does not fix it.

## The contact sheet

What it is: one image holding a still from every shot, in order.

```
┌──────┬──────┬──────┬──────┬──────┬──────┐
│  01  │  02  │  03  │  04  │  05  │  06  │
│ 0:00 │ 0:23 │ 0:24 │ 0:25 │ 0:27 │ 0:31 │
│ face │ card │ card │ card │ slam │ card │
├──────┼──────┼──────┼──────┼──────┼──────┤
│  07  │  08  │  09  │  10  │  11  │  12  │
└──────┴──────┴──────┴──────┴──────┴──────┘
```

- **Pick the frame that shows the shot**, not its first frame: a title card when all its words are up, a scene at its fullest, a face mid-sentence with eyes open.
- **Label each** with its number, its time, and what it is.
- **Make it large enough to read the on-screen words.** If a card's text cannot be read on the sheet, the sheet is too small.
- **For a vertical clip,** one sheet per layout change, showing the safe zones.
- The owner replies by number: "04 too long, swap 07 and 08, 11 needs a heading."

A quick sheet from a rendered file: `ffmpeg -i in.mp4 -vf "fps=1/2,scale=320:-2,tile=6x3" -frames:v 1 sheet.png`. A proper one takes a named frame from each shot.

## The three kinds of piece

### Launch video (60 to 120 seconds, 16:9)

| Beat | What it is | Length |
|---|---|---|
| Hook | The founder's face, speaking the problem | up to 20 s |
| Turn | Two or three short cards: the problem, then the turn toward the answer | 3 to 5 s |
| Hero | The one big visual moment, with its impact on the music's drop | 3 to 6 s |
| Proof | Feature after feature: a short card, then the thing itself, fast | most of the video |
| Close | The logo and one line saying where to go | 4 to 5 s |

Pace: fast enough that the owner says "almost right" and not "too slow". Expect to double the speed more than once. Scenes may go by quicker than they can be read; cards may not.

### Long form (5 to 60 minutes, 16:9)

- **Open cold** on the strongest fifteen seconds of the whole recording, then the title, then the start.
- **Cut every pause** longer than about half a second, every restart, every "um" that breaks a sentence. Keep the ones that are thinking.
- **Change the picture at least every 20 to 30 seconds:** a punch-in of 110 to 120% on the same shot, a cut to the screen, a graphic, b-roll.
- **Chapters:** a card of five words or fewer at each topic change, and the time of each for the description.
- **Lower third** with the speaker's name and role the first time they appear, for four to five seconds.
- **Mark the clips while cutting:** note the start and end of every passage that stands alone as a short. Do not wait for a second pass.

### Short form (15 to 60 seconds, 9:16)

- **One idea per clip.** If it needs a setup from earlier in the recording, it is not a clip.
- **Starts on the face, mid-thought,** with the hook in the first two seconds.
- **Burned-in captions,** one or two short lines at a time, the current word highlighted, placed where that layout puts them (see "Captions, the logo and the handle").
- **A layout from `presets.md`,** and a change of layout or a punch-in every two to three seconds.
- **Ends on the point,** not on a sign-off. A cut that loops back to the first frame is better than a fade.
- **No logo sting at either end.** The logo is a small mark held in a corner (see below).

## Shooting: always wide, subject in the middle column

**Always shoot 16:9, and keep the main subject inside the center column of the camera's grid** (the two-lines-by-two-lines grid shaped like a # sign). A 9:16 clip cut from a wide frame is 608 px of its 1920, and the grid's center column is 640. So whatever stays in that column is in the vertical clip, and one recording serves both shapes. The spare picture either side is what a tracking move and a punch-in are cut from. Shoot 4K when vertical clips are planned. Footage shot tall can only be made wide with blur. `presets.md` has the drawings.

Teach this to anyone who will be filming: it is the single habit that decides whether a recording can become clips.

## Turning 16:9 into 9:16

Read `presets.md`. It has the safe zones, the layouts with drawings, measurements and the reason for each placement, the shooting grid, the moving window (tracking and punch-ins along easing curves), a table for choosing, and a tested command for each. The four used most are 2, 3, 4 and 9.

Three scripts do the moving window from the command line:

| Script | What it does |
|---|---|
| `node scripts/track.mjs in.mp4 keyframes.json` | Finds the face on small frames, smooths the path, writes keyframes |
| `node scripts/reframe.mjs in.mp4 out.mp4 keyframes.json` | Moves a crop window along the keyframes with Bezier easing; ffmpeg renders it |
| `node scripts/detect-faces.mjs in.mp4` | The face detector `track.mjs` calls. Runs on Linux, macOS and Windows, on a processor alone |
| `node scripts/two-up.mjs wide.mp4 out.mp4` | For a wide shot of TWO people: finds both faces and writes a stacked clip, one person in each half (layout 2). Each half follows its own person with the same hold-then-glide camera path as `track.mjs`, and never crosses to the other person's side. The two paths are kept beside the output as keyframe files, so one can be changed and that half rendered again. `--plan` writes the paths and renders nothing |
| `scripts/camera-path.mjs` | Not run by hand: the shared step that turns where a face was seen into a camera path (fill misses, smooth, hold inside a dead zone, glide out). `track.mjs` and `two-up.mjs` both use it, so one person and two are followed the same way |

`reframe.mjs` needs the shared animation library in the sibling folder `omnicommsai-video-motion` (the eases by name, throw, overlap). The two folders must sit side by side.

### The face detector, and keeping what you install

`detect-faces.mjs` has two detectors and picks the best one the machine can run:

| Detector | Needs | How good |
|---|---|---|
| **YuNet** (use this) | The `onnxruntime-node` package, installed once | Finds turned, small and badly lit faces, and marks the eyes. On a to-camera recording it agreed with a reference detector to within 1% of the frame and missed no frames. |
| **pico** (last resort) | Nothing | Only faces turned to the camera. On the same recording it found the face in 16 of 41 frames. It exists so tracking still produces something where nothing can be installed. |

`track.mjs` prints which detector it used and in how many frames it found a face. **Read that line.** If it says `pico`, or warns that few frames were found, do not render from that path without checking it on stills.

**Install the runtime into your own folder on the Shared AI Drive, not onto the machine.** An AI Teammate's cloud computer can be rebuilt or replaced between jobs, and anything installed on its own disk is then gone. Your folder on the Shared AI Drive is still there when the machine comes back. So:

```bash
# Once. Use YOUR OWN folder on the Shared AI Drive (your employee folder).
export OCAI_SKILL_CACHE="<your folder on the Shared AI Drive>/.skill-cache/video"
node scripts/setup-face-runtime.mjs "$OCAI_SKILL_CACHE"

# Every run after that, on this machine or a new one: set the same variable first.
export OCAI_SKILL_CACHE="<your folder on the Shared AI Drive>/.skill-cache/video"
node scripts/track.mjs in.mp4 keyframes.json        # prints "detector: yunet"
```

- **Use the setup script, not `npm install`.** The cloud computer may have no npm: the one this skill was tested on (Ubuntu 24.04, one processor, 4 GB, Node 18, ffmpeg 6.1) had Node and ffmpeg and no npm. The script needs only Node and `tar`. It downloads the pinned version, checks it against the registry's checksum, keeps only this machine's files (48 MB on Linux, not the package's 300 MB), and writes a `README.txt` in the folder saying what it put there. Run again when it is already installed, it does nothing.
- **The same rule covers everything you download or install for this skill:** a package, a model, a font, a tool. Put it under `.skill-cache/` in your own folder, with a line in a `README.txt` there saying what it is and the command that put it there. On a fresh machine, look in that folder before installing anything again.
- **Work files go there too** while a job is in progress (keyframes, contact sheets, renders), in a folder for the job. A machine that is torn down mid-job then loses nothing.
- **Ask before the first install.** Installing is the owner's decision. Say what it is (the runtime for face tracking, about 48 MB) and where it will go.
- **Outside OmniCommsAI** (a laptop, another agent), any folder that persists will do; the scripts also look in the skill's own folder.

### What to expect on a small cloud computer

Measured on that one-processor machine, with an 8 second 720p clip:

| Step | Time |
|---|---|
| Installing the runtime (once) | under a minute |
| `track.mjs` (YuNet, 40 frames looked at) | about 1 second |
| `reframe.mjs` to 1080 x 1920 at 60 frames a second, motion blur on | 70 seconds, about 9 times the clip's length |

- **A render is slow there, so plan it.** A 60 second clip is about nine minutes. Run a long render in the background, write its output to a log, and check on it; do not hold one command open for the whole render, or the command's own time limit ends it. `--blur 1` (no motion blur) and `--fps 30` are each much faster and are fine for a draft.
- **Run ffmpeg with `-nostdin`** in any command you write yourself. With no keyboard attached it can otherwise wait forever for one. The scripts already do.
- **Never change a crop window's SIZE while a video is running** (`crop` w or h through `sendcmd`). That works on ffmpeg 8 and hangs on ffmpeg 6.1, silently, using no processor. To zoom, resize the picture under a window of fixed size, as `reframe.mjs` does.

The layouts:

1. Punch-In
2. Stack A Over B
3. Stack 40 / 60
4. FaceTime Inset
5. Blurred Fill
6. Screen With Face Circle
7. Card On Brand Ground
8. Green Screen Over Content
9. Triple Stack
10. Quote Card
11. Blurred Fill, Wide (the reverse: 9:16 into 16:9)

Before cropping, take a still and find where the subject actually is across the wide frame. People are rarely in the exact middle.

## Captions, the logo and the handle

Captions are not optional on a short clip: most are watched with the sound off. Where they sit matters as much as what they say, and it is different in every layout. `presets.md` ("Captions, the logo and the handle") has the drawing and the numbers for each one.

### Ask first, briefly

Before making any captions, ask these. Keep it to one short message.

1. **Do you have a brand style guide, or a font and colors you already use?** If yes, get it and use it: their font file, their colors, their logo. Their direction wins over everything below.
2. **One line of captions at a time, or two?** Two is the most there will ever be.
3. **Do you want your logo on the clip, and what is your account handle?** The handle is written exactly as they give it.
4. **Which platforms is this clip for?** Instagram, TikTok, both, others. Each app covers a different part of the frame, so the margins come from that platform's profile (`platforms.json`). For a clip going everywhere, use the `everywhere` profile. A boosted post or an ad needs far more room at the bottom: ask if it will be one.

If they have already said how they want it (a font, a weight, a color, a size, a place), do not ask: do what they said.

### Then start with good, and show it

**If the owner has no style of their own, do not ask them to design one. Start with the default theme (Brand Bold) and show it on a still of their own footage.** Most people do not know what they want until they see it. If they want to see something else, show the other themes side by side on the same still and let them pick by name, the way a phone app lets you cycle through caption styles. A theme changes how the words look, never where they sit.

### The rules

- **Never across the middle of a picture.** Captions go low, on the speaker's chest. Words in the middle of a shot cover the thing being shown.
- **The exception is a stacked layout:** where two clips meet, the captions ride the dividing line, even though that line is in the middle of the frame.
- **Beside a face tile, not under or over it:** in the FaceTime layout the captions sit on the opposite side from the tile, level with its top, against the edge.
- **Never over a face.** If a caption would cross a mouth or eyes, move the caption, not the face. Check a still at the tightest moment of any punch-in.
- **One or two lines, never three.** Two to four words a line, the word being said highlighted. A longer sentence is two caption screens.
- **Centered on the safe area** (x = 505 on a 1080 wide frame), not on the frame, and inside the margins of the platform the clip is for. The margins differ a great deal: Instagram covers 193 px at the bottom of an ordinary post, a boosted one 420.
- **The logo is a small icon, top left,** 96 px across, at the place that platform's profile gives: beside the back arrow on Instagram, under the search bar on TikTok. Never on top of an app's control. It is never more than 130 px (12% of the width) unless the owner asks for larger. The owner may override its size and place; say so if their choice puts it under the app's own controls.
- **Show every sample inside the app.** Before sending a still or a contact sheet of a vertical clip, run `scripts/preview-safe-zones.mjs` on it for each platform, so the owner sees the clip under that app's controls with the safe area marked. They should never have to imagine where the buttons fall.
- **Know how much room is left, and say it in percent.** The defaults leave room. When an owner asks for the captions lower or the logo higher, `presets.md` ("How much further things can be pushed") and the preview script both give the limit. Tell them, for example, "the captions can go about 4% lower before they reach your account name," then make the change and show the preview again.
- **The handle is a small pill under the captions,** in a plain face, the same in every theme.
- **One position per series.** The same places on every clip are what make a set of clips look like one brand's.

## Logo placement

| Where | Rule |
|---|---|
| **16:9, during the video** | Top left or top right, inside a 5% margin, no wider than 8% of the frame, at 60 to 80% opacity. Never over a face or over on-screen words. |
| **16:9, at the end** | Centered, large, alone on the brand's ground, with one line under it. This is the only place it is big. |
| **9:16** | An icon, top left: 96 px across (never more than 130 px unless the owner asks), 200 px down and 60 px in. Never bottom right (app buttons) and never in the bottom 420 px (app caption). The account handle is not set beside it: it is a pill under the captions. |
| **On a light background** | The dark version of the logo. On a dark background, the white one. On a photo, whichever reads; add a soft shadow, not a box. |
| **Never** | Stretched, recolored outside the brand's own versions, rotated, or placed as the first thing a viewer sees. |

Use the real logo file. If only a picture of it exists, trace its outline from that picture; do not redraw it by eye.

## Green screen

1. **Shoot it right or the key will not save it:** the green evenly lit and a stop darker than the subject, the subject at least six feet in front of it, no green on their clothes, hair lit from behind.
2. **Key in this order:** remove the green (`chromakey` or `colorkey`), then remove the green tint left on edges and skin (`despill`), then soften the matte's edge by a pixel.
3. **Match the subject to the new background:** same color temperature, same black level, same direction of light. A warm person on a cool background looks pasted.
4. **Ground them:** a soft shadow where they stand, or crop at the waist so there are no feet to float.
5. **Give the background a little blur** if it is meant to be behind them. Everything equally sharp looks flat.
6. **Check the worst frames:** hair, fingers, fast hand movement, glasses. Put those on the contact sheet.

Starting values for a clean, evenly lit green: `chromakey=0x00FF00:0.12:0.06,despill=type=green`. Raise the first number (similarity) if green remains; lower it if the subject starts to vanish.

## Checking your own work

| Before saying it is done | Check |
|---|---|
| The opening | Frame one is a face or picture; sound within half a second |
| Every on-screen word | Spelled right, five words or fewer per card, inside the safe area |
| Vertical clips | Nothing important in the top 220, bottom 420 or right 130 px |
| Logos | The right version for the background, inside the margins |
| Media | Every clip, image and fallback is the owner's own |
| The owner has seen | A contact sheet, and approved it |

## Common mistakes

| Mistake | Instead |
|---|---|
| Opening on a logo, a title or black | Open on the face, speaking |
| Rendering the whole video to show an idea | A contact sheet, then an excerpt |
| Center-cropping a wide shot | Find the subject first |
| A small face tile floating well inside the frame | The FaceTime Inset as measured in `presets.md`: tall, large, near the corner, with the face in its upper two thirds |
| A long title card | A run of short cards |
| Captions across the middle of the picture | Low on the chest; on the dividing line in a stacked layout; opposite the tile in FaceTime |
| Three lines of captions | Two at most; break the sentence into two screens |
| Asking the owner to design a caption style | Start with the default theme and show it on their footage |
| Ignoring a style guide the owner already has | Ask for it first; theirs wins |
| The logo with the handle beside it | Icon top left; handle as a pill under the captions |
| Leaving a placeholder video as a fallback | Only the owner's own media, checked |
| Keying green and stopping | Despill, match, ground, check hair |
