/**
 * OAuth 설치형 클라이언트로 refresh_token 발급
 * - 권장: 서버 실행 후 브라우저에서 GET /api/oauth/google/start → 자동으로 .env 저장
 * - 이 스크립트: 수동으로 code 붙여넣기 (리다이렉트 URI 가 브라우저만 열 때 사용)
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createInterface } from "readline/promises";
import { stdin as input, stdout as output } from "process";
import { OAuth2Client } from "google-auth-library";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(serverDir, ".env") });

const defaultRedirect = "https://jinayu.duckdns.org:9101/api/oauth/google/callback";
const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim() || defaultRedirect;
const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();

if (!clientId || !clientSecret) {
  console.error("server/.env 에 GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET 을 설정하세요.");
  process.exit(1);
}

const SCOPES = ["https://www.googleapis.com/auth/cloud-platform"];

const client = new OAuth2Client(clientId, clientSecret, redirectUri);

const url = client.generateAuthUrl({
  access_type: "offline",
  scope: SCOPES,
  prompt: "consent",
});

console.log("\n권장: API 서버를 띄운 뒤 브라우저에서 다음 주소를 엽니다.\n");
console.log(`  https://127.0.0.1:9101/api/oauth/google/start\n`);
console.log("(또는 아래 Google URL을 직접 열고, 리다이렉트는 수동으로 code 복사)\n");
console.log(url);
console.log(
  "\nGOOGLE_OAUTH_REDIRECT_URI 는 GCP 콘솔「승인된 리다이렉트 URI」와 글자 하나까지 같아야 합니다.\n" +
    `현재 .env 값: ${redirectUri}\n`,
);

const rl = createInterface({ input, output });
const pasted = await rl.question("인증 코드(또는 전체 redirect URL, 비우면 종료): ");
await rl.close();

if (!pasted.trim()) {
  process.exit(0);
}

let code = pasted.trim();
const fromUrl = code.match(/[?&]code=([^&]+)/);
if (fromUrl) {
  code = decodeURIComponent(fromUrl[1]);
}

try {
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token) {
    console.error(
      "\nrefresh_token이 없습니다. prompt=consent 로 다시 시도했는지, 브라우저에서 동일 Google 계정으로 이미 허용한 경우\n" +
        "GCP 동의 화면에서 테스트 사용자에 본인을 추가했는지 확인하세요.\n",
    );
    process.exit(1);
  }
  console.log("\n아래 한 줄을 server/.env 의 GOOGLE_OAUTH_REFRESH_TOKEN 에 넣거나, /api/oauth/google/start 로 자동 저장하세요:\n");
  console.log(`GOOGLE_OAUTH_REFRESH_TOKEN=${tokens.refresh_token}\n`);
} catch (e) {
  console.error("\n토큰 교환 실패:", e?.message ?? e);
  process.exit(1);
}
