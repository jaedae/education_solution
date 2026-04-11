import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/**
 * server/.env 에 key= 값 한 줄 upsert (값에 특수문자 있으면 따옴표)
 * @param {string} key
 * @param {string} value
 */
export function upsertEnvFile(key, value) {
  const envPath = path.join(serverDir, ".env");
  let text = "";
  try {
    text = fs.readFileSync(envPath, "utf8");
  } catch {
    text = "";
  }

  const line = formatEnvLine(key, value);
  const lines = text.split(/\r?\n/);
  let found = false;
  const next = lines.map((l) => {
    const trimmed = l.trim();
    if (trimmed.startsWith(`${key}=`) || trimmed.startsWith(`${key} =`)) {
      found = true;
      return line;
    }
    return l;
  });
  if (!found) {
    if (next.length === 1 && next[0] === "") {
      next[0] = line;
    } else {
      next.push(line);
    }
  }
  fs.writeFileSync(envPath, next.join("\n"), "utf8");
}

function formatEnvLine(key, value) {
  if (/[\s#"']/.test(value) || value.includes("=")) {
    const v = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `${key}="${v}"`;
  }
  return `${key}=${value}`;
}
