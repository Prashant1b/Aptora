import { Router } from "express";
import { createTest, getTestByCode, listTests } from "../controllers/testController.js";

const router = Router();

router.get("/", listTests);
router.post("/", createTest);
router.get("/code/:code", getTestByCode);

export default router;
