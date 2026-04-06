/**
 * OAuth 설치형 클라이언트로 refresh_token 발급 (1회)
 * GCP 콘솔 리다이렉트 URI에 http://localhost 가 등록되어 있어야 함.
 */
import "dotenv/config";
import { createInterface } from "readline/promises";
import { stdin as input, stdout as output } from "process";
import { OAuth2Client } from "google-auth-library";

const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim() || "http://localhost";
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

console.log("\n1) 아래 URL을 브라우저에서 엽니다.\n");
console.log(url);
console.log(
  "\n2) 로그인 후 주소창이 http://localhost?code=... 또는 거부 시 연결 거부로 보일 수 있습니다.\n" +
    "   주소창의 전체 URL 또는 `code=` 뒤의 코드만 복사합니다.\n",
);

const rl = createInterface({ input, output });
const pasted = await rl.question("인증 코드(또는 전체 redirect URL)를 붙여넣기: ");
await rl.close();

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
  console.log("\n아래 한 줄을 server/.env 의 GOOGLE_OAUTH_REFRESH_TOKEN 에 넣으세요:\n");
  console.log(`GOOGLE_OAUTH_REFRESH_TOKEN=${tokens.refresh_token}\n`);
} catch (e) {
  console.error("\n토큰 교환 실패:", e?.message ?? e);
  process.exit(1);
}
