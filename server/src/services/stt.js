import path from "path";
import { promises as fs } from "fs";
import { SpeechClient } from "@google-cloud/speech";
import { GoogleAuth, UserRefreshClient } from "google-auth-library";
import { durationToSeconds, formatTimeMmSs } from "../utils/timeFormat.js";

let speechClient;

function hasOAuthCredentials() {
  const id = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const refresh = process.env.GOOGLE_OAUTH_REFRESH_TOKEN?.trim();
  return Boolean(id && secret && refresh);
}

function hasServiceAccountPath() {
  return Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim());
}

/**
 * OAuth(설치형 클라이언트 + refresh_token) 또는 서비스 계정/ADC
 */
function createSpeechClient() {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT?.trim() || undefined;

  if (hasOAuthCredentials()) {
    const refreshClient = new UserRefreshClient(
      process.env.GOOGLE_OAUTH_CLIENT_ID.trim(),
      process.env.GOOGLE_OAUTH_CLIENT_SECRET.trim(),
      process.env.GOOGLE_OAUTH_REFRESH_TOKEN.trim(),
    );

    const auth = new GoogleAuth({
      projectId,
      authClient: refreshClient,
    });

    return new SpeechClient({
      projectId,
      auth,
    });
  }

  if (!hasServiceAccountPath()) {
    throw new Error(
      "Google STT 인증이 없습니다. server/.env 에 (1) GOOGLE_OAUTH_CLIENT_ID/SECRET + GOOGLE_OAUTH_REFRESH_TOKEN 를 넣거나, " +
        "(2) GOOGLE_APPLICATION_CREDENTIALS(서비스 계정 JSON 경로)를 설정하세요. " +
        "refresh_token은 `npm run oauth:tokens` 로 발급합니다.",
    );
  }

  return new SpeechClient({
    projectId,
  });
}

function getClient() {
  if (!speechClient) {
    speechClient = createSpeechClient();
  }
  return speechClient;
}

/**
 * @typedef {{ id: string, start: string, end: string, text: string }} TranscriptSegment
 */

/** 확장자에 맞는 STT 인코딩 (추출 파이프라인과 맞춤) */
function sttConfigForAudioPath(audioPath) {
  const ext = path.extname(audioPath).toLowerCase();
  if (ext === ".mp3") {
    return { encoding: "MP3", sampleRateHertz: 16000 };
  }
  return { encoding: "LINEAR16", sampleRateHertz: 16000 };
}

/**
 * WAV 또는 MP3 등 파일 경로 → Google STT longRunning
 * @param {string} audioFilePath
 * @param {object} [options]
 * @param {string} [options.languageCode]
 * @param {string} [options.model]
 * @returns {Promise<{ transcript: string, segments: TranscriptSegment[] }>}
 */
export async function transcribeAudioFile(audioFilePath, options = {}) {
  const languageCode = options.languageCode ?? process.env.STT_LANGUAGE_CODE ?? "ko-KR";
  const model = options.model ?? process.env.STT_MODEL ?? "latest_long";

  const audioBytes = await fs.readFile(audioFilePath);
  const audioContent = audioBytes.toString("base64");

  const { encoding, sampleRateHertz } = sttConfigForAudioPath(audioFilePath);

  const client = getClient();

  const request = {
    audio: { content: audioContent },
    config: {
      encoding,
      sampleRateHertz,
      languageCode,
      enableAutomaticPunctuation: true,
      enableWordTimeOffsets: true,
      model,
    },
  };

  let response;
  try {
    const [operation] = await client.longRunningRecognize(request);
    const [result] = await operation.promise();
    response = result;
  } catch (err) {
    const msg = err?.message ?? String(err);
    throw new Error(`Google Speech-to-Text 호출 실패: ${msg}`);
  }

  const results = response?.results ?? [];
  const segments = [];
  const fullPieces = [];

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const alt = result.alternatives?.[0];
    if (!alt) {
      continue;
    }

    const text = (alt.transcript ?? "").trim();
    if (text) {
      fullPieces.push(text);
    }

    const words = alt.words ?? [];
    let startSec = 0;
    let endSec = 0;
    if (words.length > 0) {
      startSec = durationToSeconds(words[0].startTime);
      endSec = durationToSeconds(words[words.length - 1].endTime);
    }

    segments.push({
      id: String(segments.length + 1),
      start: formatTimeMmSs(startSec),
      end: formatTimeMmSs(endSec),
      text: text || words.map((w) => w.word).join(""),
    });
  }

  const transcript = fullPieces.join(" ").trim() || segments.map((s) => s.text).join(" ");

  return { transcript, segments };
}

/** @deprecated transcribeAudioFile 과 동일 */
export const transcribeWavFile = transcribeAudioFile;
