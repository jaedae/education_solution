import type { TranscriptSegment } from "@/lib/mockData";

/** 비어 있으면 Vite 프록시 `/api` 사용 */
const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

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

/** 영상/오디오 파일 업로드 → Google STT 스크립트 */
export async function transcribeUpload(
  file: File,
  languageCode?: string,
): Promise<TranscribeResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const query =
    languageCode && languageCode.trim()
      ? `?languageCode=${encodeURIComponent(languageCode.trim())}`
      : "";

  const url = `${apiBase}/api/transcribe${query}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error("서버에 연결할 수 없습니다. API 서버가 실행 중인지 확인하세요.");
  }

  let body: ErrorBody & Partial<TranscribeResponse> = {};
  try {
    body = (await response.json()) as ErrorBody & Partial<TranscribeResponse>;
  } catch {
    /* JSON 아님 */
  }

  if (!response.ok) {
    throw new Error(body.error || `요청 실패 (${response.status})`);
  }

  if (!body.ok || !body.videoId) {
    throw new Error(body.error || "스크립트 추출에 실패했습니다.");
  }

  return {
    ok: true,
    videoId: body.videoId,
    originalName: body.originalName ?? file.name,
    transcript: body.transcript ?? "",
    segments: Array.isArray(body.segments) ? body.segments : [],
  };
}
