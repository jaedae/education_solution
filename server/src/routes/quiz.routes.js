import { Router } from "express";
import { generateQuizQuestions } from "../services/geminiQuiz.js";

const router = Router();

/**
 * POST /api/quiz/generate
 * body: { transcript?, segments?, difficulty?, count?, shuffleQuestions?, shuffleOptions? }
 */
router.post("/generate", async (req, res) => {
  try {
    const body = req.body ?? {};
    console.log(
      `[API quiz/generate] 처리 시작 keys=${Object.keys(body).join(",") || "(빈)"}`,
    );
    const questions = await generateQuizQuestions(body);
    console.log(`[API quiz/generate] 완료 questions=${questions.length}`);
    res.json({ ok: true, questions });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[quiz/generate]", message);
    res.status(500).json({ ok: false, error: message });
  }
});

export default router;
