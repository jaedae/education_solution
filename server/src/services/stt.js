import path from "path";
import { promises as fs } from "fs";
import { SpeechClient } from "@google-cloud/speech";
import { GoogleAuth, UserRefreshClient } from "google-auth-library";
import { durationToSeconds, formatTimeMmSs } from "../utils/timeFormat.js";
import { prepareInlineSttSources } from "./audioExtract.js";

let speechClient;

/** .env 에서 따옴표로 감싼 값 제거 */
function normalizeEnvToken(raw) {
  let s = (raw ?? "").trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/**
 * 브라우저 주소창의 일회용 code= 값(보통 4/0으로 시작) — refresh_token 이 아님
 */
function looksLikeAuthorizationCode(value) {
  return /^4\/0[A-Za-z0-9_-]/.test(value);
}

function readOAuthTriplet() {
  const id = normalizeEnvToken(process.env.GOOGLE_OAUTH_CLIENT_ID);
  const secret = normalizeEnvToken(process.env.GOOGLE_OAUTH_CLIENT_SECRET);
  const refresh = normalizeEnvToken(process.env.GOOGLE_OAUTH_REFRESH_TOKEN);
  return { id, secret, refresh };
}

function hasServiceAccountPath() {
  return Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim());
}

/**
 * OAuth(설치형 클라이언트 + refresh_token) 또는 서비스 계정/ADC
 */
function createSpeechClient() {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT?.trim() || undefined;
  const { id, secret, refresh } = readOAuthTriplet();

  if (id && secret && refresh) {
    if (looksLikeAuthorizationCode(refresh)) {
      throw new Error(
        "GOOGLE_OAUTH_REFRESH_TOKEN 에 로그인 뒤 주소창의 일회용 code(4/0…)를 넣었습니다. 이 값은 refresh_token 이 아닙니다. " +
          "비우고 `https://127.0.0.1:9101/api/oauth/google/start` 로 다시 로그인하면 .env 에 올바른 refresh_token 이 저장됩니다.",
      );
    }

    const refreshClient = new UserRefreshClient(id, secret, refresh);

    const auth = new GoogleAuth({
      projectId,
      authClient: refreshClient,
    });

    return new SpeechClient({
      projectId,
      auth,
    });
  }

  if (hasServiceAccountPath()) {
    return new SpeechClient({
      projectId,
    });
  }

  if (id && secret && !refresh) {
    throw new Error(
      "GOOGLE_OAUTH_REFRESH_TOKEN 이 비어 있습니다. 브라우저에서 `https://127.0.0.1:9101/api/oauth/google/start` 를 열어 로그인하거나, " +
        "`cd server` 후 `npm run oauth:tokens` 로 code 를 교환하세요. GCP 리다이렉트 URI 는 .env 의 GOOGLE_OAUTH_REDIRECT_URI 와 같아야 합니다.",
    );
  }

  throw new Error(
    "Google STT 인증이 없습니다. server/.env 에 (1) GOOGLE_OAUTH_CLIENT_ID / SECRET + GOOGLE_OAUTH_REFRESH_TOKEN 을 넣거나, " +
      "(2) GOOGLE_APPLICATION_CREDENTIALS (서비스 계정 JSON 경로)를 설정하세요.",
  );
}

function getClient() {
  if (!speechClient) {
    speechClient = createSpeechClient();
  }
  return speechClient;
}

/** OAuth 콜백에서 refresh_token 저장 후 캐시 무효화 */
export function resetSpeechClient() {
  speechClient = undefined;
}

/**
 * @typedef {{ id: string, start: string, end: string, text: string }} TranscriptSegment
 */

/**
 * STT 토큰 정리: SentencePiece 공백(▁)·일반 공백 정리, ASCII/전각 _ 는 붙는 노이즈로 제거
 */
