import { Router } from "express";
import path from "path";
import { createReadStream, existsSync, statSync } from "fs";
import { EXAMPLES_DIR } from "../paths.js";

const router = Router();

/** 허용 파일만 노출 (경로 탐색 방지) */
const ALLOWED_FILES = new Set(["chosun.mp4", "war.mp4"]);

const CONTENT_TYPES = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

function pipeStreamWithError(res, stream) {
  stream.on("error", () => {
    if (!res.headersSent) {
      res.status(500).end();
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
}

/**
 * send / sendFile 대신 Range 직접 처리 (빈 파일·일부 Range 조합에서 416 방지)
 */
function sendExampleMedia(req, res, absolutePath) {
  let stat;
  try {
    stat = statSync(absolutePath);
  } catch {
    res.status(404).json({ ok: false, error: "파일을 읽을 수 없습니다." });
    return;
  }

  const fileSize = stat.size;
  if (fileSize === 0) {
    res.status(404).json({
      ok: false,
      error:
        "예제 영상이 비어 있습니다. examples/*.mp4 파일이 유효한 MP4인지 확인하세요.",
    });
    return;
  }

  const ext = path.extname(absolutePath).toLowerCase();
  const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";

  const sendFull = () => {
    res.status(200);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Length", String(fileSize));
    res.setHeader("Content-Type", contentType);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    pipeStreamWithError(res, createReadStream(absolutePath));
  };

  if (req.method === "HEAD") {
    res.status(200);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Length", String(fileSize));
    res.setHeader("Content-Type", contentType);
    res.end();
    return;
  }

  const range = req.headers.range;
  if (!range || range.includes(",")) {
    sendFull();
    return;
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
  if (!match) {
    sendFull();
    return;
  }

  let start = match[1] === "" ? 0 : parseInt(match[1], 10);
  let end = match[2] === "" ? fileSize - 1 : parseInt(match[2], 10);

  if (Number.isNaN(start) || Number.isNaN(end)) {
    sendFull();
    return;
  }

  if (start >= fileSize) {
    res.status(416);
    res.setHeader("Content-Range", `bytes */${fileSize}`);
    res.end();
    return;
  }

  if (end >= fileSize) {
    end = fileSize - 1;
  }

  if (end < start) {
    res.status(416);
    res.setHeader("Content-Range", `bytes */${fileSize}`);
    res.end();
    return;
  }

  const chunkSize = end - start + 1;
  res.status(206);
  res.setHeader("Content-Range", `bytes ${start}-${end}/${fileSize}`);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Length", String(chunkSize));
  res.setHeader("Content-Type", contentType);

  pipeStreamWithError(res, createReadStream(absolutePath, { start, end }));
}

function resolveAllowedExamplePath(req, res) {
  const { filename } = req.params;
  if (!filename || !ALLOWED_FILES.has(filename)) {
    res.status(404).json({ ok: false, error: "허용되지 않은 예제 파일입니다." });
    return null;
  }

  const absolutePath = path.join(EXAMPLES_DIR, filename);
  const resolvedDir = path.resolve(EXAMPLES_DIR);
  const resolvedFile = path.resolve(absolutePath);
  if (!resolvedFile.startsWith(resolvedDir + path.sep) && resolvedFile !== resolvedDir) {
    res.status(404).json({ ok: false, error: "잘못된 경로입니다." });
    return null;
  }

  if (!existsSync(resolvedFile)) {
    res.status(404).json({
      ok: false,
      error:
        "예제 파일이 없습니다. 프로젝트 루트 examples/chosun.mp4, examples/war.mp4 등을 배치했는지 확인하세요.",
    });
    return null;
  }

  return resolvedFile;
}

function exampleMediaHandler(req, res) {
  const resolvedFile = resolveAllowedExamplePath(req, res);
  if (!resolvedFile) {
    return;
  }
  sendExampleMedia(req, res, resolvedFile);
}

router.get("/:filename", exampleMediaHandler);
router.head("/:filename", exampleMediaHandler);

export default router;
