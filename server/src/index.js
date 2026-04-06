import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createApp } from "./app.js";

// cwd와 무관하게 server/.env 로드 (루트에서 node server/src/index.js 등 호출 시에도 동일)
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(serverDir, ".env") });

const port = Number(process.env.PORT ?? 3001);
const app = createApp();

const server = app.listen(port, () => {
  console.log(`server/ (Express) http://localhost:${port}`);
  console.log(`  GET  /api/health`);
  console.log(`  POST /api/transcribe (multipart file)`);
});

// 긴 음성 STT 대기 시간 허용 (기본 2분 초과 방지)
const requestTimeoutMs = Number(process.env.REQUEST_TIMEOUT_MS ?? 900000);
server.timeout = requestTimeoutMs;
server.keepAliveTimeout = requestTimeoutMs;
