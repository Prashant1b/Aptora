import { Router } from "express";
import { createQuestion, listQuestions } from "../controllers/questionController.js";

const router = Router();

router.get("/", listQuestions);
router.post("/", createQuestion);

export default router;
