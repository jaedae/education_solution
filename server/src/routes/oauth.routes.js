import { Router } from "express";
import { OAuth2Client } from "google-auth-library";
import { upsertEnvFile } from "../utils/upsertEnvFile.js";
import { resetSpeechClient } from "../services/stt.js";

const router = Router();

const SCOPES = ["https://www.googleapis.com/auth/cloud-platform"];

function oauthClient() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) {
    return null;
  }
  return new OAuth2Client(clientId, clientSecret, redirectUri);
}

/** 브라우저에서 열면 Google 동의 화면으로 리다이렉트 */
router.get("/google/start", (req, res) => {
  console.log("[API oauth] /google/start → Google 동의 화면으로 리다이렉트");
  const client = oauthClient();
  if (!client) {
    return res.status(500).type("text/plain; charset=utf-8").send(
      "GOOGLE_OAUTH_CLIENT_ID / SECRET / REDIRECT_URI 를 server/.env 에 설정하세요.",
    );
  }
  const url = client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent",
  });
  res.redirect(url);
});

/**
 * GET /api/oauth/google/callback — Google 이 ?code= 로 리다이렉트
 * GCP「승인된 리다이렉트 URI」= .env 의 GOOGLE_OAUTH_REDIRECT_URI 와 동일해야 함
 * 예: https://127.0.0.1:9101/api/oauth/google/callback
 */
const handleGoogleCallback = async (req, res) => {
  console.log(
    `[API oauth] /google/callback 수신 error=${req.query.error ? String(req.query.error) : "-"} code=${req.query.code ? "(있음)" : "없음"}`,
  );
  const errMsg = req.query.error;
  if (errMsg) {
    return res.status(400).type("text/plain; charset=utf-8").send(`OAuth 오류: ${String(errMsg)}`);
  }

  let code = req.query.code;
  if (Array.isArray(code)) {
    code = code[0];
  }
  if (!code || typeof code !== "string") {
    return res.status(400).type("html; charset=utf-8").send(failPage(
      "code 파라미터가 없습니다. Google Cloud Console → OAuth 클라이언트에 " +
        "리다이렉트 URI로 아래 주소를 등록했는지, .env 의 GOOGLE_OAUTH_REDIRECT_URI 와 같은지 확인하세요.",
      process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim() ?? "(미설정)",
    ));
  }

  const client = oauthClient();
  if (!client) {
    return res.status(500).type("text/plain; charset=utf-8").send("OAuth 클라이언트 설정이 없습니다.");
  }

  try {
    console.log("[외부API] Google OAuth getToken 시작 (authorization code → access/refresh)");
    const tokenStartedAt = Date.now();
    const { tokens } = await client.getToken(code);
    console.log(`[외부API] Google OAuth getToken 완료 (${Date.now() - tokenStartedAt}ms)`);
    if (!tokens.refresh_token) {
      return res.status(400).type("html; charset=utf-8").send(failPage(
        "refresh_token 이 없습니다. 브라우저에서 해당 Google 계정 앱 액세스를 한 번 제거한 뒤, 다시 `/api/oauth/google/start` 로 시도하세요.",
        "",
      ));
    }

    upsertEnvFile("GOOGLE_OAUTH_REFRESH_TOKEN", tokens.refresh_token);
    process.env.GOOGLE_OAUTH_REFRESH_TOKEN = tokens.refresh_token;
    resetSpeechClient();

    // 개발용: 터미널에서 refresh_token 확인 (운영 로그 유출 주의)
    console.log("[oauth/google/callback] GOOGLE_OAUTH_REFRESH_TOKEN:");
    console.log(tokens.refresh_token);

    res.type("html; charset=utf-8").send(okPage());
  } catch (e) {
    const hint =
      e?.message?.includes("redirect_uri_mismatch")
        ? " redirect_uri_mismatch: GCP 등록 URI와 server/.env 의 GOOGLE_OAUTH_REDIRECT_URI 가 완전히 일치해야 합니다."
        : "";
    res.status(500).type("text/plain; charset=utf-8").send(`토큰 교환 실패: ${e?.message ?? e}${hint}`);
  }
};

router.get("/google/callback", handleGoogleCallback);
router.get("/google/callback/", handleGoogleCallback);

function okPage() {
  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="utf-8"><title>OAuth 완료</title></head>
<body style="font-family:sans-serif;padding:1.5rem;">
  <p><strong>GOOGLE_OAUTH_REFRESH_TOKEN</strong>을 server/.env 에 저장했습니다.</p>
  <p>이 창을 닫고 업로드·STT 를 다시 시도하세요.</p>
</body>
</html>`;
}

function failPage(message, redirectHint) {
  const hintBlock = redirectHint
    ? `<p style="color:#666;font-size:0.9rem;">현재 REDIRECT_URI: <code>${escapeHtml(redirectHint)}</code></p>`
    : "";
  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="utf-8"><title>OAuth 실패</title></head>
<body style="font-family:sans-serif;padding:1.5rem;">
  <p>${escapeHtml(message)}</p>
  ${hintBlock}
</body>
</html>`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default router;
