# Vertical Layout Presets: 16:9 Footage Into 9:16 Clips

Ten ways to lay a wide recording into a tall frame, one for the reverse, the shooting rule that makes all of them possible, and how to move the window over time (tracking and punch-ins). Each has a name, a drawing, the measurements, when to use it, and an ffmpeg command that was run on test footage and produced a 1080 x 1920 file.

## The frame and its safe zones

Every preset is built on a 1080 x 1920 canvas. The apps that play vertical video draw their own buttons and captions over it, so three areas are kept clear of anything that matters (faces, words, logos):

```
        1080
┌──────────────────────┐ 0
│▒▒▒▒ TOP: 220 px ▒▒▒▒▒│      account name, tabs, search
├──────────────────────┤ 220
│                    ▒▒│
│                    ▒▒│
│      SAFE AREA     ▒▒│      ▒▒ RIGHT RAIL: 130 px
│    900 x 1280      ▒▒│         like, comment, share
│                    ▒▒│
│                    ▒▒│
├──────────────────────┤ 1500
│▒▒ BOTTOM: 420 px ▒▒▒▒│      caption, sound, progress bar
└──────────────────────┘ 1920
```

- **Top 220 px, bottom 420 px, right 130 px** are covered by the app. Picture may run under them; faces, burned-in captions and logos may not.
- **Burned-in captions** sit with their baseline between 1250 and 1450 px down, never in the bottom 420.
- **Anything "bottom right"** sits above the bottom zone and left of the right rail, or the app's buttons cover it.

In the commands below, `A` is the speaker's footage and `B` is the second source (a screen recording, a second camera, b-roll). Where one recording holds both, crop each from it. `X` in a crop is where the subject is across the wide frame; find it from a still, do not assume the middle.

---

## 1. Punch-In

One source, cropped to a tall window on the subject.

```
┌────────────┐
│            │
│            │
│   ┌────┐   │
│   │face│   │
│   └────┘   │
│  shoulders │
│            │
│  captions  │
│            │
└────────────┘
```

- **Use for:** a single person talking. The default.
- **Measurements:** crop 608 x 1080 from the 1920 x 1080 source, scaled to 1080 x 1920. Eyes on the upper third line, about 640 px down.
- **Watch for:** the crop uses under a third of the source's width, so 1080p footage is enlarged 1.78 times and goes soft. Shoot 4K when vertical clips are planned.

```bash
ffmpeg -i A.mp4 -vf "crop=ih*9/16:ih:X:0,scale=1080:1920" out.mp4
```

## 2. Stack A Over B

Two sources, one above the other, half each.

```
┌────────────┐
│            │
│  CLIP A    │  960 px
│  speaker   │
│            │
├────────────┤
│            │
│  CLIP B    │  960 px
│  screen    │
│            │
└────────────┘
```

- **Use for:** a person explaining something that is on screen; an interview with two cameras; a reaction; and **a conversation filmed as ONE wide shot of two people.** For that last case, `node scripts/two-up.mjs wide.mp4 out.mp4` finds both faces and gives each person a half, so nothing has to be cropped by hand. Each half follows its person as they lean in or sit back (a hold, then a glide, the same camera path `track.mjs` writes). Seat the two people far enough apart that there is clear space between them, or each window shows the other's shoulder.
- **Measurements:** each half 1080 x 960, cropped from its source at 9:8.
- **Watch for:** the lower half loses its bottom 420 px to the app. Put the source that matters less there, or use preset 3.

```bash
ffmpeg -i A.mp4 -i B.mp4 -filter_complex \
 "[0:v]crop=ih*1080/960:ih,scale=1080:960[t];[1:v]crop=ih*1080/960:ih,scale=1080:960[b];[t][b]vstack=inputs=2" out.mp4
```

## 3. Stack 40 / 60

The speaker in a shorter band on top, the content in a taller one below.

```
┌────────────┐
│  CLIP A    │  768 px
│  speaker   │
├────────────┤
│            │
│            │
│  CLIP B    │  1152 px
│  content   │
│            │
│            │
└────────────┘
```

- **Use for:** a product demo or screen recording where the screen is the point and the face is there for trust.
- **Measurements:** top 1080 x 768, bottom 1080 x 1152.

```bash
ffmpeg -i A.mp4 -i B.mp4 -filter_complex \
 "[0:v]crop=ih*1080/768:ih,scale=1080:768[t];[1:v]crop=ih*1080/1152:ih,scale=1080:1152[b];[t][b]vstack=inputs=2" out.mp4
```

## 4. FaceTime Inset

The content fills the whole tall frame. The speaker's face sits in a rounded tile at the lower right, the way a video call shows you to yourself.

```
┌────────────┐
│            │
│            │
│  CLIP B    │
│  full 9:16 │
│  crop of   │
│  the wide  │
│  footage   │
│       ┌──┐ │
│       │  │ │  tile: 37% wide, 32% tall
│       │A │ │
│       └──┘ │
│  captions  │
└────────────┘
```

