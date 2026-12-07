import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: "" },
    firstname: { type: String, trim: true, default: "" },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    emailid: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: "" },
    password: { type: String, default: "" },
    role: {
      type: String,
      enum: ["student", "educator", "admin"],
      default: "student",
    },
    institution: { type: String, trim: true, default: "" },
    group: { type: String, trim: true, default: "" },
    isEmailVerified: { type: Boolean, default: false },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
