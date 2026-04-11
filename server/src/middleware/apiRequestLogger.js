/**
 * /api 로 들어오는 모든 요청 로그 (본문 요약은 JSON 파싱 이후 미들웨어에서만 의미 있음)
 */
export function apiRequestLogger() {
  return function apiRequestLoggerMiddleware(req, res, next) {
    if (!req.originalUrl.startsWith("/api")) {
      next();
      return;
    }

    const startedAtMs = Date.now();
    let didLog = false;

    const maxUrlLen = 900;
    const rawUrl = req.originalUrl;
    const safeUrl = rawUrl.length > maxUrlLen ? `${rawUrl.slice(0, maxUrlLen)}…` : rawUrl;

    const xff = req.headers["x-forwarded-for"];
    const clientIp =
      (typeof xff === "string" ? xff.split(",")[0].trim() : Array.isArray(xff) ? xff[0] : null) ??
      req.socket?.remoteAddress ??
      "-";

    const contentType = req.get("content-type") ?? "-";
    const contentLength = req.get("content-length") ?? "-";

    /** 민감·대용량 필드는 길이만 */
    let bodySummary = "";
    if (req.method !== "GET" && req.method !== "HEAD") {
      if (String(contentType).includes("multipart/form-data")) {
        bodySummary = " body=multipart";
      } else if (req.body != null && typeof req.body === "object" && !Array.isArray(req.body)) {
        const parts = [];
        const tr = req.body.transcript;
        if (typeof tr === "string") parts.push(`transcriptLen=${tr.length}`);
        const segs = req.body.segments;
        if (Array.isArray(segs)) parts.push(`segments=${segs.length}`);
        if (req.body.count != null) parts.push(`count=${req.body.count}`);
        if (req.body.difficulty != null) parts.push(`difficulty=${String(req.body.difficulty)}`);
        if (req.body.shuffleQuestions != null) parts.push(`shuffleQ=${req.body.shuffleQuestions}`);
        if (req.body.shuffleOptions != null) parts.push(`shuffleOpt=${req.body.shuffleOptions}`);
        if (req.body.languageCode != null) parts.push(`lang=${String(req.body.languageCode)}`);
        if (parts.length) bodySummary = ` body{${parts.join(" ")}}`;
        else {
          const keys = Object.keys(req.body);
          const head = keys.slice(0, 14).join(",");
          bodySummary = ` body{keys=${head}${keys.length > 14 ? "…" : ""}}`;
        }
      }
    }

    const writeLine = (suffix = "") => {
      if (didLog) return;
      didLog = true;
      const elapsedMs = Date.now() - startedAtMs;
      const code = res.statusCode > 0 ? res.statusCode : "-";
      console.log(
        `[API] ${req.method} ${safeUrl} ip=${clientIp} ct=${contentType} cl=${contentLength}${bodySummary} → ${code} ${elapsedMs}ms${suffix}`,
      );
    };

    res.on("finish", () => writeLine(""));
    res.on("close", () => {
      if (!res.writableEnded) writeLine(" (aborted)");
    });

    next();
  };
}
