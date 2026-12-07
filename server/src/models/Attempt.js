import mongoose from "mongoose";

const answerSchema = new mongoose.Schema(
  {
    question: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
    response: mongoose.Schema.Types.Mixed,
    isCorrect: Boolean,
    awardedPoints: { type: Number, default: 0 },
    needsReview: { type: Boolean, default: false },
    feedback: { type: String, default: "" },
  },
  { _id: false }
);

const attemptSchema = new mongoose.Schema(
  {
    test: { type: mongoose.Schema.Types.ObjectId, ref: "Test", required: true },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, trim: true, lowercase: true },
    studentInstitution: { type: String, trim: true, default: "" },
    studentGroup: { type: String, trim: true, default: "" },
    startedAt: { type: Date, default: Date.now },
    submittedAt: Date,
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["inProgress", "submitted", "reviewed"],
      default: "inProgress",
    },
    isRevoked: { type: Boolean, default: false },
    revokedAt: Date,
    revokedBy: { type: String, default: "" },
    revokeReason: { type: String, default: "" },
    proctoring: {
      tabSwitches: { type: Number, default: 0 },
      fullscreenExited: { type: Number, default: 0 },
      reason: { type: String, default: "manual" },
    },
    answers: [answerSchema],
  },
  { timestamps: true }
);

export default mongoose.model("Attempt", attemptSchema);
