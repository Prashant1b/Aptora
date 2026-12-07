import mongoose from "mongoose";

const collegeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    groups: [{ type: String, trim: true }],
    status: {
      type: String,
      enum: ["pending", "approved"],
      default: "approved",
    },
    createdBy: { type: String, default: "admin" },
  },
  { timestamps: true }
);

export default mongoose.model("College", collegeSchema);
