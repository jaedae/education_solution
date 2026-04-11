import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rootDir = path.resolve(serverDir, "..");

/**
 * 클라이언트(vite)와 동일: DEV_SSL_* → config/ssl.json LE → 루트 ssl/ 폴백
 * dotenv는 호출 이후 process.env 가 채워진 뒤 실행할 것
 */
export function resolveServerSslOptions() {
  const envKey = process.env.DEV_SSL_KEY_PATH?.trim();
  const envCert = process.env.DEV_SSL_CERT_PATH?.trim();
  if (envKey && envCert && fs.existsSync(envKey) && fs.existsSync(envCert)) {
    try {
      return {
        key: fs.readFileSync(envKey),
        cert: fs.readFileSync(envCert),
      };
    } catch {
      return null;
    }
  }

  let cfg = {};
  try {
    const configPath = path.join(rootDir, "config", "ssl.json");
    if (fs.existsSync(configPath)) {
      cfg = JSON.parse(fs.readFileSync(configPath, "utf8"));
    }
  } catch {
    /* 무시 */
  }

  const domain = cfg.domain;
  const useLe = Boolean(cfg.useLetsEncrypt && domain);
  const certDir = useLe ? path.join("/etc", "letsencrypt", "live", domain) : null;
  const leKey = certDir ? path.join(certDir, "privkey.pem") : null;
  const leCert = certDir ? path.join(certDir, "fullchain.pem") : null;

  try {
    if (leKey && leCert && fs.existsSync(leKey) && fs.existsSync(leCert)) {
      return {
        key: fs.readFileSync(leKey),
        cert: fs.readFileSync(leCert),
      };
    }
    const fallbackKey = path.join(rootDir, "ssl", "private.key");
    const fallbackCert = path.join(rootDir, "ssl", "certificate.crt");
    if (fs.existsSync(fallbackKey) && fs.existsSync(fallbackCert)) {
      return {
        key: fs.readFileSync(fallbackKey),
        cert: fs.readFileSync(fallbackCert),
      };
    }
  } catch {
    return null;
  }
  return null;
}
