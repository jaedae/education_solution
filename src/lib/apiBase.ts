/** API 서버 베이스 URL (끝 슬래시 없음) — fetch(업로드 등)용 */
export function getApiBase(): string {
  const defaultBase = "https://jinayu.duckdns.org:9101";
  return (import.meta.env.VITE_API_BASE_URL ?? defaultBase).replace(/\/$/, "");
}

/**
 * `<video src>` 등 미디어 URL용.
 * 로컬 Vite는 `/api` 프록시와 동일 출처이므로 상대 경로를 쓰면 재생이 안정적입니다.
 */
export function getMediaApiBaseUrl(): string {
  const explicit = import.meta.env.VITE_API_BASE_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/$/, "");
  }
  if (import.meta.env.DEV) {
    return "";
  }
  return getApiBase();
}
