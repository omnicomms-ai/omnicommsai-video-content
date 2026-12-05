/*
 * setup-face-runtime — installs what YuNet needs, into a folder that survives the machine.
 *
 * What: downloads the onnxruntime-node package (and the one package it
 *       needs to load) from the npm registry, checks each download against
 *       the registry's own checksum, unpacks them into
 *       <folder>/node_modules, keeps only this machine's kind of files, and
 *       leaves a README.txt there saying what was installed and how.
 * Why:  - An AI Teammate's cloud computer can be rebuilt between jobs, so
 *         the runtime must live on the Shared AI Drive, in the AI
 *         Teammate's own folder, not on the machine's disk.
 *       - The machine may have no npm. A fresh cloud computer tested on
 *         2026-12-04 had Node and ffmpeg and no npm, so "npm install" is
 *         not something this skill may depend on. This needs only Node
 *         (18 or newer) and tar.
 *       - The package ships files for every system, about 300 MB. Only one
 *         system's are needed: about 46 MB on a Linux x64 machine.
 *
 * Usage: node setup-face-runtime.mjs <folder>
 *        (or with OCAI_SKILL_CACHE set, no argument)
 *
 * Ask the owner before running this the first time: installing is their
 * decision. Running it again when the runtime is already there does nothing.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";

/** Pinned, so every machine gets the version the detector was tested with. */
const VERSION = "1.31.1";
const PACKAGES = ["onnxruntime-common", "onnxruntime-node"];

const folder = process.argv[2] ?? process.env.OCAI_SKILL_CACHE;
if (!folder) { console.error("usage: node setup-face-runtime.mjs <folder>   (your own folder on the Shared AI Drive, e.g. <your folder>/.skill-cache/video)"); process.exit(1); }
const modules = path.join(path.resolve(folder), "node_modules");

/** True when the runtime in this folder loads on this machine. */
const works = () => { try { createRequire(path.join(modules, "x.js"))("onnxruntime-node"); return true; } catch { return false; } };
if (works()) { console.log(`already installed and working: ${modules}`); process.exit(0); }

for (const name of PACKAGES) {
  // The registry says where the package is and what its checksum must be.
  const meta = await (await fetch(`https://registry.npmjs.org/${name}/${VERSION}`)).json();
  if (!meta?.dist?.tarball || !meta.dist.integrity) throw new Error(`the npm registry did not describe ${name}@${VERSION}`);
  const bytes = Buffer.from(await (await fetch(meta.dist.tarball)).arrayBuffer());
  const [algorithm, expected] = meta.dist.integrity.split("-");
  const actual = crypto.createHash(algorithm).update(bytes).digest("base64");
  // A download that does not match is never unpacked.
  if (actual !== expected) throw new Error(`${name}: the download does not match the registry's checksum. Nothing was installed from it.`);
  const dest = path.join(modules, name);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  // A package archive holds everything under "package/"; that level is dropped.
  const untar = spawnSync("tar", ["-xzf", "-", "--strip-components=1", "-C", dest], { input: bytes, maxBuffer: 1 << 30 });
  if (untar.status !== 0) throw new Error(`${name}: could not unpack (${String(untar.stderr).slice(0, 200)})`);
  console.log(`${name}@${VERSION}: ${(bytes.length / 1e6).toFixed(1)} MB downloaded, checksum matched`);
}

// Keep only this machine's files: the right system, and the right processor inside it.
const bin = path.join(modules, "onnxruntime-node", "bin");
for (const napi of fs.readdirSync(bin)) {
  for (const system of fs.readdirSync(path.join(bin, napi))) {
    const sys = path.join(bin, napi, system);
    if (system !== process.platform) { fs.rmSync(sys, { recursive: true, force: true }); continue; }
    for (const arch of fs.readdirSync(sys)) if (arch !== process.arch) fs.rmSync(path.join(sys, arch), { recursive: true, force: true });
  }
}

if (!works()) { console.error(`installed, but it does not load on this machine (${process.platform} ${process.arch}, Node ${process.version}). The last-resort detector will be used. Tell the owner.`); process.exit(1); }

fs.writeFileSync(path.join(path.resolve(folder), "README.txt"), [
  "What is in this folder",
  "",
  `node_modules/onnxruntime-node ${VERSION} and onnxruntime-common ${VERSION}`,
  "  The runtime that runs the YuNet face model for the omnicommsai-video-content skill.",
  `  Installed ${new Date().toISOString().slice(0, 10)} for ${process.platform} ${process.arch} by:`,
  "    node scripts/setup-face-runtime.mjs <this folder>",
  "  Only this system's files were kept. On a machine of another kind, run the same command again.",
  "",
  "To use it, set this before running the skill's scripts:",
  `  export OCAI_SKILL_CACHE="${path.resolve(folder)}"`,
  "",
].join("\n"));
const size = spawnSync("du", ["-sh", modules], { encoding: "utf8" }).stdout.split("\t")[0];
console.log(`installed and working: ${modules} (${size}). Set OCAI_SKILL_CACHE="${path.resolve(folder)}" before running track.mjs.`);