- **Use for:** a screen recording, b-roll or slides with the presenter kept on screen.
- **Measurements:** tile 404 x 606 px (37% of the width, 32% of the height, 2:3: taller than it is wide, like a phone call's own tile), corners rounded 44 px. Its right edge is 170 px in from the right and its bottom edge 320 px up from the bottom. A thin white border and a soft shadow lift it off the background.

**Why the tile is this size, and why it is not hard against the edge.** The idea is "a face tile at the lower right", the way a video call shows you to yourself. It only reads as that when the tile is tall and large. But the app's own buttons run down that same edge, and the preview under the apps' controls showed the tile pushed right to the edge sitting underneath them, with a heart beside the speaker's face.

```
     hard against the edge             nudged in: the placement used
┌────────────────────┐          ┌────────────────────┐
│                    │          │                    │
│                    │          │                    │
│             ┌────┐♥│          │          ┌────┐  ♥ │
│             │    │✉│          │          │    │  ✉ │
│ ≡≡≡≡≡≡      │ A  │➦│          │ ≡≡≡≡     │ A  │  ➦ │
│ (@name)     └────┘ │          │ (@name)  └────┘    │
│ @name caption      │          │ @name caption      │
└────────────────────┘          └────────────────────┘
 404 x 606, 48 px in:            404 x 606, 170 px in:
 the buttons sit on the          clear of the buttons on
 tile, beside the face           Instagram and TikTok
```

- **Size:** 404 x 606. About 25% larger than the first version (324 px wide), and taller in shape (3:4 to 2:3). A face in a phone call's tile is tall, with the shoulders in it.
- **In 170 px, not 48.** The column of buttons is 153 px wide on Instagram and 126 on TikTok. 170 clears both with a little air. Take the number from the platform's profile: the button column's width plus about 15 px.
- **Up 320 px.** The tile's bottom is at 1600, above where both apps' account name and caption begin (1727 and 1744).
- **Moving the tile in costs the captions room, so the captions get smaller.** They sit in the column to the tile's left. With the tile nudged in, that column is 60 to about 490 across: 430 px, not 540. The caption type comes down from 54 px to about 45 px to keep two short lines inside it. Do both together; a tile moved in with captions left at 54 px runs the words into the tile.
- **Keep lines to two or three words** in this layout. The column is the narrowest of any.
- **For a boosted post or an ad,** where the app needs 420 px at the bottom: use a smaller tile, 324 x 432, 150 px in and 470 px up.
- **If an owner wants the tile closer to the edge anyway,** show them both in the preview under the app's controls and let them choose. On a clip that will not be posted to those apps (a website, a presentation) there are no buttons, and 48 px in is fine.

```bash
ffmpeg -i B.mp4 -i A.mp4 -filter_complex \
 "[0:v]crop=ih*9/16:ih,scale=1080:1920[bg];\
  [1:v]crop=ih*2/3:ih:X:0,scale=404:606,format=yuva420p,\
  geq=lum='p(X,Y)':cb='p(X,Y)':cr='p(X,Y)':a='if(gt(abs(X-W/2),W/2-44)*gt(abs(Y-H/2),H/2-44),if(lte(hypot(abs(X-W/2)-(W/2-44),abs(Y-H/2)-(H/2-44)),44),255,0),255)'[face];\
  [bg][face]overlay=W-w-170:H-h-320" out.mp4
```

## 5. Blurred Fill

The whole wide picture, uncropped, across the middle. Behind it, the same picture enlarged, blurred and darkened to fill the frame.

```
┌────────────┐
│░░░░░░░░░░░░│
│░░ title ░░░│
│░░░░░░░░░░░░│
├────────────┤
│ whole 16:9 │  608 px
│  picture   │
├────────────┤
│░░░░░░░░░░░░│
│░ captions ░│
│░░░░░░░░░░░░│
└────────────┘
```

- **Use for:** footage where nothing can be cropped: a wide slide, a group shot, a chart.
- **Measurements:** foreground 1080 x 608, centered. Background blur about 40 px, darkened 12%. Title in the band above, captions in the band below.
- **Watch for:** the picture is small. This is the fallback, not the first choice.

```bash
ffmpeg -i A.mp4 -filter_complex \
 "[0:v]split[x][y];[x]crop=ih*9/16:ih,scale=1080:1920,boxblur=40:8,eq=brightness=-0.12[bg];[y]scale=1080:-2[fg];[bg][fg]overlay=0:(H-h)/2" out.mp4
```

## 6. Screen With Face Circle

The content as a wide picture in the upper part of a brand-colored frame. The speaker in a circle overlapping its lower left corner.

```
┌────────────┐
│   title    │
├────────────┤
│  CLIP B    │  608 px
│  16:9      │
│ ╭──╮       │
├─│A │───────┤
│ ╰──╯       │
│  captions  │
│            │
│    logo    │
└────────────┘
```

- **Use for:** tutorials, walkthroughs, anything where the whole screen must be readable.
- **Measurements:** content 1080 x 608, top edge 330 px down. Face circle 360 px across, 60 px in from the left, overlapping the content's bottom edge by 120 px, with a 6 px white ring.
- **Ground:** the brand's dark color, not black.

```bash
ffmpeg -f lavfi -i "color=c=0x1b1722:s=1080x1920:r=30" -i B.mp4 -i A.mp4 -filter_complex \
 "[1:v]scale=1080:-2[scr];\
  [2:v]crop=ih:ih:X:0,scale=360:360,format=yuva420p,geq=lum='p(X,Y)':cb='p(X,Y)':cr='p(X,Y)':a='if(lte(hypot(X-W/2,Y-H/2),W/2),255,0)'[face];\
  [0][scr]overlay=0:330[x];[x][face]overlay=60:818" -shortest out.mp4
```

## 7. Card On Brand Ground

The clip as a rounded card floating in the middle of the brand's ground, headline above, logo below. The look of the launch video's scenes.

```
┌────────────┐
│            │
│  HEADLINE  │
│  two lines │
│ ┌────────┐ │
│ │  clip  │ │  1000 x 562, rounded
│ │  16:9  │ │
│ └────────┘ │
│  captions  │
│            │
│    logo    │
└────────────┘
```

- **Use for:** product animations, clips cut from a launch video, anything already designed for a wide frame.
- **Measurements:** card 1000 px wide, corners 34 px, heavy soft shadow. Headline in the band from 260 to 620 px. Logo centered at about 1420 px, never lower.

```bash
ffmpeg -f lavfi -i "color=c=0x1b1722:s=1080x1920:r=30" -i A.mp4 -filter_complex \
 "[1:v]scale=1000:-2[c];[0][c]overlay=(W-w)/2:(H-h)/2" -shortest out.mp4
```

## 8. Green Screen Over Content

The speaker, cut out from a green background, standing in front of the content.

```
┌────────────┐
│            │
│  CLIP B    │
│  content   │
│  full      │
│  frame     │
│   ╭────╮   │
│   │ A  │   │  speaker 55% of the height,
│  ╱│    │╲  │  feet at the bottom edge
│ ╱ │    │ ╲ │
│   captions │
└────────────┘
```

- **Use for:** a presenter in front of a screen recording, a chart, a location.
- **Measurements:** speaker 1056 px tall (55%), centered or a third in from one side, bottom edge on the frame's bottom. Their head stays under 220 px from the top of their own layer and above the caption line.
- **Rules:** see "Green screen" in SKILL.md. The key alone is never the finished job.

```bash
ffmpeg -i B.mp4 -i A_green.mp4 -filter_complex \
 "[0:v]crop=ih*9/16:ih,scale=1080:1920[bg];\
  [1:v]chromakey=0x00FF00:0.12:0.06,despill=type=green,scale=-2:1056[fg];\
  [bg][fg]overlay=(W-w)/2:H-h" out.mp4
```

## 9. Triple Stack

Three clips, one above another, a third each.

```
┌────────────┐
│  CLIP A    │  640 px
├────────────┤
│  CLIP B    │  640 px
├────────────┤
│  CLIP C    │  640 px
└────────────┘
```

- **Use for:** before, during and after; three examples of one thing; three people answering one question.
- **Measurements:** each band 1080 x 640.
- **Watch for:** the third band is mostly under the app's bottom zone. Put the least important one there and keep captions in the middle band.

```bash
ffmpeg -i A.mp4 -i B.mp4 -i C.mp4 -filter_complex \
 "[0:v]crop=ih*1080/640:ih,scale=1080:640[1];[1:v]crop=ih*1080/640:ih,scale=1080:640[2];[2:v]crop=ih*1080/640:ih,scale=1080:640[3];[1][2][3]vstack=inputs=3" out.mp4
```

## 10. Quote Card

The speaker in the upper part. Under them, on the brand's ground, the line they are saying, set large.

```
┌────────────┐
│            │
│  CLIP A    │  864 px (45%)
│  speaker   │
│            │
├────────────┤
│  "         │
│  The line  │
│  they are  │
│  saying,   │
│  large     │
│   — name   │
└────────────┘
```

- **Use for:** one strong sentence from a longer talk; a customer quote; a hook.
- **Measurements:** speaker 1080 x 864. Quote in the band from 920 to 1460 px, 64 to 84 px type, five words or fewer per line, the name under it in small type.
- **Build:** crop and place with ffmpeg as in preset 3; set the type in the video project (the title treatments in the video presentation skill).

```bash
ffmpeg -f lavfi -i "color=c=0x1b1722:s=1080x1920:r=30" -i A.mp4 -filter_complex \
 "[1:v]crop=ih*1080/864:ih:X:0,scale=1080:864[t];[0][t]overlay=0:0" -shortest out.mp4
```

## 11. Blurred Fill, Wide (9:16 into 16:9)

The reverse of preset 5: only vertical footage exists and a wide video is needed. The whole tall picture stands in the middle; behind it, the same picture enlarged, blurred and darkened fills the wide frame.

```
┌──────────────────────────────────────┐
│░░░░░░░░░░░░░┌──────────┐░░░░░░░░░░░░░│
│░░░░░░░░░░░░░│          │░░░░░░░░░░░░░│
│░░ blurred ░░│  whole   │░░ blurred ░░│
│░░  copy   ░░│  9:16    │░░  copy   ░░│
│░░░░░░░░░░░░░│  picture │░░░░░░░░░░░░░│
│░░░░░░░░░░░░░│          │░░░░░░░░░░░░░│
│░░░░░░░░░░░░░└──────────┘░░░░░░░░░░░░░│
└──────────────────────────────────────┘
               608 px of 1920
```

- **Use for:** a phone clip that has to go into a wide edit, a long form video, or a wide player.
- **Measurements:** output 1920 x 1080. Foreground 608 x 1080, centered. Background: the same clip scaled to 1920 wide, cropped to 1080 tall, blurred about 40 px, darkened 12%.
- **Watch for:** two thirds of the frame is blur. It rescues footage; it is not a look to choose. The side panels are also the place for a title, a logo or captions when the clip is the only source.
- **Why this is here:** it is what happens when the shooting rule below is broken. Shot wide, the clip would have worked in both shapes.

```bash
ffmpeg -i tall.mp4 -filter_complex \
 "[0:v]split[x][y];[x]scale=1920:-2,crop=1920:1080,boxblur=40:8,eq=brightness=-0.12[bg];[y]scale=-2:1080[fg];[bg][fg]overlay=(W-w)/2:0" out.mp4
```

---

## Shoot wide, keep the subject in the middle column

**The rule: always shoot 16:9, and keep the main subject inside the center column of the camera's grid.**

Every phone and camera can show a grid of two lines down and two across, the shape of a # sign. It divides the picture into nine boxes:

```
              1920
┌────────────┬────────────┬────────────┐
│            │            │            │
│            │   ╭────╮   │            │
├────────────┼───│face│───┼────────────┤   1080
│            │   ╰────╯   │            │
│            │  shoulders │            │
├────────────┼────────────┼────────────┤
│            │            │            │
│            │            │            │
└────────────┴────────────┴────────────┘
   left 640     CENTER 640    right 640
```

A 9:16 window cut from this picture is 608 px wide. The center column is 640. So anything kept inside the center column is inside the vertical clip:

```
┌────────────┬─┬──────────┬─┬───────────┐
│            │ │          │ │           │
│            │ │  ╭────╮  │ │           │
│   spare    │ │  │face│  │ │   spare   │
│   picture  │ │  ╰────╯  │ │   picture │
│            │ │          │ │           │
│            │ │   9:16   │ │           │
│            │ │  window  │ │           │
└────────────┴─┴──────────┴─┴───────────┘
               └── 608 ───┘
```

What this buys:

- **One recording, both shapes.** The wide video is the whole picture; the vertical clip is the center. Nothing has to be shot twice.
- **Room to move.** The spare picture either side is what lets the window follow a person who leans or walks, and what a punch-in is cut from.
- **Nothing to rescue.** Footage shot tall can only become wide with blur (preset 11).

Shooting notes that follow from it:

- **Eyes on the upper line** of the grid, about a third of the way down. Leave a little air above the head: a punch-in needs it.
- **Hands and props inside the center column too,** if they matter. A gesture in the left third does not exist in the vertical clip.
- **On-screen things the wide shot shows** (a second person, a screen, a product) go in the outer columns, where the wide video sees them and the vertical clip is not hurt by losing them.
- **Shoot 4K when vertical clips are planned.** The 9:16 window of a 1080p frame is 608 x 1080 and is enlarged 1.78 times to fill a phone. From 4K it is 1216 x 2160: sharper than the phone needs, with room to punch in.

---

## The moving window: tracking and punch-ins

The 9:16 window does not have to sit still. It is a camera inside the wide picture: it can follow the subject, and it can get smaller to punch in.

```
 the wide frame, and the window at three moments

┌──────────────────────────────────────────────────┐
│        ┌─────────┐                               │
│        │    1    │─ ─ ─ ─ ─►┌─────────┐          │
│        │  hold   │  glide   │    2    │          │
│        │  on the │          │  follow │          │
│        │ speaker │          │   ┌───┐ │          │
│        │         │          │   │ 3 │ │ punch in │
│        │         │          │   └───┘ │          │
│        └─────────┘          └─────────┘          │
└──────────────────────────────────────────────────┘
  1 full-height window    2 same size, moved    3 smaller window,
    (zoom 1)                                      enlarged to fill (zoom 1.6)
```

**Zoom is the window's size, not a lens.** Zoom 1 is the tallest 9:16 window the source allows. Zoom 1.5 is a window two thirds that size, enlarged to fill the output. That is why 4K sources matter: a punch-in spends pixels.

### Keyframes and easing

A move is described by keyframes: a time, where the window is centered, how far it is zoomed in. Between two keyframes the window does not travel at a steady speed. It follows an **easing curve**: a cubic Bezier that says how much of the move is done at each moment.

```
 done                 done                 done                 done
 1 ┤        ╭──      1 ┤      ╭───      1 ┤   ╭─────       1 ┤     ╭╮──
   │      ╭─╯          │     ╱            │  ╱                │    ╱ ╰
   │    ╭─╯            │   ╭╯             │ │                 │   ╱
   │  ╭─╯              │ ╭─╯              │ │                 │  ╱
 0 ┼──╯               0 ┼─╯               0 ┼─╯                0 ┼─╯
   └────────── time    └────────── time    └────────── time    └────────── time
   ease-in-out          glide               snap                overshoot
   leaves and arrives   a follow: gentle    a punch-in: fast    goes a little past
   gently               both ends, most     off the mark,       and comes back
                        of it early         settles hard
```

| Name | Bezier | Use for |
|---|---|---|
| `linear` | 0, 0, 1, 1 | Almost never: it reads as mechanical. |
| `ease-in-out` | 0.42, 0, 0.58, 1 | A deliberate move from one framing to another. |
| `glide` | 0.45, 0.05, 0.25, 1 | Following a person. About 0.6 s. |
| `snap` | 0.4, 0, 0.2, 1 | A punch-in on a word. 0.5 to 0.7 s. |
| `drift` | 0.3, 0.3, 0.7, 0.7 | A very slow push during a long hold. |
| `overshoot` | 0.3, 1.4, 0.5, 1 | A playful or energetic punch. Sparingly. |

Any other curve can be given as four numbers, the same as CSS `cubic-bezier()`.

### What makes a move smooth

A move can look rough for four separate reasons. All four are handled in `reframe.mjs`. The first two:

| Cause | What it looked like | The fix |
|---|---|---|
| **Too much of the move in one frame.** The old `snap` curve over 0.35 s did 14% of the window in its first frame. | A jump cut, then a crawl | A move starts slowly from a still picture. `snap` now gathers first (0.4, 0, 0.2, 1) and a punch-in takes 0.5 to 0.7 s. |
| **Whole-pixel positions.** ffmpeg's crop lands only on whole (even) pixels, and each source pixel is 2 to 3 output pixels after enlarging. | Shimmer and stair-steps on slow moves and pull-backs | The picture is resized for every frame so the wanted window is exactly the output's size, and a window of that fixed size is cut from it. Positions land on whole output pixels, the finest step a viewer can see. (The window's own size is never changed mid-video: ffmpeg 6.1 hangs on that.) |

The other two are harder to find, because stills of the result look fine:

| Cause | What it looked like | The fix |
|---|---|---|
| **One frame in three did not move.** The timed commands were written at each frame's own time to five decimals; a third of them rounded up past their frame, which then kept the old position. | A stutter all through every move: hold, step, double step | Commands are timed half a frame early. This was the main fault; no curve could have hidden it. |
| **30 sharp stills a second.** The move had only the footage's 30 steps a second, each perfectly sharp. | Choppy, like a slideshow, even with every frame moving | The clip is written at 60 frames a second (`--fps`) and each frame averages 4 window positions across half its time (`--blur`), the way a moving camera blurs. A still window stays sharp. |

**Check a move by measuring it, not by looking at stills.** Run the script on a test clip of one white bar on black, then read the brightness of every output frame (`signalstats`, YAVG): it is proportional to the zoom. The numbers must change on EVERY frame and follow the curve. That test is what exposed the frozen frames; stills and contact sheets had looked fine.

**Eases by GSAP's names.** Besides the names above, any GSAP ease works by its own name: `power1` to `power4`, `sine`, `expo`, `circ`, `back`, `elastic`, `bounce`, each with `.in`, `.out` or `.inOut`, and the same options (`back.out(1.4)`, `elastic.out(1,0.5)`). Try them on gsap.com's ease visualizer and ask for one by name. They are written into the script as formulas; nothing is installed. Starting points: `sine.inOut` or `power2.inOut` for a calm move, `power2.out` for a punch-in, `back.out(1.4)` for a punch with a small settle, `expo.out` only over 0.7 s or more.

**Throw: how far past the target a move goes.** `throw.out(3)` overshoots by 3% of the move and settles. The number is the percent seen on screen: 2 is barely there, 3 to 4 is the subtle settle of a hand-operated camera, 7 is plainly a bounce, 10 is what `back.out` does by default. `throw.in(3)` pulls back before going; `throw.inOut(6)` does both, 3% each end.

**Overlap: the zoom and the slide not starting and stopping together.** `"lag": 0.2` on a keyframe makes the zoom lead and the slide follow, each using 80% of the move's time; a negative lag makes the slide lead. `"easePos"` gives the slide its own ease. Use a lag one way going in and the other way coming out.

```json
{ "t": 1.8, "cx": 0.50, "cy": 0.42, "zoom": 1.35, "ease": "throw.out(3)", "easePos": "power2.out", "lag": 0.2 }
```

`reframe.mjs` prints the largest change between two frames as a share of the window and warns above 4%. Run it with `--plan` and read that line BEFORE rendering. Under about 5% in the middle of a move is fine; anything large on the first frame of a move is a jump.

Other things that decide smoothness:

- **Frame rate.** At 30 frames a second a 0.3 s move has 9 frames to happen in. Shoot 60 when punch-ins are planned, or give moves more time.
- **Never start or end a move at a constant speed.** `linear` between two different positions always shows a jerk at both ends.
- **A hard cut is also an option.** A punch-in with no move at all, cut on a word, is a standard edit and is always "smooth". A move is only worth it when it can take half a second.

### Doing it from the command line

Yes, ffmpeg does this. Its `crop` filter can be told a new position and size at any moment through a file of timed commands (`sendcmd`). So the work is split:

```
keyframes.json ──► reframe.mjs ──► one line per frame ──► ffmpeg crop + scale ──► clip
 (a few moves)     (Bezier math)   "t  crop x y w h"
```

```bash
node scripts/reframe.mjs wide.mp4 clip.mp4 keyframes.json               # 1080x1920
node scripts/reframe.mjs wide.mp4 clip.mp4 keyframes.json --plan         # print the path, render nothing
node scripts/reframe.mjs wide.mp4 punch.mp4 keyframes.json --size 1920x1080   # punch-ins on a wide video
```

```json
[
  { "t": 0,    "cx": 0.50, "cy": 0.50, "zoom": 1.0 },
  { "t": 3.0,  "cx": 0.50, "cy": 0.50, "zoom": 1.0, "ease": "linear" },
  { "t": 3.7,  "cx": 0.50, "cy": 0.40, "zoom": 1.4, "ease": "snap" },
  { "t": 6.0,  "cx": 0.50, "cy": 0.40, "zoom": 1.4, "ease": "linear" },
  { "t": 6.8,  "cx": 0.50, "cy": 0.50, "zoom": 1.0, "ease": "ease-in-out" }
]
```

`cx` and `cy` are the window's center as a share of the source (0.5, 0.5 is the middle). The `ease` on a keyframe shapes the move INTO it. A hold is two keyframes with the same position. The window is never allowed outside the picture.

### Finding the path automatically

Marking where a person is, frame by frame, is slow. `track.mjs` does it:

```
wide.mp4
   │  ffmpeg: 5 small frames a second
   ▼
small frames ──► detect-faces.mjs  ──► a face position per frame
                 (YuNet, or pico                │
                  as a last resort)             ▼
                                 fill gaps ─► smooth ─► dead zone ─► keyframes.json
                                 (a frame     (average   (ignore       (a hold, then
                                  with no      about a    small         a 0.6 s glide
                                  face)        second)    movements)    to each new place)
```

```bash
node scripts/track.mjs wide.mp4 keyframes.json
node scripts/reframe.mjs wide.mp4 clip.mp4 keyframes.json
```

- **Small frames are enough.** The answer wanted is a position, and a face is found as easily at 480 px as at 4K, about thirty times faster.
- **Smoothing** removes the frame-to-frame jitter of the detector.
- **The dead zone** is what makes it look operated, not robotic. The window holds while the face moves a little (a nod, a lean) and only moves when the face has gone 4% of the width from where the window is aimed.
- **Few keyframes, eased moves.** A talking head that stays put produces one keyframe: a still window. That is correct.
- **Then edit the keyframes by hand** to add punch-ins on the words that matter. The tracker finds the person; the editor decides the emphasis.

The detector runs on Linux, macOS and Windows on a processor alone. It uses YuNet, a small neural network, when the `onnxruntime-node` package is installed, and falls back to pico, a much weaker plain-JavaScript detector, when it is not. `SKILL.md` says where to install the package so it survives a rebuilt machine. The rest is plain ffmpeg and arithmetic.

**Limits to state plainly:** it follows the largest face, so two people need a choice made by hand; a subject with their back turned, or something that is not a face (a product, a hand), is not found; and a fast whip of movement will be followed late by design.

---

## Captions, the logo and the handle

Where the words, the logo and the account handle go in each layout. `SKILL.md` has the questions to ask first and the rules; this is the placement.

Legend: `≡` captions, `◉` logo, `(@name)` the handle as a pill, `░` covered by the app, `▒` blurred fill.

### Platform profiles: the margins are not the same in every app

Each app draws its controls in different places and takes a different amount of the frame. Placing everything by one worst-case set of margins wastes room the clip could have used. So the margins come from a profile for the platform the clip is going to. The numbers live in `platforms.json`.

Measured from captures of each app's own interface on a 1080 x 1920 frame, with a one-line caption on the post:

| | Instagram Reels | TikTok | Boosted Instagram post or ad |
|---|---|---|---|
| Top | 214 px | 132 px | 220 px |
| Bottom | 193 px | 176 px | 420 px |
| Button column, width | 153 px | 126 px | 130 px |
| Button column, starts | 1113 px down | 803 px down | the full height |
| Top corners | A back arrow top left, search top right | A search bar right across | Not measured |
| Measured here | Yes | Yes | No: published guidance |

```
   Instagram Reels                 TikTok
┌────────────────────┐      ┌────────────────────┐
│░░ status bar ░░░░░░│      │░‹░( search      )░░│ 132
│░‹░ ◉ ░░░░░░░░░░░⌕░░│ 214  │ ◉                  │
│                    │      │                    │
│                    │      │                    │
│                    │      │                  ░░│ 803
│                    │      │                  ░░│
│                  ░░│ 1113 │                  ░░│
│                  ♥░│      │                  ♥░│
│                  ✉░│      │                  ✉░│
│                  ➦░│      │                  ➦░│
│░ name  Follow ░░░░░│ 1727 │░ @name ░░░░░░░░░░░░│ 1744
│░ caption ░░░░░░░░░░│      │░ caption ░░░░░░░░░░│
└────────────────────┘      └────────────────────┘
```

What that changes:

- **The bottom is much shorter than the old rule said.** 420 px is the figure for boosted posts and ads, where a button sits. An ordinary post leaves more than twice the room, so captions can sit lower, away from the face.
- **The button column does not run the full height.** Above where it starts, the right side of the frame is free.
- **The top is not a solid band on Instagram.** Only its two corners are used. The logo goes to the RIGHT of the back arrow and level with it (190 across, 142 down), never on top of it. On TikTok the search bar is a solid band, so the logo goes under it in the top left corner (60 across, 200 down).
- **A longer caption on the post makes the bottom block taller.** One extra line is about 50 px. If the owner writes long captions, leave that much more.
- **YouTube Shorts and Facebook Reels are a best guess.** Their profiles (`youtube-shorts`, `facebook-reels`) and the pictures of their controls in `overlays/` are our own drawings of how those apps are generally laid out, not captures. Both guess a much taller bottom block than Instagram or TikTok (344 and 372 px), so captions placed for Instagram land on it. Say "best guess" whenever one is used, and replace it with a measured capture as soon as the owner can give a screenshot of the app playing a plain video.

**One clip for every platform** uses the `everywhere` profile: the worst of each measured app. It costs a little room and is right on all of them.

#### Show the owner the clip inside the app

Before any render, lay the app's controls over a still of the clip and show that:

```bash
node scripts/preview-safe-zones.mjs still.png preview.png --platform instagram
```

It shows the clip under the app's own controls, in one of three styles. Offer the owner the choice; some want to check the edges, some want to see how it feels.

| `--style` | What it shows | Use it for |
|---|---|---|
| `hatch` (default) | Orange stripes over every part the app covers, and a line along each edge of the safe area | Checking a layout: the zones are unmistakable |
| `blur` | The picture behind the app's controls blurred and darkened, like a page dimmed behind a full-screen dialog, with a thin line along each edge of the safe area | Showing the owner how the clip will feel in the app, with the edge still marked |
| `plain` | The app's controls alone | Exactly what a viewer sees |

The hatch is orange (`ffa62b`), which shows on a dark room and a white screen alike. `--color` takes any color; a medium gray (`8a8f98`) is the quietest. It needs only ffmpeg, so it runs on any machine, a Linux cloud computer included. This is the picture to send with a sample: the owner sees at once whether a caption is clear of the buttons, and how much room is left. Make one per platform the clip is going to.

- The picture of the app's controls is another project's file (Remotion's safe-zone overlay). The script fetches it the first time and keeps it in the cache folder. It is not part of this skill and must not be copied into it. With no network, the hatch and lines are drawn alone.
- `node scripts/preview-safe-zones.mjs --measure <interface.png>` reads the margins back out of an interface picture. Use it to check `platforms.json` when an app changes its layout, and to add a new platform.

#### How much further things can be pushed

The default placements leave room on purpose. When an owner asks for the logo higher or the captions lower, this is how far each can go before touching the app's controls:

| | Default | As far as it goes | Room left |
|---|---|---|---|
| Captions and pill end, Instagram | about 1634 px down | 1703 | 69 px lower: 3.6% of the frame's height |
| Captions and pill end, TikTok | about 1634 px down | 1720 | 86 px lower: 4.5% |
| Logo's top edge, Instagram | 142 | 118 | 24 px higher: 1.3% |
| Logo's top edge, TikTok | 200 | 150 | 50 px higher: 2.6% |
| Boosted Instagram post | end by 1476 | 1476 | none: the button needs the room |

Give the owner these as percentages when they ask ("the captions can go about 4% lower before they reach your account name"), make the change, and show the preview again. The preview script prints both limits for the platform every time it runs.

### The map

The map below is the general shape. Its numbers (220, 1500, 950) are the cautious ones for a boosted post; for an ordinary post take them from the platform's profile above.

```
        1080 px
┌────────────────────┐ 0
│░░ app: tabs ░░░░░░░│
│ ◉ ░░░░░░░░░░░░░░░░░│ 200   logo: 200 down, 60 in
│                  ░░│
│   the picture.   ♥░│        nothing is written across
│   keep it clear  ✉░│        the middle of a picture
│                  ➦░│
│                  ░░│
│  ≡≡≡≡≡≡≡≡≡≡≡≡≡≡  ░░│ 1150  captions: low, two lines at most,
│   ≡≡≡≡≡≡≡≡≡≡≡    ░░│        centered on x = 505
│     (@name)      ░░│ 1450  handle pill, under the captions
│░ @name  caption ░░░│ 1500
│░ ♪ sound ░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░│ 1920
└────────────────────┘
  60              950
```

- **Captions are centered on the safe area, not the frame.** The app's buttons take the right 130 px, so the middle of the usable picture is x = 505, not 540.
- **Never across the middle of a picture.** Captions in the middle of a shot cover the thing being shown. They go low, on the chest.
- **The one exception: a stacked layout.** Where two clips meet, the dividing line IS in the middle of the frame, and the captions ride it. That line is dead space, and the words sit between the speaker and what they are talking about.

### Per layout

```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
│ ◉           ░│  │ ◉           ░│  │ ◉           ░│  │ ◉           ░│
│    ╭────╮   ░│  │   A: you    ░│  │   A: you    ░│  │  B: content ░│
│    │face│   ░│  │             ░│  │             ░│  │             ░│
│    ╰────╯   ░│  │             ░│  │ ≡≡≡≡≡≡≡≡≡≡≡ ░│  │             ░│
│   shoulders ░│  │ ≡≡≡≡≡≡≡≡≡≡≡ ░│  │  ≡≡≡≡≡≡≡≡   ░│  │             ░│
│  ≡≡≡≡≡≡≡≡≡  ░│  │ ≡≡≡≡≡≡≡≡≡   ░│  │   (@name)   ░│  │ ≡≡≡≡≡≡ ┌────┐│
│   ≡≡≡≡≡≡≡   ░│  │   (@name)   ░│  │  B: screen  ░│  │ ≡≡≡≡   │ A  ││
│   (@name)   ░│  │  B: screen  ░│  │             ░│  │ (@name)│    ││
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░└────┘│
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
└──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘
 1 Punch-In        2 Stack A over B  3 Stack 40 / 60   4 FaceTime Inset
   low, on the       riding the        riding the        opposite the tile,
   chest             dividing line     dividing line     level with its top
```

```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
│▒◉▒▒▒▒▒▒▒▒▒▒▒░│  │ ◉  title    ░│  │ ◉           ░│  │ ◉           ░│
│▒▒ title ▒▒▒▒░│  │  B: screen  ░│  │  HEADLINE   ░│  │  B: content ░│
│▒▒▒▒▒▒▒▒▒▒▒▒▒░│  │             ░│  │  two lines  ░│  │             ░│
│ whole 16:9  ░│  │             ░│  │ ┌─────────┐ ░│  │             ░│
│ picture     ░│  │ ╭──╮        ░│  │ │  clip   │ ░│  │    ╭────╮   ░│
│             ░│  │ │A │(@name) ░│  │ └─────────┘ ░│  │    │ A  │   ░│
│             ░│  │ ╰──╯        ░│  │  ≡≡≡≡≡≡≡≡≡  ░│  │  ≡≡≡≡≡≡≡≡≡  ░│
│▒ ≡≡≡≡≡≡≡≡≡ ▒░│  │  ≡≡≡≡≡≡≡≡≡  ░│  │   (@name)   ░│  │   (@name)   ░│
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
└──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘
 5 Blurred Fill    6 Screen + Face   7 Card On Brand   8 Green Screen
   in the lower      Circle: under     Ground: under     Over Content: on
   blur band         the circle        the card          the chest
```

```
┌──────────────┐  ┌──────────────┐
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
│ ◉           ░│  │ ◉           ░│
│   A: you    ░│  │   A: you    ░│
│ ≡≡≡≡≡≡≡≡≡≡≡ ░│  │             ░│
│  ≡≡≡≡≡≡≡≡   ░│  │             ░│
│   (@name)   ░│  │  "The line  ░│
│   B         ░│  │  they are   ░│
│             ░│  │  saying     ░│
│   C         ░│  │   @name     ░│
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░│  │░░░░░░░░░░░░░░│
└──────────────┘  └──────────────┘
 9 Triple Stack    10 Quote Card
   riding the        the quote is
   first line        the caption
```

```
┌──────────────────────────────────────┐
│ ◉ ▒▒▒▒▒▒▒▒▒▒▒┌──────────┐▒▒▒▒▒▒▒▒▒▒▒▒│
│▒▒▒▒▒▒▒▒▒▒▒▒▒▒│          │▒▒▒▒▒▒▒▒▒▒▒▒│
│▒▒▒▒▒▒▒▒▒▒▒▒▒▒│  whole   │▒▒▒▒▒▒▒▒▒▒▒▒│
│▒▒▒▒▒▒▒▒▒▒▒▒▒▒│  9:16    │▒▒▒▒▒▒▒▒▒▒▒▒│
│▒▒▒▒▒▒ ≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡≡ ▒▒▒▒▒▒│
│▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒ (@name) ▒▒▒▒▒▒▒▒▒▒▒▒▒▒│
│▒▒▒▒▒▒▒▒▒▒▒▒▒▒└──────────┘▒▒▒▒▒▒▒▒▒▒▒▒│
└──────────────────────────────────────┘
 11 Blurred Fill, Wide (16:9): lower third, inside a 5% margin
```

### The numbers

Pixels down a 1080 x 1920 frame. "Top" is where the first caption line starts.

| Layout | Captions | Handle pill | Why there |
|---|---|---|---|
| 1 Punch-In | Top at about 1400, centered on x = 505 (1200 for a boosted post) | Under the captions | Low on the chest, well clear of the chin, ending just above the app's own caption |
| 2 Stack A over B | Riding the dividing line at 960: top at about 860 | Under the captions | The line is dead space between the speaker and the content |
| 3 Stack 40 / 60 | Riding the dividing line at 768: top at about 670 | Under the captions | Same; the line is higher |
| 4 FaceTime Inset | Left column, 60 to 490 across (the tile is nudged in, so the column is narrow); type about 45 px, not 54; top at about 1428, so the block ends level with the tile's bottom; left-aligned | Under the captions, left | Opposite the tile and low beside it, so the two read as a pair and the content above stays clear |
| 5 Blurred Fill | In the lower blur band: top at about 1290 | Under the captions, in the same band | The blur bands are free space; the picture stays clean |
| 6 Screen + Face Circle | Under the circle: top at about 1230 | Beside the face circle, as a name tag | A handle next to a face says who is speaking |
| 7 Card On Brand Ground | Just under the card: top at about 1250 | Under the captions | Close to the clip they belong to |
| 8 Green Screen | On the speaker's chest: top at about 1260 | Under the captions | Below the face, above the app's own caption |
| 9 Triple Stack | Riding the first dividing line at 640: top at about 540 | Under the captions | Next to the speaker; the bottom band is partly under the app |
| 10 Quote Card | None. The quote is the caption | The name line under the quote | Two sets of words would compete |
| 11 Wide (16:9) | Lower third, across the full width, inside a 5% margin | Under the captions | The standard place on a wide video |

**The logo is top left in every layout,** at the place the platform's profile gives: beside the back arrow on Instagram (190 across, 142 down), under the search bar on TikTok (60 across, 200 down).

**In the FaceTime layout the tile is nudged in from the edge** (170 px) so the app's buttons do not sit on it, and the captions beside it are set smaller to fit the narrower column. Preset 4 above has the numbers and the reason.

### Rules that apply to all of them

- **Never over a face.** If the caption line would cross the mouth or eyes, move the caption, not the face.
- **A seam beats open picture.** In any stacked layout the join between two clips is the best place for captions.
- **Two lines at most, two to four words at a time,** the word being said highlighted, no wider than about 860 px.
- **The logo stays small:** an icon of about 96 px, top left, slightly transparent if it sits over picture. The account name is not set beside it; it is the pill under the captions.
- **One brand position per series.** The logo top left and the pill under the captions on every clip is what makes a series recognizable. The two exceptions are where the layout already has a better home for the handle: beside the face circle (6), and as the name line under the quote (10).

### Fitting the captions to the shot

- **Two lines at most, short.** Two to four words a line. A sentence that needs three lines is two caption screens.
- **Width:** no wider than 860 px, centered on x = 505. In the FaceTime layout, no wider than 540 px.
- **Size by the room there is:** about 74 px in a full-width layout, about 54 px in the FaceTime column. If a line does not fit, break the caption sooner; do not shrink the type until it is hard to read.
- **A punch-in moves the chin.** A caption line that sat on the chest at the wide framing lands across the chin when the shot punches in. When a clip punches in, either frame the punch so the chin stays above the caption line, or drop the captions lower for those seconds. Check a still at the tightest moment.
- **Never over a face.** If a caption would cross a mouth or eyes, move the caption.

### Caption themes

Start every job with the first theme unless the owner has given a style of their own. Offer the others as a sheet of stills on the owner's own footage when they want to see something else: most people do not know what they want until they see it.

| Theme | Type | Words | The word being said | Use for |
|---|---|---|---|---|
| **1. Brand Bold** (the default) | The brand's own display face, bold. If the brand has none, a heavy system sans | White, with a 12 px dark outline and a soft shadow | The brand's accent color or gradient | Everything, until told otherwise |
| **2. Classic** | Heavy system sans | White, with a 12 px black outline | Yellow (`#ffe14a`) | A neutral look when the brand face is hard to read small |
| **3. Block** | Bold system sans | White, each line on its own dark rounded block | The brand accent | Busy or bright pictures where an outline is not enough |
| **4. Pop** | Heavy system sans, capitals | Yellow (`#ffe14a`), with a 14 px black outline | White | Loud, fast, high-energy clips |

The handle pill is the same in every theme: plain system sans, 30 px, semi-bold, white on a dark translucent rounded pill, 18 px under the captions. It is deliberately quiet so it never competes with the words.

All four keep the same positions, sizes and two-line rule. A theme changes how the words look, never where they sit.

### The logo

| | Default | Limit | 
|---|---|---|
| Size | 96 px across (about 9% of the frame's width) | Never more than 130 px (12%) unless the owner asks |
| Place | Top left: 200 px down, 60 px in | |
| Shape | The brand's own icon or tile, rounded if it is a tile, with a soft shadow | Never stretched or recolored |

- **The owner can override any of these.** If they give a size or a place, use theirs and say when it puts the logo under the app's own controls.
- 200 px is just inside the band where apps put their tabs. The top left corner is usually clear there. If the owner's app shows a button in that corner, use 240.
- The logo is an icon, not the full wordmark. A wordmark at this size cannot be read; the handle pill carries the name.

### Making them

Captions, the pill and the logo are drawn as type over a transparent background (an HTML page rendered to an image, the way the `rendering-html-to-image` skill does it) and laid over the clip with ffmpeg's `overlay`. Type drawn this way is exact, uses the brand's real font file, and looks the same on every machine.

This skill does not yet have a script that takes a transcript with word timings and burns the captions in. Until it does: get the words and their timings from a speech-to-text tool, group them into screens of one or two short lines, render each screen as an image, and overlay each for its own stretch of time.

---

## Choosing between them

| The footage is | Use |
|---|---|
| One person talking | 1 Punch-In, or 10 Quote Card for a single line |
| A person and a screen, both matter | 2 Stack A Over B |
| A screen that must be readable, plus a face | 3 Stack 40 / 60, or 6 Screen With Face Circle |
| A screen or b-roll, face as presence | 4 FaceTime Inset |
| Something that cannot be cropped | 5 Blurred Fill |
| Animation made for a wide frame | 7 Card On Brand Ground |
| A presenter shot on green | 8 Green Screen Over Content |
| Three things to compare | 9 Triple Stack |
| Only vertical footage, wide output needed | 11 Blurred Fill, Wide |

**The four seen most often,** and the ones to reach for first: **2 Stack A Over B, 3 Stack 40 / 60, 4 FaceTime Inset, 9 Triple Stack.** The others stay available for the cases in the table.

**Cutting between presets** inside one clip is what keeps a vertical video moving: open on 1, go to 4 when the screen comes up, back to 1 for the point. Change no more often than every two to three seconds, and only on a cut in the speech.

## A contact sheet of any result

```bash
ffmpeg -i out.mp4 -vf "fps=1/2,scale=270:-2,tile=6x2" -frames:v 1 sheet.png
```
