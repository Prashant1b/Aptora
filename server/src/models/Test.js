import mongoose from "mongoose";

const testQuestionSchema = new mongoose.Schema(
  {
    question: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
    points: { type: Number, default: 1, min: 1 },
  },
  { _id: false }
);

const testSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    accessCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    durationMinutes: { type: Number, default: 30, min: 1 },
    institution: { type: String, required: true, trim: true },
    visibleToAll: { type: Boolean, default: false },
    eligibleGroups: [{ type: String, trim: true }],
    startsAt: Date,
    endsAt: Date,
    status: {
      type: String,
      enum: ["draft", "scheduled", "active", "closed"],
      default: "draft",
    },
    randomizeQuestions: { type: Boolean, default: true },
    questions: [testQuestionSchema],
    createdBy: { type: String, default: "admin" },
  },
  { timestamps: true }
);

export default mongoose.model("Test", testSchema);