function normalizeSttText(s) {
  if (typeof s !== "string") {
    return "";
  }
  return s
    .replace(/\u2581+/g, " ")
    .replace(/[\u005F\uFF3F]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 구두점·한국어 종결 패턴으로 문장 끝 판별 (enableAutomaticPunctuation 기준)
 */
function textEndsSentenceBoundary(normalizedText) {
  const t = normalizedText.trimEnd();
  if (!t) {
    return false;
  }
  if (/[.!?．。！？…]+["'」』)\]]*\s*$/.test(t)) {
    return true;
  }
  // 구두점이 빠진 STT 대비 (짧은 조각은 제외)
  if (
    t.length >= 6 &&
    /(습니다|였습니다|했습니다|였죠|했죠|입니다|까요|세요|하세요|봅니다|네요|어요|아요|군요|예요)\s*$/.test(t)
  ) {
    return true;
  }
  return false;
}

/**
 * 단어 타임스탬프로 구간 생성: 우선 문장 끝에서 자름, 장시간 무구두점이면 STT_SEGMENT_MAX_SEC 에서 강제 분할
 * @param {Array<{ word?: string, startTime?: object, endTime?: object }>} words
 * @param {number} offsetSec 청크 시작 시각(전체 타임라인 기준 초)
 * @param {number} startId 다음 세그먼트 id
 * @returns {{ segments: TranscriptSegment[], nextId: number }}
 */
function buildShortSegmentsFromWords(words, offsetSec, startId) {
  const rawMax = Number(process.env.STT_SEGMENT_MAX_SEC ?? 90);
  const maxHardSec = Number.isFinite(rawMax) ? Math.max(15, Math.min(180, rawMax)) : 90;

  /** @type {TranscriptSegment[]} */
  const segments = [];
  let nextId = startId;

  if (!words || words.length === 0) {
    return { segments, nextId };
  }

  const n = words.length;
  let i = 0;

  while (i < n) {
    const startAbs = durationToSeconds(words[i].startTime) + offsetSec;
    let lastSentenceIdx = -1;
    let jMax = i;

    for (let j = i; j < n; j++) {
      const endAbs = durationToSeconds(words[j].endTime) + offsetSec;
      if (endAbs - startAbs > maxHardSec) {
        break;
      }
      jMax = j;
      const piece = words
        .slice(i, j + 1)
        .map((w) => (typeof w.word === "string" ? w.word : ""))
        .join("");
      if (textEndsSentenceBoundary(normalizeSttText(piece))) {
        lastSentenceIdx = j;
      }
    }

    const endIdx = lastSentenceIdx >= i ? lastSentenceIdx : jMax;
    const bucket = words.slice(i, endIdx + 1);
    const line = normalizeSttText(
      bucket.map((w) => (typeof w.word === "string" ? w.word : "")).join(""),
    );
    const endAbs = durationToSeconds(words[endIdx].endTime) + offsetSec;

    if (line) {
      segments.push({
        id: String(nextId++),
        start: formatTimeMmSs(startAbs),
        end: formatTimeMmSs(endAbs),
        text: line,
      });
    }

    i = endIdx + 1;
  }

  return { segments, nextId };
}

/** 확장자에 맞는 STT 인코딩 (추출 파이프라인과 맞춤) */
function sttConfigForAudioPath(audioPath) {
  const ext = path.extname(audioPath).toLowerCase();
  if (ext === ".mp3") {
    return { encoding: "MP3", sampleRateHertz: 16000 };
  }
  return { encoding: "LINEAR16", sampleRateHertz: 16000 };
}

/**
 * 문장 단위 후처리에 필요한 구두점 품질을 위해 STT에 컨텍스트 요청·설명 (문장 경계 타임스탬프는 API에 직접 없음)
 * @param {object} [opts]
 * @param {string} [opts.originalMimeType] 예: video/mp4
 * @param {boolean} [opts.isVideoSource] 원본이 영상이면 VIDEO, 아니면 AUDIO
 */
function buildRecognitionMetadataForSentenceFriendlyStt(opts = {}) {
  const originalMimeType =
    typeof opts.originalMimeType === "string" && opts.originalMimeType.trim()
      ? opts.originalMimeType.trim()
      : undefined;
  const originalMediaType = opts.isVideoSource ? "VIDEO" : "AUDIO";
  return {
    interactionType: "PRESENTATION",
    originalMediaType,
    ...(originalMimeType ? { originalMimeType } : {}),
  };
}

/**
 * 단일 로컬 파일 → longRunning (인라인, 10MB 이하 전제)
 */
async function longRunningRecognizeOneFile(client, audioFilePath, options) {
  const languageCode = options.languageCode ?? process.env.STT_LANGUAGE_CODE ?? "ko-KR";
  const model = options.model ?? process.env.STT_MODEL ?? "latest_long";

  const audioBytes = await fs.readFile(audioFilePath);
  const audioContent = audioBytes.toString("base64");

  const { encoding, sampleRateHertz } = sttConfigForAudioPath(audioFilePath);

  const inferredVideo =
    typeof options.isVideoSource === "boolean"
      ? options.isVideoSource
      : !String(options.originalMimeType || "")
          .toLowerCase()
          .startsWith("audio/");

  const metadataFromOptions =
    options.recognitionMetadata && typeof options.recognitionMetadata === "object"
      ? options.recognitionMetadata
      : buildRecognitionMetadataForSentenceFriendlyStt({
          originalMimeType: options.originalMimeType,
          isVideoSource: inferredVideo,
        });

  const request = {
    audio: { content: audioContent },
    config: {
      encoding,
      sampleRateHertz,
      languageCode,
      /** 구두점 삽입 요청 — 문장 경계 검출의 입력 신호 */
      enableAutomaticPunctuation: true,
      /** 문장별 시각은 단어 오프셋으로 서버에서 조합 */
      enableWordTimeOffsets: true,
      model,
      metadata: metadataFromOptions,
    },
  };

  const submitStartedAt = Date.now();
  console.log(
    `[외부API] Google Speech longRunningRecognize 제출 encoding=${encoding} lang=${languageCode} model=${model} metadata=${JSON.stringify(metadataFromOptions)} audioB64chars=${audioContent.length}`,
  );
  const [operation] = await client.longRunningRecognize(request);
  console.log(`[STT] longRunning 제출 완료 (${Date.now() - submitStartedAt}ms) encoding=${encoding}`);
  const waitStartedAt = Date.now();
  const [result] = await operation.promise();
  console.log(`[STT] longRunning 결과 대기 종료 (${Date.now() - waitStartedAt}ms)`);
  return result;
}

/**
 * WAV 또는 MP3 등 파일 경로 → Google STT longRunning
 * @param {string} audioFilePath
 * @param {object} [options]
 * @param {string} [options.languageCode]
 * @param {string} [options.model]
 * @param {string} [options.originalMimeType] 업로드 MIME (metadata.originalMimeType)
 * @param {boolean} [options.isVideoSource] false 이면 원본 오디오만으로 간주해 metadata.originalMediaType= AUDIO
 * @param {object} [options.recognitionMetadata] Google RecognitionMetadata 전체 덮어쓰기(옵션)
 * @returns {Promise<{ transcript: string, segments: TranscriptSegment[] }>}
 */
export async function transcribeAudioFile(audioFilePath, options = {}) {
  const workDir = path.dirname(path.resolve(audioFilePath));

  let paths;
  let offsetsSec;
  try {
    const prep = await prepareInlineSttSources(audioFilePath, workDir);
    paths = prep.paths;
    offsetsSec = prep.offsetsSec;
  } catch (prepErr) {
    const m = prepErr instanceof Error ? prepErr.message : String(prepErr);
    throw new Error(`STT용 오디오 준비 실패: ${m}`);
  }

  const client = getClient();
  const allSegments = [];
  const fullPieces = [];
  let nextId = 1;

  console.log(`[STT] 인라인 청크 ${paths.length}개 처리 예정 workDir=${workDir}`);

  for (let ci = 0; ci < paths.length; ci++) {
    const chunkPath = paths[ci];
    const offsetSec = offsetsSec[ci] ?? 0;
    const chunkStartedAt = Date.now();
    console.log(
      `[STT] 청크 ${ci + 1}/${paths.length} 시작 file=${path.basename(chunkPath)} offsetSec=${offsetSec}`,
    );

    let response;
    try {
      response = await longRunningRecognizeOneFile(client, chunkPath, options);
    } catch (err) {
      const msg = err?.message ?? String(err);
      let hint = "";
      if (/invalid_grant/i.test(msg)) {
        hint =
          " (OAuth invalid_grant: refresh_token 이 만료·취소되었거나, CLIENT_ID/SECRET 과 짝이 안 맞습니다. " +
          "GOOGLE_OAUTH_REFRESH_TOKEN 을 지우고 /api/oauth/google/start 로 재발급하세요. 주소창 code 는 넣지 마세요.)";
      }
      if (/exceeds the limit:\s*10485760|INVALID_ARGUMENT.*10485760|payload size exceeds/i.test(msg)) {
        hint =
          " (인라인 요청 10MB 제한: 청크 분할·재압축 후에도 초과했습니다. 더 짧은 구간으로 나누거나 품질을 낮춰 주세요.)";
      }
      throw new Error(`Google Speech-to-Text 호출 실패: ${msg}${hint}`);
    }

    const results = response?.results ?? [];
    const chunkPieces = [];

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const alt = result.alternatives?.[0];
      if (!alt) {
        continue;
      }

      const text = (alt.transcript ?? "").trim();
      const textClean = normalizeSttText(text);
      if (textClean) {
        chunkPieces.push(textClean);
        fullPieces.push(textClean);
      }

      const words = alt.words ?? [];
      if (words.length > 0) {
        const built = buildShortSegmentsFromWords(words, offsetSec, nextId);
        allSegments.push(...built.segments);
        nextId = built.nextId;
        continue;
      }

      if (!textClean) {
        continue;
      }

      allSegments.push({
        id: String(nextId++),
        start: formatTimeMmSs(offsetSec),
        end: formatTimeMmSs(offsetSec),
        text: textClean,
      });
    }

    if (chunkPieces.length === 0 && results.length === 0) {
      /* 빈 청크 — 무시 */
    }

    console.log(`[STT] 청크 ${ci + 1}/${paths.length} 끝 (${Date.now() - chunkStartedAt}ms)`);
  }

  const transcript = normalizeSttText(
    fullPieces.join(" ").trim() || allSegments.map((s) => s.text).join(" "),
  );

  return { transcript, segments: allSegments };
}

/** @deprecated transcribeAudioFile 과 동일 */
export const transcribeWavFile = transcribeAudioFile;
