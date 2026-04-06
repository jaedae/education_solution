import { mkdir } from "fs/promises";
import { promises as fs } from "fs";
import { spawn } from "child_process";
import path from "path";
import os from "os";
import ffmpegStatic from "ffmpeg-static";

const WORK_SUBDIR = "education-solution-stt";

/**
 * STT용 임시 파일 전용 폴더
 */
export async function getSttWorkDir() {
  const dir = path.join(os.tmpdir(), WORK_SUBDIR);
  await mkdir(dir, { recursive: true });
  return dir;
}

/** Windows에서 ffmpeg 인자용 경로(슬래시) */
function toFfmpegPath(absPath) {
  return path.resolve(absPath).split(path.sep).join("/");
}

function runFfmpeg(ffmpegPath, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { windowsHide: true });
    let stderr = "";
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve(stderr);
        return;
      }
      reject(new Error(stderr.trim() || `ffmpeg 종료 코드 ${code}`));
    });
  });
}

/**
 * ffmpeg -i 만 실행해 스트림 목록 수집 (출력 파일 없음 → 보통 종료코드 1, 정상)
 */
function runFfmpegProbeInfo(ffmpegPath, inputResolved) {
  const inP = toFfmpegPath(inputResolved);
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, ["-hide_banner", "-i", inP], { windowsHide: true });
    let stderr = "";
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (c) => {
      stderr += c;
    });
    child.on("error", reject);
    child.on("close", () => resolve(stderr));
  });
}

/**
 * Stream #0:1(und): Audio: aac ... 형태 파싱
 * @param {string} stderrText
 * @returns {{ index: number, kind: string }[]}
 */
export function parseFfmpegInputStreams(stderrText) {
  const streams = [];
  const re = /Stream #0:(\d+)(?:\[[^\]]*\])?(?:\([^)]*\))?:\s*([^:]+):/g;
  let m;
  while ((m = re.exec(stderrText)) !== null) {
    const idx = parseInt(m[1], 10);
    const kind = m[2].trim().toLowerCase();
    streams.push({ index: idx, kind });
  }
  return streams;
}

/** 비디오·자막·첨부가 아닌 스트림 인덱스 목록 (윈도우 녹음기 등 표기 불일치 대응) */
function listCandidateAudioStreamIndices(streams) {
  const skip = new Set(["video", "subtitle", "attachment"]);
  const seen = new Set();
  const ordered = [];
  const push = (idx) => {
    if (!Number.isInteger(idx) || seen.has(idx)) {
      return;
    }
    seen.add(idx);
    ordered.push(idx);
  };
  for (const s of streams) {
    if (s.kind === "audio") {
      push(s.index);
    }
  }
  for (const s of streams) {
    if (!skip.has(s.kind)) {
      push(s.index);
    }
  }
  return ordered;
}

/** 오디오로 볼 수 있는 스트림 인덱스 (표기 quirks 대응) */
function pickAudioStreamIndex(streams) {
  const ordered = listCandidateAudioStreamIndices(streams);
  return ordered[0];
}

function wavPlanWithMap(inP, wavOut, streamIndex) {
  const withProbe = ["-probesize", "100M", "-analyzeduration", "100M"];
  return [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    ...withProbe,
    "-ignore_unknown",
    "-i",
    inP,
    "-map",
    `0:${streamIndex}`,
    "-ar",
    "16000",
    "-ac",
    "1",
    "-c:a",
    "pcm_s16le",
    "-f",
    "wav",
    wavOut,
  ];
}

function mp3PlanWithMap(inP, mp3Out, streamIndex) {
  return [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-probesize",
    "100M",
    "-analyzeduration",
    "100M",
    "-ignore_unknown",
    "-i",
    inP,
    "-map",
    `0:${streamIndex}`,
    "-ar",
    "16000",
    "-ac",
    "1",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "64k",
    mp3Out,
  ];
}

/**
 * WAV(또는 MP3) 생성 시도 인자 목록 생성
 * @param {string} inP
 * @param {string} wavOut
 * @param {string} mp3Out
 * @param {{ index: number, kind: string }[]} streams
 */
function buildWavAttemptPlans(inP, wavOut, mp3Out, streams) {
  const explicitIndex = pickAudioStreamIndex(streams);
  const candidateIndices = listCandidateAudioStreamIndices(streams);
  const withProbe = ["-probesize", "100M", "-analyzeduration", "100M"];

  const plans = [
    /* 1) 자동: 비디오 제거 후 오디오 선택은 ffmpeg에 맡김 (윈도우 녹음기·단일 오디오 MP4) */
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-ignore_unknown",
      "-i",
      inP,
      "-vn",
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      wavOut,
    ],
    /* 2) 긴 분석 + 동일 */
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      ...withProbe,
      "-ignore_unknown",
      "-i",
      inP,
      "-vn",
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      wavOut,
    ],
    /* 3) 비디오 스트림만 제외(앨범아트 mjpeg 등), 오디오는 남김 */
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      ...withProbe,
      "-ignore_unknown",
      "-i",
      inP,
      "-map",
      "0",
      "-map",
      "-0:v",
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      wavOut,
    ],
  ];

  for (const idx of candidateIndices) {
    plans.push(wavPlanWithMap(inP, wavOut, idx));
  }

  /* 표준 “첫 오디오 트랙” (일부 파일에서만 유효) */
  plans.push(
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      ...withProbe,
      "-i",
      inP,
      "-map",
      "0:a:0",
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      wavOut,
    ],
  );

  const mp3Plans = buildMp3AttemptPlans(inP, mp3Out, explicitIndex, candidateIndices);
  return { wavPlans: plans, mp3Plans };
}

