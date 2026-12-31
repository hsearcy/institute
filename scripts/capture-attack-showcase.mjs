#!/usr/bin/env node
/**
 * Deterministic 30 FPS Before & After Attack Showcase capture pipeline.
 *
 * Usage:
 *   node scripts/capture-attack-showcase.mjs --mode before
 *   node scripts/capture-attack-showcase.mjs --mode after
 *   node scripts/capture-attack-showcase.mjs --mode compare
 *
 * Optional flags:
 *   --attacks quick_dash,peck,...   Filter subset of attacks (default: all 8)
 *   --port 5277                     Vite dev server port (default: 5277)
 *   --out-dir <path>                Output base directory (default: docs/media/attack-showcase)
 *   --keep-frames                   Keep raw PNG frame directories for debugging
 *   --fps 30                        Capture framerate (default: 30)
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const WEB_DIR = path.join(REPO_ROOT, "web");
const FFMPEG_BIN = "/usr/bin/ffmpeg";
const FFPROBE_BIN = "/usr/bin/ffprobe";
const CHROME_BIN = "/usr/bin/google-chrome-stable";
const FONT_BOLD = "/usr/share/fonts/noto/NotoSans-Bold.ttf";

const DEFAULT_ATTACKS = [
  "quick_dash",
  "peck",
  "tail_whip",
  "body_slam",
  "horn_ram",
  "pounce",
  "uppercut",
  "tackle",
];

const ATTACK_LABELS = {
  quick_dash: { label: "Quick Dash", pair: "Voltkit vs Dewshell" },
  peck: { label: "Peck", pair: "Puffowl vs Twigkin" },
  tail_whip: { label: "Tail Whip", pair: "Emberfox vs Twigkin" },
  body_slam: { label: "Body Slam", pair: "Pebblit vs Twigkin" },
  horn_ram: { label: "Horn Ram", pair: "Briarstag vs Voltkit" },
  pounce: { label: "Pounce", pair: "Emberfox vs Twigkin" },
  uppercut: { label: "Uppercut", pair: "Gritclaw vs Pebblit" },
  tackle: { label: "Tackle (Benchmark)", pair: "Dewshell vs Twigkin" },
};

function parseArgs(argv) {
  const args = {
    mode: "before",
    attacks: DEFAULT_ATTACKS,
    port: 5277,
    outDir: path.join(REPO_ROOT, "docs", "media", "attack-showcase"),
    keepFrames: false,
    fps: 30,
    preIdleSec: 0.25,
    postSettleSec: 0.35,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--mode" && argv[i + 1]) {
      args.mode = argv[++i];
    } else if (a === "--attacks" && argv[i + 1]) {
      args.attacks = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    } else if (a === "--port" && argv[i + 1]) {
      args.port = Number(argv[++i]);
    } else if (a === "--out-dir" && argv[i + 1]) {
      args.outDir = path.resolve(argv[++i]);
    } else if (a === "--fps" && argv[i + 1]) {
      args.fps = Number(argv[++i]);
    } else if (a === "--keep-frames") {
      args.keepFrames = true;
    } else if (a === "--help" || a === "-h") {
      console.log(
        "Usage: node scripts/capture-attack-showcase.mjs --mode before|after|compare [--attacks a,b] [--port 5277] [--out-dir path]",
      );
      process.exit(0);
    }
  }
  if (!["before", "after", "compare"].includes(args.mode)) {
    throw new Error(`Invalid --mode "${args.mode}". Must be before, after, or compare.`);
  }
  return args;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function runFfmpeg(ffmpegArgs, label) {
  try {
    execFileSync(FFMPEG_BIN, ["-hide_banner", "-loglevel", "error", ...ffmpegArgs], {
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    const stderr = err?.stderr ? String(err.stderr) : String(err);
    throw new Error(`ffmpeg failed (${label}):\n${stderr}`);
  }
}

function measureAudioPeakDb(mp4Path) {
  const res = spawnSync(
    FFMPEG_BIN,
    ["-hide_banner", "-i", mp4Path, "-af", "volumedetect", "-f", "null", "-"],
    { encoding: "utf8" },
  );
  const stderr = res.stderr || "";
  const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/);
  const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
  return {
    maxDb: maxMatch ? Number(maxMatch[1]) : null,
    meanDb: meanMatch ? Number(meanMatch[1]) : null,
  };
}

function probeVideo(mp4Path) {
  const raw = execFileSync(
    FFPROBE_BIN,
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,codec_name,width,height,nb_frames,r_frame_rate,duration:format=duration,size",
      "-of",
      "json",
      mp4Path,
    ],
    { encoding: "utf8" },
  );
  const info = JSON.parse(raw);
  const vStream = (info.streams ?? []).find((s) => s.codec_type === "video");
  const aStream = (info.streams ?? []).find((s) => s.codec_type === "audio");
  return {
    width: vStream?.width ?? 0,
    height: vStream?.height ?? 0,
    frames: Number(vStream?.nb_frames ?? 0),
    duration: Number(info.format?.duration ?? vStream?.duration ?? 0),
    sizeBytes: Number(info.format?.size ?? 0),
    hasAudio: Boolean(aStream),
  };
}

function escapeDrawtext(text) {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'");
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Vite server at ${url}`);
}

function startViteServer(port) {
  const viteBin = path.join(WEB_DIR, "node_modules", ".bin", "vite");
  const child = spawn(
    viteBin,
    ["--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    {
      cwd: WEB_DIR,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
    },
  );
  let stderrBuf = "";
  child.stderr.on("data", (d) => {
    stderrBuf += d.toString();
  });
  child.on("exit", (code) => {
    if (code && code !== 0 && stderrBuf) {
      console.error(`[vite stderr] ${stderrBuf}`);
    }
  });
  return child;
}

async function loadPlaywright() {
  const pwPath = path.join(WEB_DIR, "node_modules", "@playwright", "test", "index.mjs");
  if (fs.existsSync(pwPath)) {
    return await import(pathToFileURL(pwPath).href);
  }
  const pwCjsPath = path.join(WEB_DIR, "node_modules", "@playwright", "test", "index.js");
  return await import(pathToFileURL(pwCjsPath).href);
}

async function launchBrowser(chromium) {
  const executablePath = fs.existsSync(CHROME_BIN) ? CHROME_BIN : undefined;
  const attempts = [
    {
      name: "ANGLE/GL",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--use-gl=angle",
        "--use-angle=gl",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
      ],
    },
    {
      name: "ANGLE/SwiftShader",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--enable-webgl",
      ],
    },
  ];

  let lastErr;
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch({
        headless: true,
        executablePath,
        args: attempt.args,
      });
      // Quick WebGL sanity probe on a blank page
      const testPage = await browser.newPage({ viewport: { width: 800, height: 450 } });
      const webglOk = await testPage.evaluate(() => {
        const c = document.createElement("canvas");
        const gl = c.getContext("webgl2") || c.getContext("webgl");
        return Boolean(gl);
      });
      await testPage.close();
      if (webglOk) {
        console.log(`[browser] Launched headless Chrome with ${attempt.name}`);
        return browser;
      }
      await browser.close();
      lastErr = new Error(`WebGL context unavailable under ${attempt.name}`);
    } catch (err) {
      lastErr = err;
      console.warn(`[browser] ${attempt.name} failed, trying fallback: ${err.message}`);
    }
  }
  throw lastErr ?? new Error("Failed to launch Chromium with WebGL");
}

function buildContactStrip(frameDir, frameIndices, totalFrames, fps, titleText, outPng) {
  const fontOpt = fs.existsSync(FONT_BOLD) ? `fontfile=${FONT_BOLD}:` : "";
  const inputs = [];
  const filterParts = [];
  const tileLabels = [];

  for (let i = 0; i < frameIndices.length; i++) {
    const idx = Math.max(0, Math.min(totalFrames - 1, frameIndices[i]));
    const frameFile = path.join(frameDir, `frame_${String(idx).padStart(4, "0")}.png`);
    inputs.push("-i", frameFile);
    const tSec = (idx / fps).toFixed(2);
    const tag = escapeDrawtext(`t=${tSec}s (f${idx})`);
    filterParts.push(
      `[${i}:v]scale=400:225,drawbox=x=6:y=6:w=138:h=24:color=black@0.62:t=fill,drawtext=${fontOpt}text='${tag}':fontcolor=white:fontsize=14:x=12:y=11[t${i}]`,
    );
    tileLabels.push(`[t${i}]`);
  }

  // 3x2 contact grid (1200x450) with a 40px header banner -> 1200x490
  const safeTitle = escapeDrawtext(titleText);
  const filter = [
    ...filterParts,
    `${tileLabels[0]}${tileLabels[1]}${tileLabels[2]}hstack=inputs=3[row0]`,
    `${tileLabels[3]}${tileLabels[4]}${tileLabels[5]}hstack=inputs=3[row1]`,
    `[row0][row1]vstack=inputs=2[grid]`,
    `[grid]pad=1200:490:0:40:color=#131722,drawtext=${fontOpt}text='${safeTitle}':fontcolor=#f8e9c8:fontsize=20:x=18:y=10[out]`,
  ].join(";");

  runFfmpeg(
    ["-y", ...inputs, "-filter_complex", filter, "-map", "[out]", "-frames:v", "1", outPng],
    `contact strip ${path.basename(outPng)}`,
  );
}

async function captureMode(args) {
  const modeDir = path.join(args.outDir, args.mode);
  ensureDir(modeDir);

  const vite = startViteServer(args.port);
  const baseUrl = `http://127.0.0.1:${args.port}/?vfxLab=1`;
  let browser;
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), `wildreach-showcase-${args.mode}-`));

  try {
    console.log(`[vite] Waiting for ${baseUrl} ...`);
    await waitForServer(baseUrl);
    console.log(`[vite] Ready.`);

    const { chromium } = await loadPlaywright();
    browser = await launchBrowser(chromium);

    const context = await browser.newContext({
      viewport: { width: 800, height: 450 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const pageErrors = [];
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
      console.error(`[pageerror] ${err.message}`);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error" || msg.type() === "warning") {
        console.error(`[console.${msg.type()}] ${msg.text()}`);
      }
    });

    await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.__VFX_LAB__), null, { timeout: 60000 });
    console.log(`[vfxLab] Initialized on ${baseUrl}`);

    const dt = 1 / args.fps;
    const preFrames = Math.max(1, Math.round(args.preIdleSec * args.fps));
    const postFrames = Math.max(1, Math.round(args.postSettleSec * args.fps));
    const maxStrikeFrames = Math.round(4.0 * args.fps);
    const minStrikeFrames = Math.round(0.75 * args.fps);

    const manifest = {
      mode: args.mode,
      capturedAt: new Date().toISOString(),
      fps: args.fps,
      resolution: { width: 800, height: 450 },
      preIdleSec: args.preIdleSec,
      postSettleSec: args.postSettleSec,
      attacks: {},
    };

    for (const kind of args.attacks) {
      const t0 = Date.now();
      const frameDir = args.keepFrames
        ? path.join(modeDir, `${kind}-frames`)
        : path.join(tmpRoot, kind);
      ensureDir(frameDir);

      const spec = await page.evaluate(async (k) => {
        return await window.__VFX_LAB__.prepareMeleeShowcase(k);
      }, kind);

      let frameIdx = 0;
      let nonBlankChecks = [];

      const stepAndCaptureFrame = async (stepDt = 0) => {
        const { dataUrl, lumaMean, lumaStd, active } = await page.evaluate((dtVal) => {
          const lab = window.__VFX_LAB__;
          if (dtVal > 0) {
            lab.stepBy(dtVal);
          }
          const canvas = document.querySelector("#game-canvas");
          const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
          if (gl) gl.finish();
          const url = canvas.toDataURL("image/png");
          // Quick non-blank pixel check on a 40x22 downsampled 2D canvas
          let probe = window.__SHOWCASE_PROBE__;
          if (!probe) {
            probe = document.createElement("canvas");
            probe.width = 40;
            probe.height = 22;
            window.__SHOWCASE_PROBE__ = probe;
          }
          const ctx = probe.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(canvas, 0, 0, 40, 22);
          const data = ctx.getImageData(0, 0, 40, 22).data;
          let sum = 0;
          let sumSq = 0;
          const n = 40 * 22;
          for (let i = 0; i < data.length; i += 4) {
            const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            sum += y;
            sumSq += y * y;
          }
          const mean = sum / n;
          const variance = Math.max(0, sumSq / n - mean * mean);
          return {
            dataUrl: url,
            lumaMean: mean,
            lumaStd: Math.sqrt(variance),
            active: lab.isMeleeShowcaseActive(),
          };
        }, stepDt);

        const base64 = dataUrl.slice("data:image/png;base64,".length);
        const outPath = path.join(frameDir, `frame_${String(frameIdx).padStart(4, "0")}.png`);
        fs.writeFileSync(outPath, Buffer.from(base64, "base64"));
        nonBlankChecks.push({ frameIdx, lumaMean, lumaStd });
        frameIdx++;
        return active;
      };

      // 1) Pre-idle frames
      await stepAndCaptureFrame(0);
      for (let i = 1; i < preFrames; i++) {
        await stepAndCaptureFrame(dt);
      }

      const triggerFrame = frameIdx;

      // 2) Trigger attack & step through full strike duration until inactive
      await page.evaluate((k) => window.__VFX_LAB__.triggerMeleeShowcase(k, 0), kind);

      let strikeFrames = 0;
      while (strikeFrames < maxStrikeFrames) {
        const active = await stepAndCaptureFrame(dt);
        strikeFrames++;
        if (!active && strikeFrames >= minStrikeFrames) {
          break;
        }
      }
      const strikeEndFrame = frameIdx - 1;

      // 3) Post-settle frames
      for (let i = 0; i < postFrames; i++) {
        await stepAndCaptureFrame(dt);
      }

      const totalFrames = frameIdx;
      const totalDurationSec = totalFrames / args.fps;

      // Sanity verify no blank frames
      const badFrames = nonBlankChecks.filter((c) => c.lumaStd < 2.0 || c.lumaMean < 1.0);
      const minStd = Math.min(...nonBlankChecks.map((c) => c.lumaStd));
      const minMean = Math.min(...nonBlankChecks.map((c) => c.lumaMean));
      if (badFrames.length > 0) {
        const sample = badFrames
          .slice(0, 8)
          .map((c) => `f${c.frameIdx}(m=${c.lumaMean.toFixed(1)},s=${c.lumaStd.toFixed(1)})`)
          .join(", ");
        throw new Error(
          `Blank or flat frame detected in ${kind} (${badFrames.length}/${nonBlankChecks.length} bad: ${sample}; minMean=${minMean.toFixed(2)}, minStd=${minStd.toFixed(2)})`,
        );
      }

      // Optional synchronized audio in AFTER mode once SoundEngine.renderShowcaseAudioWav is wired
      let wavPath = null;
      if (args.mode === "after") {
        const wavBase64 = await page.evaluate(
          async ({ k, preSec, durSec }) => {
            const lab = window.__VFX_LAB__;
            if (typeof lab.renderMeleeShowcaseAudioWav === "function") {
              return await lab.renderMeleeShowcaseAudioWav(k, preSec, durSec);
            }
            return null;
          },
          { k: kind, preSec: triggerFrame / args.fps, durSec: totalDurationSec },
        );
        if (wavBase64) {
          wavPath = path.join(frameDir, `${kind}.wav`);
          fs.writeFileSync(wavPath, Buffer.from(wavBase64, "base64"));
        }
      }

      // Encode H.264 MP4
      const mp4Path = path.join(modeDir, `${kind}.mp4`);
      const ffmpegArgs = [
        "-y",
        "-framerate",
        String(args.fps),
        "-i",
        path.join(frameDir, "frame_%04d.png"),
      ];
      if (wavPath) {
        ffmpegArgs.push("-i", wavPath);
      }
      ffmpegArgs.push(
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "18",
        "-preset",
        "medium",
      );
      if (wavPath) {
        ffmpegArgs.push("-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-shortest");
      }
      ffmpegArgs.push("-movflags", "+faststart", mp4Path);
      runFfmpeg(ffmpegArgs, `encode ${args.mode}/${kind}.mp4`);

      // Build 6-frame keyframe contact strip spanning anticipation, launch, impact, follow-through, recovery
      const activeSpan = Math.max(6, strikeEndFrame - triggerFrame);
      const fracs = [0.02, 0.2, 0.38, 0.52, 0.72, 0.98];
      const keyFrames = fracs.map((f) =>
        Math.min(totalFrames - 1, triggerFrame + Math.round(f * activeSpan)),
      );
      // Make first keyframe pre-idle or early windup and last keyframe post-settle
      keyFrames[0] = Math.max(0, triggerFrame - 2);
      keyFrames[5] = Math.min(totalFrames - 1, strikeEndFrame + Math.round(postFrames * 0.6));

      const stripPath = path.join(modeDir, `${kind}-strip.png`);
      const meta = ATTACK_LABELS[kind] ?? {
        label: spec?.label ?? kind,
        pair: `${spec?.caster ?? "?"} vs ${spec?.target ?? "?"}`,
      };
      buildContactStrip(
        frameDir,
        keyFrames,
        totalFrames,
        args.fps,
        `${args.mode.toUpperCase()}  |  ${meta.label}  (${meta.pair})`,
        stripPath,
      );

      const probed = probeVideo(mp4Path);
      if (probed.frames !== totalFrames || probed.width !== 800 || probed.height !== 450) {
        throw new Error(
          `ffprobe mismatch for ${mp4Path}: expected ${totalFrames} frames @ 800x450, got ${probed.frames} @ ${probed.width}x${probed.height}`,
        );
      }
      const audioVol = probed.hasAudio ? measureAudioPeakDb(mp4Path) : { maxDb: null, meanDb: null };

      const elapsedMs = Date.now() - t0;
      manifest.attacks[kind] = {
        kind,
        label: meta.label,
        caster: spec.caster,
        target: spec.target,
        fps: args.fps,
        frames: probed.frames,
        durationSec: Number(probed.duration.toFixed(3)),
        strikeFrames,
        strikeDurationSec: Number((strikeFrames / args.fps).toFixed(3)),
        triggerFrame,
        strikeEndFrame,
        hasAudio: probed.hasAudio,
        audioMaxDb: audioVol.maxDb,
        audioMeanDb: audioVol.meanDb,
        sizeBytes: probed.sizeBytes,
        lumaMinMean: Number(minMean.toFixed(1)),
        lumaMinStd: Number(minStd.toFixed(1)),
        mp4: path.relative(REPO_ROOT, mp4Path),
        strip: path.relative(REPO_ROOT, stripPath),
      };

      const audioTag = probed.hasAudio
        ? `yes(${audioVol.maxDb !== null ? `${audioVol.maxDb.toFixed(1)}dB` : "ok"})`
        : "no ";
      console.log(
        `[${args.mode}] ${kind.padEnd(11)} | ${String(probed.frames).padStart(3)} frames | ${probed.duration
          .toFixed(2)
          .padStart(5)}s (strike ${(strikeFrames / args.fps).toFixed(2)}s) | ${(
          probed.sizeBytes / 1024
        )
          .toFixed(0)
          .padStart(4)} KB | audio=${audioTag.padEnd(12)} | ${(
          elapsedMs / 1000
        ).toFixed(1)}s`,
      );
    }

    const manifestPath = path.join(modeDir, "manifest.json");
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    console.log(`\n[done] Wrote manifest: ${manifestPath}`);

    if (pageErrors.length > 0) {
      throw new Error(`Encountered ${pageErrors.length} page error(s) during capture.`);
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    vite.kill("SIGTERM");
    if (!args.keepFrames) {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }
}

function compareMode(args) {
  const beforeDir = path.join(args.outDir, "before");
  const afterDir = path.join(args.outDir, "after");
  const compareDir = path.join(args.outDir, "compare");
  ensureDir(compareDir);

  const fontOpt = fs.existsSync(FONT_BOLD) ? `fontfile=${FONT_BOLD}:` : "";
  const compareClips = [];

  for (const kind of args.attacks) {
    const beforeMp4 = path.join(beforeDir, `${kind}.mp4`);
    const afterMp4 = path.join(afterDir, `${kind}.mp4`);
    if (!fs.existsSync(beforeMp4) || !fs.existsSync(afterMp4)) {
      throw new Error(
        `Missing input clips for "${kind}". Expected:\n  ${beforeMp4}\n  ${afterMp4}`,
      );
    }

    const bInfo = probeVideo(beforeMp4);
    const aInfo = probeVideo(afterMp4);
    const targetDur = Math.max(bInfo.duration, aInfo.duration);
    const padB = Math.max(0, targetDur - bInfo.duration);
    const padA = Math.max(0, targetDur - aInfo.duration);

    const meta = ATTACK_LABELS[kind] ?? { label: kind, pair: "" };
    const centerTitle = escapeDrawtext(
      meta.pair ? `${meta.label}   (${meta.pair})` : meta.label,
    );

    const vBefore =
      padB > 0.01
        ? `[0:v]fps=${args.fps},tpad=stop_mode=clone:stop_duration=${padB.toFixed(3)},trim=duration=${targetDur.toFixed(3)},setpts=PTS-STARTPTS[vb]`
        : `[0:v]fps=${args.fps},trim=duration=${targetDur.toFixed(3)},setpts=PTS-STARTPTS[vb]`;
    const vAfter =
      padA > 0.01
        ? `[1:v]fps=${args.fps},tpad=stop_mode=clone:stop_duration=${padA.toFixed(3)},trim=duration=${targetDur.toFixed(3)},setpts=PTS-STARTPTS[va]`
        : `[1:v]fps=${args.fps},trim=duration=${targetDur.toFixed(3)},setpts=PTS-STARTPTS[va]`;

    // 1600x450 side-by-side + 56px top title bar => 1600x506 (even dimensions for yuv420p)
    const filterParts = [
      vBefore,
      vAfter,
      `[vb][va]hstack=inputs=2[stacked]`,
      `[stacked]pad=1600:506:0:56:color=#111521,` +
        `drawbox=x=799:y=56:w=2:h=450:color=#ffffff@0.32:t=fill,` +
        `drawbox=x=16:y=12:w=132:h=32:color=#3b3f52@0.95:t=fill,` +
        `drawtext=${fontOpt}text='BEFORE':fontcolor=#e2e8f0:fontsize=20:x=40:y=18,` +
        `drawbox=x=1452:y=12:w=132:h=32:color=#d97706@0.95:t=fill,` +
        `drawtext=${fontOpt}text='AFTER':fontcolor=#fffbeb:fontsize=20:x=1484:y=18,` +
        `drawtext=${fontOpt}text='${centerTitle}':fontcolor=#f8fafc:fontsize=24:x=(w-text_w)/2:y=15[vout]`,
    ];

    const outMp4 = path.join(compareDir, `${kind}-before-after.mp4`);
    const ffmpegArgs = ["-y", "-i", beforeMp4, "-i", afterMp4];

    if (aInfo.hasAudio) {
      filterParts.push(
        `[1:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${targetDur.toFixed(3)},atrim=duration=${targetDur.toFixed(3)}[aout]`,
      );
    } else {
      ffmpegArgs.push(
        "-f",
        "lavfi",
        "-t",
        targetDur.toFixed(3),
        "-i",
        "anullsrc=r=48000:cl=stereo",
      );
      filterParts.push(`[2:a]atrim=duration=${targetDur.toFixed(3)}[aout]`);
    }

    ffmpegArgs.push(
      "-filter_complex",
      filterParts.join(";"),
      "-map",
      "[vout]",
      "-map",
      "[aout]",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "18",
      "-r",
      String(args.fps),
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-ar",
      "48000",
      "-ac",
      "2",
      "-movflags",
      "+faststart",
      outMp4,
    );

    runFfmpeg(ffmpegArgs, `compare ${kind}`);
    const cInfo = probeVideo(outMp4);
    compareClips.push({ kind, path: outMp4, info: cInfo });

    // Also create a stacked BEFORE/AFTER contact strip comparison if both strips exist
    const bStrip = path.join(beforeDir, `${kind}-strip.png`);
    const aStrip = path.join(afterDir, `${kind}-strip.png`);
    if (fs.existsSync(bStrip) && fs.existsSync(aStrip)) {
      const compareStrip = path.join(compareDir, `${kind}-compare-strip.png`);
      runFfmpeg(
        [
          "-y",
          "-i",
          bStrip,
          "-i",
          aStrip,
          "-filter_complex",
          "[0:v][1:v]vstack=inputs=2[out]",
          "-map",
          "[out]",
          "-frames:v",
          "1",
          compareStrip,
        ],
        `compare strip ${kind}`,
      );
    }

    console.log(
      `[compare] ${kind.padEnd(11)} | ${String(cInfo.frames).padStart(3)} frames | ${cInfo.duration
        .toFixed(2)
        .padStart(5)}s | ${cInfo.width}x${cInfo.height} | audio=${aInfo.hasAudio ? "yes" : "silent"} | ${(
        cInfo.sizeBytes / 1024
      )
        .toFixed(0)
        .padStart(4)} KB`,
    );
  }

  // Stitch master showcase reel
  const masterPath = path.join(args.outDir, "wildreach-attacks-showcase.mp4");
  const concatListPath = path.join(compareDir, "_concat_list.txt");
  fs.writeFileSync(
    concatListPath,
    compareClips.map((c) => `file '${c.path.replace(/'/g, "'\\''")}'`).join("\n") + "\n",
  );

  runFfmpeg(
    [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      concatListPath,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "18",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      masterPath,
    ],
    "master reel stitch",
  );
  fs.rmSync(concatListPath, { force: true });

  const masterInfo = probeVideo(masterPath);
  console.log(
    `\n[master] ${path.relative(REPO_ROOT, masterPath)} | ${masterInfo.frames} frames | ${masterInfo.duration.toFixed(2)}s | ${masterInfo.width}x${masterInfo.height} | ${(masterInfo.sizeBytes / 1024 / 1024).toFixed(2)} MB`,
  );
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.mode === "compare") {
    compareMode(args);
  } else {
    await captureMode(args);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
