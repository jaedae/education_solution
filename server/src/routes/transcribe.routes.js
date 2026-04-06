import { Router } from "express";
import multer from "multer";
import path from "path";
import os from "os";
import { v4 as uuidv4 } from "uuid";
import { mkdtemp } from "fs/promises";
import {
  extractAudioForStt,
  getSttWorkDir,
  safeRmDir,
  safeUnlink,
} from "../services/audioExtract.js";
import { transcribeAudioFile } from "../services/stt.js";

const router = Router();

const maxMb = 500;
const allowedMime = new Set([
  "video/mp4",
  "video/webm",
  "audio/wav",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/webm",
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, os.tmpdir()),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "") || ".bin";
      cb(null, `${uuidv4()}${ext}`);
    },
  }),
  limits: { fileSize: maxMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const mt = (file.mimetype || "").toLowerCase();
    if (allowedMime.has(mt)) {
      cb(null, true);
      return;
    }
    cb(new Error(`지원하지 않는 형식입니다: ${mt}. mp4, webm, wav, mp3 등을 사용하세요.`));
  },
});

/**
 * POST /api/transcribe
 * multipart field name: file
 * query: languageCode (optional)
 */
router.post("/", upload.single("file"), async (req, res) => {
  const uploadedPath = req.file?.path;
  const originalName = req.file?.originalname ?? "upload";

  if (!uploadedPath) {
    res.status(400).json({
      ok: false,
      error: "file 필드가 필요합니다 (multipart/form-data).",
    });
    return;
  }

  const jobId = uuidv4();
  const workDir = await getSttWorkDir();
  /** 작업별 짧은 경로(out.wav)로 Windows·ffmpeg 이슈 완화 */
  const jobTempDir = await mkdtemp(path.join(workDir, "j"));
  const audioBasePath = path.join(jobTempDir, "out");

  try {
    const audioPath = await extractAudioForStt(uploadedPath, audioBasePath);

    const languageCode =
      typeof req.query.languageCode === "string" && req.query.languageCode.trim()
        ? req.query.languageCode.trim()
        : undefined;

    const { transcript, segments } = await transcribeAudioFile(audioPath, {
      languageCode,
    });

    res.json({
      ok: true,
      videoId: jobId,
      originalName,
      transcript,
      segments,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[transcribe]", message);
    res.status(500).json({
      ok: false,
      error: message,
    });
  } finally {
    await safeUnlink(uploadedPath);
    await safeRmDir(jobTempDir);
  }
});

/** multer 에러를 JSON으로 */
router.use((err, _req, res, next) => {
  if (!err) {
    next();
    return;
  }
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(400).json({
        ok: false,
        error: `파일이 너무 큽니다. 최대 ${maxMb}MB입니다.`,
      });
      return;
    }
    res.status(400).json({ ok: false, error: err.message });
    return;
  }
  res.status(400).json({
    ok: false,
    error: err.message || "업로드 처리 중 오류가 발생했습니다.",
  });
});

export default router;
