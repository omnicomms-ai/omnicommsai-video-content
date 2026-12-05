/*
 * make-overlays — the source of the two pictures in this folder.
 *
 * What: writes one web page per app, each a drawing of where that app's
 *       controls sit on a 1080 x 1920 video. Photographing a page with a
 *       transparent background gives the picture:
 *         chrome --headless --default-background-color=00000000 \
 *                --window-size=1080,1920 --screenshot=youtube-shorts.png youtube-shorts.html
 * Why:  preview-safe-zones.mjs needs a picture of an app's controls to lay
 *       over a still. For YouTube Shorts and Facebook Reels there is no
 *       measured capture yet, so these are OUR BEST GUESS, drawn from how
 *       those apps are generally laid out. Plain shapes only: no app's
 *       artwork, wording or logo is copied. They mark WHERE controls sit,
 *       not what they look like.
 *
 * Replace a drawing with a real capture when one is available: take a
 * screenshot of the app playing a plain video, run
 *   node ../scripts/preview-safe-zones.mjs --measure <picture.png>
 * on a cut-out of the controls, and put the numbers in ../platforms.json
 * with "measured": true.
 */
import fs from "node:fs";
const css = `*{margin:0;padding:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent;overflow:hidden;font-family:-apple-system,"Helvetica Neue",Arial,sans-serif;color:#fff}
.a{position:absolute}.sh{filter:drop-shadow(0 2px 6px rgba(0,0,0,.55))}
.dot{width:84px;height:84px;border-radius:50%;border:5px solid #fff}
.ic{width:74px;height:74px;border-radius:22px;border:5px solid #fff}
.n{font-size:26px;font-weight:600;text-align:center;width:120px;text-shadow:0 2px 6px rgba(0,0,0,.6)}
.t{font-weight:600;text-shadow:0 2px 6px rgba(0,0,0,.6);white-space:nowrap}
.pill{border-radius:999px;padding:12px 30px;font-size:30px;font-weight:700}
.bar{height:6px;border-radius:3px;background:rgba(255,255,255,.85)}`;
const rail = (x, y0, gap, labels) => labels.map((l, i) => `<div class="a sh ic" style="left:${x}px;top:${y0 + i * gap}px"></div><div class="a n" style="left:${x - 23}px;top:${y0 + i * gap + 84}px">${l}</div>`).join("");
const pages = {
  /* Instagram Reels and TikTok: drawn to the MEASURED positions in ../platforms.json, so these two are accurate
     about where things sit. They are what is used when the app's own picture cannot be fetched, and for
     anything that will be published, since they are our own drawings. */
  "instagram": `<div class="a sh t" style="left:118px;top:146px;font-size:64px">‹</div><div class="a sh dot" style="left:960px;top:156px;width:58px;height:58px"></div>
    ${rail(962, 1122, 148, ["21", "", "1", "8"])}
    <div class="a t" style="left:974px;top:1716px;font-size:44px">≡</div>
    <div class="a sh ic" style="left:962px;top:1790px;border-radius:14px"></div>
    <div class="a sh dot" style="left:96px;top:1732px;width:76px;height:76px"></div><div class="a t" style="left:192px;top:1736px;font-size:32px">yourname</div><div class="a t" style="left:378px;top:1736px;font-size:32px">Follow</div>
    <div class="a t" style="left:192px;top:1782px;font-size:24px;font-weight:500">Original audio</div>
    <div class="a t" style="left:96px;top:1838px;font-size:30px;font-weight:500">Your caption #hashtag · more</div>`,
  "tiktok": `<div class="a sh t" style="left:40px;top:54px;font-size:64px">‹</div>
    <div class="a" style="left:140px;top:50px;width:920px;height:82px;border-radius:14px;border:3px solid #fff"></div><div class="a t" style="left:240px;top:72px;font-size:30px;font-weight:500">Search</div><div class="a t" style="left:920px;top:70px;font-size:34px">Search</div>
    <div class="a sh dot" style="left:994px;top:806px;width:58px;height:58px"></div>
    <div class="a sh dot" style="left:980px;top:930px;width:100px;height:100px"></div>
    ${rail(988, 1124, 172, ["12K", "306", "1K", "Share"])}
    <div class="a sh dot" style="left:994px;top:1836px;width:66px;height:66px"></div>
    <div class="a t" style="left:30px;top:1746px;font-size:34px">@yourname</div>
    <div class="a t" style="left:30px;top:1802px;font-size:30px;font-weight:500">Your caption appears here</div>
    <div class="a t" style="left:30px;top:1858px;font-size:30px">#hashtag · more</div>`,
  // A back arrow and three small controls across the top; five buttons and a sound tile down the right; channel, a button, a title and a sound line at the bottom; a progress line on the bottom edge.
  "youtube-shorts": `<div class="a sh t" style="left:54px;top:118px;font-size:64px">‹</div>
    <div class="a sh dot" style="left:760px;top:120px;width:64px;height:64px"></div><div class="a sh dot" style="left:860px;top:120px;width:64px;height:64px"></div><div class="a sh dot" style="left:960px;top:120px;width:64px;height:64px"></div>
    ${rail(952, 930, 150, ["12K", "Dislike", "306", "Share", "Remix"])}
    <div class="a sh ic" style="left:952px;top:1690px;border-radius:14px"></div>
    <div class="a sh dot" style="left:44px;top:1576px;width:72px;height:72px"></div><div class="a t" style="left:134px;top:1592px;font-size:34px">@yourchannel</div><div class="a pill" style="left:420px;top:1578px;background:#fff;color:#111">Subscribe</div>
    <div class="a t" style="left:44px;top:1672px;font-size:34px;font-weight:500">Your title appears here, and can</div><div class="a t" style="left:44px;top:1718px;font-size:34px;font-weight:500">run to a second line #hashtag</div>
    <div class="a t" style="left:44px;top:1782px;font-size:28px;font-weight:500">♪ Original sound</div>
    <div class="a bar" style="left:0;top:1906px;width:1080px"></div>`,
  // A back arrow and a label top left, two controls top right; four buttons and a sound tile down the right; a name and button, two caption lines, a sound line, and a comment field along the bottom.
  "facebook-reels": `<div class="a sh t" style="left:54px;top:110px;font-size:64px">‹</div><div class="a sh t" style="left:120px;top:128px;font-size:44px">Reels</div>
    <div class="a sh dot" style="left:860px;top:120px;width:64px;height:64px"></div><div class="a sh dot" style="left:960px;top:120px;width:64px;height:64px"></div>
    ${rail(952, 1040, 150, ["21", "8", "Share", "More"])}
    <div class="a sh ic" style="left:952px;top:1650px;border-radius:14px"></div>
    <div class="a sh dot" style="left:44px;top:1548px;width:72px;height:72px"></div><div class="a t" style="left:134px;top:1564px;font-size:34px">Your Name</div><div class="a pill" style="left:350px;top:1550px;border:4px solid #fff">Follow</div>
    <div class="a t" style="left:44px;top:1644px;font-size:34px;font-weight:500">Your caption appears here, and can</div><div class="a t" style="left:44px;top:1690px;font-size:34px;font-weight:500">run to a second line #hashtag</div>
    <div class="a t" style="left:44px;top:1752px;font-size:28px;font-weight:500">♪ Original audio</div>
    <div class="a" style="left:40px;top:1812px;width:860px;height:78px;border-radius:39px;background:rgba(255,255,255,.22);border:3px solid rgba(255,255,255,.7)"></div><div class="a t" style="left:76px;top:1832px;font-size:30px;font-weight:500">Add a comment...</div>`,
};
for (const [name, body] of Object.entries(pages)) fs.writeFileSync(`${name}.html`, `<!doctype html><meta charset="utf-8"><style>${css}</style>${body}`);
