import { Router } from "express";
import healthRoutes from "./health.routes.js";
import transcribeRoutes from "./transcribe.routes.js";
import oauthRoutes from "./oauth.routes.js";
import quizRoutes from "./quiz.routes.js";
import examplesRoutes from "./examples.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/oauth", oauthRoutes);
router.use("/transcribe", transcribeRoutes);
router.use("/quiz", quizRoutes);
router.use("/examples", examplesRoutes);

export default router;
