import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import https from "node:https";
import { createApp } from "./app.js";
import { resolveServerSslOptions } from "./ssl.js";
import { EXAMPLES_DIR } from "./paths.js";

// cwd와 무관하게 server/.env 로드 (루트에서 node server/src/index.js 등 호출 시에도 동일)
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(serverDir, ".env") });

const port = Number(process.env.PORT ?? 9101);
const app = createApp();
const sslOptions = resolveServerSslOptions();

function applyTimeouts(server) {
  const requestTimeoutMs = Number(process.env.REQUEST_TIMEOUT_MS ?? 900000);
  server.timeout = requestTimeoutMs;
  server.keepAliveTimeout = requestTimeoutMs;
}

if (sslOptions) {
  const server = https.createServer(sslOptions, app);
  server.listen(port, "0.0.0.0", () => {
    console.log(`server/ (Express) https://0.0.0.0:${port}`);
    console.log(`  공개 예: https://jinayu.duckdns.org:${port}`);
    console.log(`  GET  /api/health`);
    console.log(`  GET  /education_solution/examples/chosun.mp4 · war.mp4 (예제 MP4)`);
    console.log(`  EXAMPLESDIR ${EXAMPLES_DIR}`);
    console.log(`  POST /api/transcribe (multipart file)`);
  });
  applyTimeouts(server);
} else {
  console.error("❌ SSL 인증서를 찾을 수 없습니다. HTTPS API를 시작할 수 없습니다.");
  console.error("💡 루트 config/ssl.json + Let’s Encrypt, 또는 루트 ssl/private.key · certificate.crt");
  console.error("💡 또는 server/.env 에 DEV_SSL_KEY_PATH / DEV_SSL_CERT_PATH");
  process.exit(1);
}
