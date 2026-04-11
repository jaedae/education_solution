import express from "express";
import cors from "cors";
import routes from "./routes/index.js";
import { EXAMPLES_DIR } from "./paths.js";
import { apiRequestLogger } from "./middleware/apiRequestLogger.js";

export function createApp() {
  const app = express();

  // CORS: 로컬 프론트 및 환경변수 목록
  const origins = (
    process.env.CORS_ORIGINS ??
    "http://localhost:9100,http://127.0.0.1:9100,http://jinayu.duckdns.org:9100,https://jinayu.duckdns.org:9100"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: origins.length ? origins : true,
    }),
  );

  // 퀴즈 생성 시 긴 스크립트(JSON) 수용 — API 로거보다 먼저(parse 후 본문 요약 가능)
  app.use(express.json({ limit: "12mb" }));

  // /api 수신 요청 전부 로그
  app.use(apiRequestLogger());

  /** 예: GET /education_solution/examples/war.mp4 → EXAMPLES_DIR/war.mp4 */
  app.use(
    "/education_solution/examples",
    express.static(EXAMPLES_DIR, {
      setHeaders(res, filePath) {
        if (filePath.endsWith(".mp4")) {
          res.setHeader("Accept-Ranges", "bytes");
        }
      },
    }),
  );

  app.use("/api", routes);

  // 정리되지 않은 경로
  app.use((_req, res) => {
    res.status(404).json({ ok: false, error: "찾을 수 없는 경로입니다." });
  });

  return app;
}
