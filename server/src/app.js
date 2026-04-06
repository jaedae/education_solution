import express from "express";
import cors from "cors";
import routes from "./routes/index.js";

export function createApp() {
  const app = express();

  // CORS: 로컬 프론트 및 환경변수 목록
  const origins = (
    process.env.CORS_ORIGINS ?? "http://localhost:8080,http://127.0.0.1:8080"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: origins.length ? origins : true,
    }),
  );

  app.use(express.json({ limit: "2mb" }));

  app.use("/api", routes);

  // 정리되지 않은 경로
  app.use((_req, res) => {
    res.status(404).json({ ok: false, error: "찾을 수 없는 경로입니다." });
  });

  return app;
}
