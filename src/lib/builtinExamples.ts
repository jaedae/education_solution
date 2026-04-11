import { getMediaApiBaseUrl } from "./apiBase";
import {
  CHOSUN_EXAMPLE_VIDEO_ID,
  WAR_EXAMPLE_VIDEO_ID,
  mockTranscript,
  mockWarTranscript,
  mockQuizQuestions,
  mockWarQuizQuestions,
  type TranscriptSegment,
  type QuizQuestion,
} from "./mockData";

/**
 * 내장 예제 영상: 서버 정적 경로
 * (실파일: 리포지토리 examples/chosun.mp4 · examples/war.mp4 → URL /education_solution/examples/…)
 */
const BUILTIN_EXAMPLE_PATHS: Record<string, string> = {
  [CHOSUN_EXAMPLE_VIDEO_ID]: "/education_solution/examples/chosun.mp4",
  [WAR_EXAMPLE_VIDEO_ID]: "/education_solution/examples/war.mp4",
};

export function isBuiltinExampleVideoId(videoId: string | undefined): boolean {
  return !!videoId && videoId in BUILTIN_EXAMPLE_PATHS;
}

export function getBuiltinExampleVideoUrl(videoId: string | undefined): string | undefined {
  if (!videoId) return undefined;
  const pathSuffix = BUILTIN_EXAMPLE_PATHS[videoId];
  if (!pathSuffix) return undefined;
  const base = getMediaApiBaseUrl();
  return base ? `${base}${pathSuffix}` : pathSuffix;
}

export function getBuiltinExampleStoredTranscript(videoId: string | undefined): {
  segments: TranscriptSegment[];
  transcript: string;
  title: string;
} | null {
  if (videoId === CHOSUN_EXAMPLE_VIDEO_ID) {
    return {
      segments: mockTranscript,
      transcript: mockTranscript.map((s) => s.text).join(" "),
      title: "한국사 - 조선시대의 정치 (샘플)",
    };
  }
  if (videoId === WAR_EXAMPLE_VIDEO_ID) {
    return {
      segments: mockWarTranscript,
      transcript: mockWarTranscript.map((s) => s.text).join(" "),
      title: "2026, 미국과 이란 — 중동 전쟁의 뿌리 (샘플)",
    };
  }
  return null;
}

/** 스크립트 화면 폴백(세션 없을 때) */
export function getDefaultMockTranscriptForVideo(videoId: string | undefined): TranscriptSegment[] {
  if (videoId === WAR_EXAMPLE_VIDEO_ID) return mockWarTranscript;
  return mockTranscript;
}

/** 퀴즈 풀이 화면 등: 라우트에 맞는 샘플 문서 */
export function getDefaultMockQuizQuestionsForVideo(videoId: string | undefined): QuizQuestion[] {
  if (videoId === WAR_EXAMPLE_VIDEO_ID) return mockWarQuizQuestions;
  return mockQuizQuestions;
}
