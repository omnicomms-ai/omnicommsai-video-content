# omnicommsai-video-content

A skill for AI agents: how to edit video content. It covers launch videos, long form edits and short clips, with one job done in depth: turning a wide 16:9 recording into vertical 9:16 clips.

Published by [OmniCommsAI](https://omnicomms.ai), free under the MIT license. It works with any agent that reads skills, and OmniCommsAI AI Teammates follow it directly. It is part of [omnicommsai-skills](https://github.com/omnicomms-ai/omnicommsai-skills).

## What is in it

| File | What it is |
|---|---|
| `SKILL.md` | The editing rules, the contact sheet, the three kinds of piece, logo placement, green screen |
| `presets.md` | Safe zones, eleven named layouts with drawings, measurements and tested ffmpeg commands, the shooting grid, and how to move the crop window over time |
| `scripts/reframe.mjs` | Moves a crop window along keyframes with named eases, at 60 frames a second with motion blur |
| `scripts/track.mjs` | Finds a face on small frames and writes the keyframes that follow it |
| `scripts/detect-faces.mjs` | The face detector `track.mjs` calls: YuNet, with pico as a last resort. Runs anywhere |
| `scripts/two-up.mjs` | For one wide shot of two people: finds both faces, follows each, and writes a stacked vertical clip with one person in each half |
| `scripts/camera-path.mjs` | The shared step that turns face positions into a hold-then-glide camera path, used by `track.mjs` and `two-up.mjs` |
| `platforms.json` | What each app (Instagram, TikTok) covers of a vertical video, measured, and where the captions and logo go because of it |
| `scripts/preview-safe-zones.mjs` | Shows a still of a clip under an app's own controls, with the safe area hatched and outlined |
| `scripts/models/` | The two face models (230 KB and 240 KB). `scripts/THIRD_PARTY.md` has their licenses |

## The idea in one picture

Shoot wide, and keep the subject in the middle column of the camera's grid. Every vertical clip is cut from that column.

```
┌────────────┬────────────┬────────────┐
│            │   ╭────╮   │            │
├────────────┼───│face│───┼────────────┤
│   spare    │   ╰────╯   │   spare    │
├────────────┼────────────┼────────────┤
│            │ 9:16 clip  │            │
└────────────┴────────────┴────────────┘
```

## For a person: what to ask for

You do not need to name the skill. Say what you want.

- "Cut three 30 second vertical clips from this recording. Give me a contact sheet first."
- "Turn this demo into a 9:16 short using FaceTime Inset, with the screen recording full screen and my face in the tile."
- "Use Stack 40/60 with me on top and the product demo below."
- "Track my face in this wide video, make a vertical clip, and punch in on the word 'today' at 0:12."
- "I only have this vertical phone clip. Make it 16:9 for YouTube."
- "Key out the green screen and put me over this slide recording."
- "Where should the logo go on this reel?"
- "Plan a long form edit of this 40 minute interview and mark the clips worth cutting as shorts."

Naming a layout (Punch-In, Stack A Over B, Stack 40/60, FaceTime Inset, Blurred Fill, Triple Stack and the rest) gets exactly that layout.

## For the agent that just downloaded this

Read this section before doing anything else.

### 1. Put the folders where they belong

This skill needs the shared animation library beside it. The two folders must be siblings:

```
skills/
├── omnicommsai-video-content/     this repository
└── omnicommsai-video-motion/      https://github.com/omnicomms-ai/omnicommsai-video-motion
```

If you cloned [omnicommsai-skills](https://github.com/omnicomms-ai/omnicommsai-skills) with `--recurse-submodules`, both are already under `video/`. If you cloned only this repository, clone `omnicommsai-video-motion` next to it. `scripts/reframe.mjs` will not start without it.

### 2. Check the machine

```bash
ffmpeg -version      # needed for everything
node --version       # needed for the scripts (Node 18 or newer)
```

- Everything runs on Linux, macOS and Windows, on a processor alone. No graphics card is needed.
- Face tracking is best with one package, `onnxruntime-node`, which runs the YuNet face model shipped in `scripts/models/`. Without it the scripts still work, using a much weaker last-resort detector, and say so.
- Do not install anything without asking the person you are working for.

### 2b. Install into a folder that survives the machine

If you work on a cloud computer that can be rebuilt between jobs (an OmniCommsAI AI Teammate does), never install onto the machine's own disk. Install into your own folder on the Shared AI Drive, and point the scripts at it:

```bash
export OCAI_SKILL_CACHE="<your folder on the Shared AI Drive>/.skill-cache/video"
node scripts/setup-face-runtime.mjs "$OCAI_SKILL_CACHE"        # once, after asking
```

Use that script, not `npm install`: a cloud computer may have Node and no npm. It needs only Node and `tar`, checks the download against the registry's checksum, and keeps only this machine's files (48 MB on Linux).

Set `OCAI_SKILL_CACHE` to the same folder at the start of every later job. On a fresh machine, look in that folder before installing anything again. Keep the job's work files (keyframes, contact sheets, renders) in your folder as well, so a machine that is torn down mid-job loses nothing. `SKILL.md` has the full rule.

### 3. Load `SKILL.md`, then follow its order

1. **Look before cutting.** Take stills of the footage and find where the subject actually is. People are rarely in the exact middle.
2. **Pick a layout** from `presets.md`. Its table says which one fits which footage.
3. **Make a contact sheet and stop.** One still per shot, numbered. Show it and wait for approval. Do not render the full piece first.
4. **Render the smallest thing that answers the question,** then the full piece when asked.
5. **Say what you could not check.** You can read stills and measure. You cannot watch motion.

### 4. Rules you must not skip

- Never start a video with dead air.
- If there is a person in the video, start on their face, speaking.
- Nothing important in the top 220, bottom 420 or right 130 pixels of a 1080 x 1920 clip. The one exception is documented in `presets.md` (FaceTime Inset).
- Only the owner's own footage and media. Never a placeholder or someone else's video.
- Ask before sending anyone's voice or face to an outside service.

### 5. The two commands you will use most

```bash
# Follow a face, then cut a vertical clip along that path.
# track.mjs prints which detector it used: it should say "detector: yunet".
node scripts/track.mjs wide.mp4 keyframes.json
node scripts/reframe.mjs wide.mp4 clip.mp4 keyframes.json

# See the path and the smoothness warning before rendering anything
node scripts/reframe.mjs wide.mp4 clip.mp4 keyframes.json --plan
```

A keyframe file is a short list of moments:

```json
[
  { "t": 0,   "cx": 0.50, "cy": 0.50, "zoom": 1.0 },
  { "t": 3.0, "cx": 0.50, "cy": 0.50, "zoom": 1.0, "ease": "linear" },
  { "t": 3.7, "cx": 0.50, "cy": 0.42, "zoom": 1.35, "ease": "throw.out(3)", "lag": 0.2 }
]
```

`reframe.mjs` prints the largest change between two frames. If it warns, give the move more time before you render.

## With OmniCommsAI

Give an AI Teammate this skill, upload your footage to the [Shared AI Drive](https://omnicomms.ai/features/shared-ai-drive) from your phone or laptop, and ask for the clips. They come back in the same drive, and your AI Teammate can post them with [OmniSocial Posting](https://omnicomms.ai/features/social-posting). Read [Why OmniCommsAI](https://omnicomms.ai/features/why-omnicommsai).

## License

[MIT](LICENSE). Use, copy and adapt freely.
