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

/** 클라이언트 진행 표시용 NDJSON 한 줄 */
function writeTranscribeProgressLine(res, payload) {
  res.write(`${JSON.stringify(payload)}\n`);
}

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
  const fileSize = req.file?.size;

  if (!uploadedPath) {
    res.status(400).json({
      ok: false,
      error: "file 필드가 필요합니다 (multipart/form-data).",
    });
    return;
  }

  const jobId = uuidv4();
  const requestStartedAt = Date.now();
  console.log(
    `[transcribe] 업로드 수신 jobId=${jobId} name=${originalName} size=${fileSize ?? "?"}B tmp=${uploadedPath}`,
  );

  let workDir;
  let jobTempDir;
  try {
    workDir = await getSttWorkDir();
    /** 작업별 짧은 경로(out.wav)로 Windows·ffmpeg 이슈 완화 */
    jobTempDir = await mkdtemp(path.join(workDir, "j"));
  } catch (prepErr) {
    const message = prepErr instanceof Error ? prepErr.message : String(prepErr);
    console.error(`[transcribe] 작업 폴더 준비 실패 jobId=${jobId}`, message);
    res.status(500).json({ ok: false, error: message });
    await safeUnlink(uploadedPath);
    return;
  }

  const audioBasePath = path.join(jobTempDir, "out");

  res.status(200);
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");

  writeTranscribeProgressLine(res, { type: "stage", stage: "audio_extract" });

  try {
    const extractStartedAt = Date.now();
    const audioPath = await extractAudioForStt(uploadedPath, audioBasePath);
    console.log(
      `[transcribe] ffmpeg 오디오 추출 완료 jobId=${jobId} (${Date.now() - extractStartedAt}ms) → ${audioPath}`,
    );

    writeTranscribeProgressLine(res, { type: "stage", stage: "script_extract" });

    const languageCode =
      typeof req.query.languageCode === "string" && req.query.languageCode.trim()
        ? req.query.languageCode.trim()
        : undefined;

    const sttStartedAt = Date.now();
    const uploadMime = (req.file?.mimetype ?? "").trim().toLowerCase();
    console.log(
      `[transcribe] Google STT 시작 jobId=${jobId} languageCode=${languageCode ?? "(기본)"} mime=${uploadMime || "(없음)"} (문장·구두점 품질용 metadata 전달)`,
    );
    const { transcript, segments } = await transcribeAudioFile(audioPath, {
      languageCode,
      originalMimeType: uploadMime || undefined,
      isVideoSource: uploadMime ? !uploadMime.startsWith("audio/") : true,
    });
    console.log(
      `[transcribe] Google STT 완료 jobId=${jobId} (${Date.now() - sttStartedAt}ms) transcriptLen=${transcript?.length ?? 0} segments=${segments?.length ?? 0}`,
    );

    writeTranscribeProgressLine(res, {
      type: "done",
      ok: true,
      videoId: jobId,
      originalName,
      transcript,
      segments,
    });
    res.end();
    console.log(`[transcribe] 응답 전송 완료 jobId=${jobId} 총소요=${Date.now() - requestStartedAt}ms`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[transcribe] 실패 jobId=${jobId} (${Date.now() - requestStartedAt}ms)`, message);
    writeTranscribeProgressLine(res, { type: "error", error: message });
    res.end();
  } finally {
    await safeUnlink(uploadedPath);
    await safeRmDir(jobTempDir);
    console.log(`[transcribe] 임시파일 정리 jobId=${jobId}`);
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
