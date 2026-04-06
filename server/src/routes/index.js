import { Router } from "express";
import healthRoutes from "./health.routes.js";
import transcribeRoutes from "./transcribe.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/transcribe", transcribeRoutes);

export default router;
