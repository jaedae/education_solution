import type { TranscriptSegment } from "@/lib/mockData";
import { formatSecondsToTimestamp, parseTimestampToSeconds } from "@/lib/parseTimestamp";

/** 스크립트 화면에서 묶어 보여줄 시간 창(초) — 기본 1분 */
export const TRANSCRIPT_DISPLAY_GROUP_SEC = 60;

export type TranscriptTimeGroup = {
  /** 예: "0:00 – 1:00" */
  rangeLabel: string;
  segments: TranscriptSegment[];
};

/**
 * 시작 시각 기준으로 일정 시간 창마다 스크립트 행을 묶음 (표 구간 헤더용)
 */
export function groupTranscriptSegmentsByTimeWindow(
  segments: TranscriptSegment[],
  windowSec: number = TRANSCRIPT_DISPLAY_GROUP_SEC,
): TranscriptTimeGroup[] {
  if (!segments.length || windowSec <= 0) {
    return [];
  }
  const sorted = [...segments].sort(
    (a, b) => parseTimestampToSeconds(a.start) - parseTimestampToSeconds(b.start),
  );
  const bucketMap = new Map<number, TranscriptSegment[]>();
  for (const seg of sorted) {
    const t = Math.max(0, parseTimestampToSeconds(seg.start));
    const k = Math.floor(t / windowSec);
    if (!bucketMap.has(k)) {
      bucketMap.set(k, []);
    }
    bucketMap.get(k)!.push(seg);
  }
  return [...bucketMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([k, segs]) => {
      const startSec = k * windowSec;
      const endSec = startSec + windowSec;
      return {
        rangeLabel: `${formatSecondsToTimestamp(startSec)} – ${formatSecondsToTimestamp(endSec)}`,
        segments: segs,
      };
    });
}
