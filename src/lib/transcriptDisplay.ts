/** SentencePiece 등 ▁(U+2581) → 공백, ASCII·전각 _ 는 표시 제거 */
const SENTENCEPIECE_SPACE = /\u2581+/g;
const UNDERSCORE_LIKE = /[\u005F\uFF3F]+/g;

/**
 * STT 토큰 정리 (화면·API 공통, 서버 normalizeSttText 와 동일 규칙)
 */
export function normalizeTranscriptDisplayText(raw: string | undefined | null): string {
  return String(raw ?? "")
    .replace(SENTENCEPIECE_SPACE, " ")
    .replace(UNDERSCORE_LIKE, "")
    .replace(/\s+/g, " ")
    .trim();
}