function buildMp3AttemptPlans(inP, mp3Out, explicitIndex, candidateIndices) {
  const plans = [];
  const seen = new Set();

  const pushPlan = (args) => {
    const key = JSON.stringify(args);
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    plans.push(args);
  };

  for (const idx of candidateIndices) {
    pushPlan(mp3PlanWithMap(inP, mp3Out, idx));
  }
  if (explicitIndex !== undefined && Number.isInteger(explicitIndex)) {
    pushPlan(buildMp3Args(inP, mp3Out, explicitIndex));
  }
  pushPlan(buildMp3Args(inP, mp3Out, undefined));
  return plans;
}

function buildMp3Args(inP, mp3Out, explicitIndex) {
  const base = [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-probesize",
    "100M",
    "-analyzeduration",
    "100M",
    "-ignore_unknown",
    "-i",
    inP,
    "-vn",
    "-ar",
    "16000",
    "-ac",
    "1",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "64k",
    mp3Out,
  ];

  if (explicitIndex !== undefined && Number.isInteger(explicitIndex)) {
    return [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-probesize",
      "100M",
      "-analyzeduration",
      "100M",
      "-ignore_unknown",
      "-i",
      inP,
      "-map",
      `0:${explicitIndex}`,
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "64k",
      mp3Out,
    ];
  }

  return base;
}

/**
 * 비디오만 빼고 스트림 copy → 중간 파일 후 WAV (메타데이터만 비디오인 경우)
 */
async function tryCopyThenTranscode(ffmpegPath, inP, wavAbs, wavOut, outputBaseWithoutExt) {
  const rawPath = path.resolve(`${outputBaseWithoutExt}-mux.m4a`);
  const rawOut = toFfmpegPath(rawPath);
  try {
    await runFfmpeg(ffmpegPath, [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-probesize",
      "100M",
      "-analyzeduration",
      "100M",
      "-ignore_unknown",
      "-i",
      inP,
      "-map",
      "0",
      "-map",
      "-0:v",
      "-c",
      "copy",
      rawOut,
    ]);
    await runFfmpeg(ffmpegPath, [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      rawOut,
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      wavOut,
    ]);
    await fs.unlink(rawPath).catch(() => {});
    return wavAbs;
  } catch {
    await fs.unlink(rawPath).catch(() => {});
    await fs.unlink(wavAbs).catch(() => {});
    throw new Error("copy-then-transcode 실패");
  }
}

/**
 * 영상/오디오 → 16kHz mono (WAV 우선, 실패 시 MP3)
 */
export async function extractAudioForStt(inputPath, outputBaseWithoutExt) {
  const ffmpegPath = ffmpegStatic;
  if (!ffmpegPath) {
    throw new Error(
      "ffmpeg 바이너리를 찾을 수 없습니다. server에서 npm install 을 다시 실행하세요.",
    );
  }

  const inResolved = path.resolve(inputPath);
  const inP = toFfmpegPath(inResolved);

  const wavAbs = path.resolve(`${outputBaseWithoutExt}.wav`);
  const mp3Abs = path.resolve(`${outputBaseWithoutExt}.mp3`);
  const wavOut = toFfmpegPath(wavAbs);
  const mp3Out = toFfmpegPath(mp3Abs);

  let probeText = "";
  let streams = [];
  try {
    probeText = await runFfmpegProbeInfo(ffmpegPath, inResolved);
    streams = parseFfmpegInputStreams(probeText);
  } catch {
    streams = [];
  }

  const { wavPlans, mp3Plans } = buildWavAttemptPlans(inP, wavOut, mp3Out, streams);

  let lastErr = "";
  for (const args of wavPlans) {
    try {
      await runFfmpeg(ffmpegPath, args);
      return wavAbs;
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
      await fs.unlink(wavAbs).catch(() => {});
    }
  }

  try {
    return await tryCopyThenTranscode(ffmpegPath, inP, wavAbs, wavOut, outputBaseWithoutExt);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    lastErr = `${lastErr.slice(0, 400)} | copy2단계: ${msg}`;
  }

  let lastMp3Err = "";
  for (const mp3Args of mp3Plans) {
    try {
      await runFfmpeg(ffmpegPath, mp3Args);
      return mp3Abs;
    } catch (e) {
      lastMp3Err = e instanceof Error ? e.message : String(e);
      await fs.unlink(mp3Abs).catch(() => {});
    }
  }

  const probeHint = probeText.includes("Stream #0")
    ? ""
    : " (입력 파일을 ffmpeg가 읽지 못했을 수 있습니다.)";
  throw new Error(
    "이 파일에서 ffmpeg가 오디오 스트림을 찾지 못했습니다. 윈도우 녹음기라면 “다른 이름으로 저장”으로 M4A/AAC로 내보낸 뒤 다시 시도해 보세요." +
      probeHint +
      ` 상세: ${lastErr.slice(0, 450)} | MP3: ${lastMp3Err.slice(0, 250)}`,
  );
}

export async function safeUnlink(filePath) {
  if (!filePath) {
    return;
  }
  try {
    await fs.unlink(filePath);
  } catch {
    /* ok */
  }
}

export async function safeRmDir(dirPath) {
  if (!dirPath) {
    return;
  }
  try {
    await fs.rm(dirPath, { recursive: true, force: true });
  } catch {
    /* ok */
  }
}
