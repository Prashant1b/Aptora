import { Router } from "express";
import { approveCollege, createCollege, listColleges } from "../controllers/collegeController.js";

const router = Router();

router.get("/", listColleges);
router.post("/", createCollege);
router.patch("/:id/approve", approveCollege);

export default router;
