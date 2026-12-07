import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import College from "../models/College.js";
import Otp from "../models/Otp.js";
import User from "../models/User.js";
import { sendOtpEmail } from "../services/brevoService.js";

const OTP_EXPIRY_MS = 5 * 60 * 1000;

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function issueAuthCookie(res, user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is missing in server/.env");
  }

  const token = jwt.sign(
    { id: user._id, email: user.email, role: user.role },
    secret,
    { expiresIn: "1h" }
  );

  res.cookie("token", token, {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 1000,
  });

  return token;
}

async function verifyOtpRecord(email, purpose, otp, consume = true) {
  const record = await Otp.findOne({ email, purpose });
  if (!record) {
    throw new Error("OTP not found. Request a new OTP");
  }

  if (record.expiresAt.getTime() < Date.now()) {
    await Otp.deleteOne({ _id: record._id });
    throw new Error("OTP expired. Request a new OTP");
  }

  const matched = await bcrypt.compare(String(otp || ""), record.otpHash);
  if (!matched) {
    record.attempts += 1;
    if (record.attempts >= 5) {
      await Otp.deleteOne({ _id: record._id });
      throw new Error("Too many invalid OTP attempts. Request a new OTP");
    }
    await record.save();
    throw new Error("Invalid OTP");
  }

  if (consume) {
    await Otp.deleteOne({ _id: record._id });
  }
}

function safeUser(user) {
  return {
    id: user._id,
    name: user.name || user.firstname || "User",
    email: user.email || user.emailid,
    role: user.role,
    institution: user.institution,
    group: user.group,
    isEmailVerified: user.isEmailVerified,
  };
}

async function verifyPassword(user, password) {
  if (user.passwordHash) {
    return bcrypt.compare(password, user.passwordHash);
  }

  if (!user.password) return false;

  const storedPassword = String(user.password);
  const looksHashed = storedPassword.startsWith("$2a$") || storedPassword.startsWith("$2b$");
  if (looksHashed) {
    const matched = await bcrypt.compare(password, storedPassword);
    if (matched) {
      user.passwordHash = storedPassword;
      user.password = "";
      await user.save();
    }
    return matched;
  }

  const matched = storedPassword === password;
  if (matched) {
    user.passwordHash = await bcrypt.hash(password, 10);
    user.password = "";
    await user.save();
  }
  return matched;
}

export async function register(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const { name, password, role, institution, customInstitution, group, otp } = req.body;

    if (!name || !email || !password || !otp) {
      return res.status(400).json({ message: "Name, email, password, and OTP are required" });
    }

    const exists = await User.exists({ email });
    if (exists) {
      return res.status(409).json({ message: "Email already exists. Please login" });
    }

    await verifyOtpRecord(email, "signup", otp, true);

    const selectedInstitution = String(customInstitution || institution || "").trim();
    if (customInstitution) {
      await College.findOneAndUpdate(
        { name: selectedInstitution },
        {
          name: selectedInstitution,
          groups: group ? [group] : [],
          status: "pending",
          createdBy: email,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      institution: selectedInstitution,
      group,
      isEmailVerified: true,
    });
    issueAuthCookie(res, user);

    res.status(201).json({ message: "Registered", user: safeUser(user) });
  } catch (error) {
    next(error);
  }
}

export async function sendOtp(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const purpose = req.body.purpose || "login";

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    if (!["signup", "login", "reset"].includes(purpose)) {
      return res.status(400).json({ message: "Invalid OTP purpose" });
    }

    const existingUser = await User.findOne({ email }).select("_id");
    if (purpose === "signup" && existingUser) {
      return res.status(409).json({ message: "Email already exists. Please login" });
    }
    if ((purpose === "login" || purpose === "reset") && !existingUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const otp = generateOtp();
    const otpHash = await bcrypt.hash(otp, 10);

    await Otp.findOneAndUpdate(
      { email, purpose },
      {
        email,
        purpose,
        otpHash,
        attempts: 0,
        expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await sendOtpEmail(email, otp, purpose);

    res.json({ message: "OTP sent successfully", expiresInSeconds: 300 });
  } catch (error) {
    const brevoStatus = error.response?.status;
    const brevoMessage = error.response?.data?.message || error.response?.data?.code;

    if (brevoStatus === 401) {
      return res.status(401).json({
        message: "Brevo rejected the API key. Check BREVO_API_KEY in .env",
      });
    }

    if (brevoStatus) {
      return res.status(400).json({
        message: brevoMessage || "Brevo could not send OTP. Check sender email and Brevo setup",
      });
    }

    next(error);
  }
}

export async function verifyOtp(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const { otp, purpose = "login" } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    await verifyOtpRecord(email, purpose, otp, false);
    res.json({ verified: true, message: "OTP verified successfully" });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ $or: [{ email }, { emailid: email }] });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const matched = await verifyPassword(user, password);
    if (!matched) {
      return res.status(401).json({ message: "Invalid password" });
    }

    user.lastLoginAt = new Date();
    await user.save();
    issueAuthCookie(res, user);

    res.json({ message: "Logged in", user: safeUser(user) });
  } catch (error) {
    next(error);
  }
}

export async function loginWithOtp(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const { otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    await verifyOtpRecord(email, "login", otp, true);

    user.isEmailVerified = true;
    user.lastLoginAt = new Date();
    await user.save();
    issueAuthCookie(res, user);

    res.json({ message: "Logged in with OTP", user: safeUser(user) });
  } catch (error) {
    next(error);
  }
}

export async function me(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET is missing in server/.env");
    }

    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    res.json({ user: safeUser(user) });
  } catch (error) {
    next(error);
  }
}

export async function logout(_req, res) {
  res.clearCookie("token", {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
  });
  res.json({ message: "Logged out" });
}
