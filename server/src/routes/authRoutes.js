import { Router } from "express";
import {
  login,
  loginWithOtp,
  logout,
  me,
  register,
  sendOtp,
  verifyOtp,
} from "../controllers/authController.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);
router.post("/login-otp", loginWithOtp);
router.post("/logout", logout);
router.get("/me", me);

export default router;
