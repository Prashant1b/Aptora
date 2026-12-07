import { Router } from "express";
import { listAttempts, revokeAttempt, submitAttempt } from "../controllers/attemptController.js";

const router = Router();

router.get("/", listAttempts);
router.post("/", submitAttempt);
router.patch("/:id/revoke", revokeAttempt);

export default router;