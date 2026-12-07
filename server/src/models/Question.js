import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["mcq", "trueFalse", "shortAnswer", "descriptive"],
      required: true,
    },
    category: { type: String, default: "Aptitude", trim: true },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      default: "medium",
    },
    options: [{ type: String, trim: true }],
    correctAnswer: mongoose.Schema.Types.Mixed,
    acceptedAnswers: [{ type: String, trim: true }],
    explanation: { type: String, default: "" },
    points: { type: Number, default: 1, min: 1 },
    createdBy: { type: String, default: "admin" },
  },
  { timestamps: true }
);

export default mongoose.model("Question", questionSchema);
