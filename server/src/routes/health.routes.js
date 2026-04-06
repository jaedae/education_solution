import { Router } from "express";

const router = Router();

/** 헬스 체크 */
router.get("/", (_req, res) => {
  res.json({ ok: true, service: "education-solution-server" });
});

export default router;
