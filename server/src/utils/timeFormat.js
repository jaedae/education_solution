/** Google protobuf Duration → 초 */
export function durationToSeconds(duration) {
  if (duration == null) {
    return 0;
  }
  const rawSec = duration.seconds;
  const sec =
    typeof rawSec === "bigint"
      ? Number(rawSec)
      : typeof rawSec === "string"
        ? parseInt(rawSec, 10)
        : Number(rawSec ?? 0);
  const nano = Number(duration.nanos ?? 0);
  if (Number.isNaN(sec)) {
    return 0;
  }
  return sec + nano / 1e9;
}

/** 초 → m:ss (표시용) */
export function formatTimeMmSs(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
