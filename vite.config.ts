import { defineConfig, loadEnv } from "vite";
import fs from "node:fs";
import type { ServerOptions } from "node:https";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { fileURLToPath } from "node:url";
import { componentTagger } from "lovable-tagger";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/** 환경변수로 명시한 PEM (최우선) */
function readHttpsFromPaths(keyPath: string | undefined, certPath: string | undefined) {
  const keyFile = keyPath?.trim();
  const certFile = certPath?.trim();
  if (!keyFile || !certFile) return undefined;
  try {
    if (!fs.existsSync(keyFile) || !fs.existsSync(certFile)) return undefined;
    return {
      key: fs.readFileSync(keyFile),
      cert: fs.readFileSync(certFile),
    };
  } catch {
    return undefined;
  }
}

/** manager/server/index.js 와 동일: LE → 프로젝트 ssl 폴백 */
function loadSslJson(): { useLetsEncrypt?: boolean; domain?: string } {
  try {
    const configPath = path.join(rootDir, "config", "ssl.json");
    if (!fs.existsSync(configPath)) return {};
    const text = fs.readFileSync(configPath, "utf8");
    return JSON.parse(text) as { useLetsEncrypt?: boolean; domain?: string };
  } catch {
    return {};
  }
}

function resolveHttpsOptions(env: Record<string, string>): ServerOptions | undefined {
  const fromEnv = readHttpsFromPaths(env.DEV_SSL_KEY_PATH, env.DEV_SSL_CERT_PATH);
  if (fromEnv) return fromEnv;

  const cfg = loadSslJson();
  const useLetsEncrypt = Boolean(cfg.useLetsEncrypt && cfg.domain);
  const certDir = useLetsEncrypt ? path.join("/etc", "letsencrypt", "live", cfg.domain!) : null;
  const leKeyPath = certDir ? path.join(certDir, "privkey.pem") : null;
  const leCertPath = certDir ? path.join(certDir, "fullchain.pem") : null;
  const useLeFiles =
    Boolean(leKeyPath && leCertPath && fs.existsSync(leKeyPath) && fs.existsSync(leCertPath));

  const fallbackKeyPath = path.join(rootDir, "ssl", "private.key");
  const fallbackCertPath = path.join(rootDir, "ssl", "certificate.crt");

  try {
    if (useLeFiles && leKeyPath && leCertPath) {
      return {
        key: fs.readFileSync(leKeyPath),
        cert: fs.readFileSync(leCertPath),
      };
    }
    if (fs.existsSync(fallbackKeyPath) && fs.existsSync(fallbackCertPath)) {
      return {
        key: fs.readFileSync(fallbackKeyPath),
        cert: fs.readFileSync(fallbackCertPath),
      };
    }
  } catch {
    return undefined;
  }
  return undefined;
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const https = resolveHttpsOptions(env);

  const serverCommon = {
    host: true as const,
    port: 9100,
    strictPort: true,
    allowedHosts: true as const,
    proxy: {
      "/api": {
        target: "https://127.0.0.1:9101",
        changeOrigin: true,
        secure: false,
      },
      /** 예제 영상: /education_solution/examples/war.mp4 → API 서버 정적 경로 */
      "/education_solution": {
        target: "https://127.0.0.1:9101",
        changeOrigin: true,
        secure: false,
      },
    },
    ...(https ? { https } : {}),
  };

  return {
    server: {
      ...serverCommon,
      hmr: {
        overlay: false,
      },
    },
    preview: {
      ...serverCommon,
    },
    plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
    resolve: {
      alias: {
        "@": path.join(rootDir, "src"),
      },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
  };
});
