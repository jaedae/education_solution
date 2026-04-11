import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * 브라우저 로컬 타임존 기준 YYYY-MM-DD (처리 완료일 기록·표시용)
 * @param ms 기본값: 현재 시각(오늘)
 */
export function formatLocalDateYmd(ms: number = Date.now()): string {
  if (!Number.isFinite(ms)) {
    return "";
  }
  try {
    const d = new Date(ms);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  } catch {
    return "";
  }
}
