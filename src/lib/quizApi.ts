import type { QuizQuestion, TranscriptSegment } from "@/lib/mockData";
import { normalizeTranscriptDisplayText } from "@/lib/transcriptDisplay";

const defaultApiBase = "https://jinayu.duckdns.org:9101";
const apiBase = (import.meta.env.VITE_API_BASE_URL ?? defaultApiBase).replace(/\/$/, "");

export type GenerateQuizParams = {
  transcript?: string;
  segments?: TranscriptSegment[];
  difficulty: string;
  count: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
};

type GenerateResponse = {
  ok: true;
  questions: QuizQuestion[];
};

type ErrorBody = {
  ok?: boolean;
  error?: string;
};

/** 스크립트 기반 Gemini 퀴즈 생성 */
export async function generateQuizFromTranscript(params: GenerateQuizParams): Promise<QuizQuestion[]> {
  const url = `${apiBase}/api/quiz/generate`;
  const payload: GenerateQuizParams = {
    ...params,
    transcript: normalizeTranscriptDisplayText(params.transcript ?? ""),
    segments: params.segments?.map((s) => ({
      ...s,
      text: normalizeTranscriptDisplayText(s.text),
    })),
  };
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("퀴즈 API에 연결할 수 없습니다.");
  }

  let body: ErrorBody & Partial<GenerateResponse> = {};
  try {
    body = (await response.json()) as ErrorBody & Partial<GenerateResponse>;
  } catch {
    /* JSON 아님 */
  }

  if (!response.ok) {
    throw new Error(body.error || `퀴즈 생성 실패 (${response.status})`);
  }

  if (!body.ok || !Array.isArray(body.questions)) {
    throw new Error(body.error || "문제 목록을 받지 못했습니다.");
  }

  return body.questions;
}
