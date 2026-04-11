import type { TranscriptSegment } from "@/lib/mockData";
import { getApiBase } from "@/lib/apiBase";

export type TranscribeResponse = {
  ok: true;
  videoId: string;
  originalName: string;
  transcript: string;
  segments: TranscriptSegment[];
};

type ErrorBody = {
  ok?: boolean;
  error?: string;
};

/** 업로드~서버 처리 구간의 UI 단계 (클라이언트·서버 합성) */
export type TranscribeProgressStage = "upload" | "audio_extract" | "script_extract" | "done";

export type TranscribeUploadOptions = {
  languageCode?: string;
  /** 서버 NDJSON `stage` 이벤트 및 완료 시 `done`에서 호출 */
  onStage?: (stage: TranscribeProgressStage) => void;
};

type NdjsonStageEvent = { type: "stage"; stage: "audio_extract" | "script_extract" };
type NdjsonDoneEvent = {
  type: "done";
  ok: true;
  videoId: string;
  originalName?: string;
  transcript?: string;
  segments?: TranscriptSegment[];
};
type NdjsonErrorEvent = { type: "error"; error: string };
type NdjsonEvent = NdjsonStageEvent | NdjsonDoneEvent | NdjsonErrorEvent;

function applyNdjsonLine(
  line: string,
  onStage: TranscribeUploadOptions["onStage"],
  fileNameFallback: string,
): TranscribeResponse | null {
  const trimmed = line.trim();
  if (!trimmed) {
    return null;
  }

  let evt: NdjsonEvent;
  try {
    evt = JSON.parse(trimmed) as NdjsonEvent;
  } catch {
    throw new Error("서버 스트림 형식이 올바르지 않습니다.");
  }

  if (evt.type === "stage") {
    if (evt.stage === "audio_extract") {
      onStage?.("audio_extract");
    } else if (evt.stage === "script_extract") {
      onStage?.("script_extract");
    }
    return null;
  }

  if (evt.type === "error") {
    throw new Error(evt.error || "스크립트 추출에 실패했습니다.");
  }

  if (evt.type === "done" && evt.ok && evt.videoId) {
    onStage?.("done");
    return {
      ok: true,
      videoId: evt.videoId,
      originalName: evt.originalName ?? fileNameFallback,
      transcript: evt.transcript ?? "",
      segments: Array.isArray(evt.segments) ? evt.segments : [],
    };
  }

  return null;
}

async function readTranscribeNdjsonStream(
  response: Response,
  options: TranscribeUploadOptions,
  fileNameFallback: string,
): Promise<TranscribeResponse> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("응답 스트림을 읽을 수 없습니다.");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let result: TranscribeResponse | null = null;
  const { onStage } = options;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const parsed = applyNdjsonLine(line, onStage, fileNameFallback);
      if (parsed) {
        result = parsed;
      }
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    const parsed = applyNdjsonLine(buffer, onStage, fileNameFallback);
    if (parsed) {
      result = parsed;
    }
  }

  if (!result) {
    throw new Error("서버에서 완료 데이터를 받지 못했습니다.");
  }

  return result;
}

/** 영상/오디오 파일 업로드 → Google STT 스크립트 (NDJSON 스트림) */
export async function transcribeUpload(
  file: File,
  options: TranscribeUploadOptions = {},
): Promise<TranscribeResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const { languageCode, onStage } = options;
  const query =
    languageCode && languageCode.trim()
      ? `?languageCode=${encodeURIComponent(languageCode.trim())}`
      : "";

  const url = `${getApiBase()}/api/transcribe${query}`;
  const clientStartedAt = performance.now();
  onStage?.("upload");
  console.log(
    "[transcribe 클라이언트] 요청 시작(스트림)",
    { file: file.name, size: file.size, url },
  );

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      body: formData,
    });
  } catch (networkErr) {
    console.error("[transcribe 클라이언트] fetch 네트워크 오류", networkErr);
    throw new Error("서버에 연결할 수 없습니다. API 서버가 실행 중인지 확인하세요.");
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isNdjson =
    contentType.includes("ndjson") || contentType.includes("x-ndjson");

  if (!response.ok) {
    let errBody: ErrorBody = {};
    try {
      errBody = (await response.json()) as ErrorBody;
    } catch {
      /* JSON 아님 */
    }
    console.warn("[transcribe 클라이언트] HTTP 오류", response.status, errBody);
    throw new Error(errBody.error || `요청 실패 (${response.status})`);
  }

  if (!isNdjson) {
    let body: ErrorBody & Partial<TranscribeResponse> = {};
    try {
      body = (await response.json()) as ErrorBody & Partial<TranscribeResponse>;
    } catch {
      /* JSON 아님 */
    }
    if (!body.ok || !body.videoId) {
      throw new Error(body.error || "스크립트 추출에 실패했습니다.");
    }
    onStage?.("done");
    console.log(
      "[transcribe 클라이언트] 성공(JSON 레거시)",
      body.videoId,
      `전체 ${Math.round(performance.now() - clientStartedAt)}ms`,
    );
    return {
      ok: true,
      videoId: body.videoId,
      originalName: body.originalName ?? file.name,
      transcript: body.transcript ?? "",
      segments: Array.isArray(body.segments) ? body.segments : [],
    };
  }

  const result = await readTranscribeNdjsonStream(response, options, file.name);
  console.log(
    "[transcribe 클라이언트] 성공(NDJSON)",
    result.videoId,
    `전체 ${Math.round(performance.now() - clientStartedAt)}ms`,
  );
  return result;
}


