import type { TranscriptSegment } from "./mockData";
import { CHOSUN_EXAMPLE_VIDEO_ID } from "./mockData";
import {
  getBuiltinExampleStoredTranscript,
  getBuiltinExampleVideoUrl,
} from "./builtinExamples";

export { CHOSUN_EXAMPLE_VIDEO_ID };

const CHOSUN_EXAMPLE_PATH = "/education_solution/examples/chosun.mp4";

export function getChosunExampleVideoUrl(): string {
  return getBuiltinExampleVideoUrl(CHOSUN_EXAMPLE_VIDEO_ID) ?? CHOSUN_EXAMPLE_PATH;
}

/** 업로드 없이 스크립트·퀴즈 화면에 쓰는 샘플 페이로드 */
export function getChosunExampleStoredTranscript(): {
  segments: TranscriptSegment[];
  transcript: string;
  title: string;
} {
  const payload = getBuiltinExampleStoredTranscript(CHOSUN_EXAMPLE_VIDEO_ID);
  if (!payload) {
    throw new Error("조선 예제 스크립트를 불러올 수 없습니다.");
  }
  return payload;
}
