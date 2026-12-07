import Attempt from "../models/Attempt.js";
import Question from "../models/Question.js";
import Test from "../models/Test.js";
import { gradeAnswer } from "../utils/grading.js";

export async function listAttempts(req, res, next) {
  try {
    const filter = req.query.test ? { test: req.query.test } : {};
    const attempts = await Attempt.find(filter)
      .populate("test")
      .populate("answers.question")
      .sort({ createdAt: -1 });
    res.json(attempts);
  } catch (error) {
    next(error);
  }
}

export async function submitAttempt(req, res, next) {
  try {
    const {
      testId,
      studentName,
      studentEmail,
      studentInstitution = "",
      studentGroup = "",
      responses = [],
      proctoring = {},
    } = req.body;
    const test = await Test.findById(testId).populate("questions.question");

    if (!test) {
      return res.status(404).json({ message: "Test not found" });
    }

    const existingAttempt = await Attempt.findOne({
      test: testId,
      studentEmail: String(studentEmail || "").trim().toLowerCase(),
      status: { $in: ["submitted", "reviewed"] },
      isRevoked: { $ne: true },
    });

    if (existingAttempt) {
      return res.status(409).json({ message: "You have already submitted this test" });
    }

    const questionIds = test.questions.map((item) => item.question._id);
    const questions = await Question.find({ _id: { $in: questionIds } });
    const questionMap = new Map(questions.map((question) => [String(question._id), question]));

    const answers = responses.map((item) => {
      const question = questionMap.get(String(item.question));
      const result = question
        ? gradeAnswer(question, item.response)
        : { isCorrect: false, awardedPoints: 0, needsReview: true };

      return {
        question: item.question,
        response: item.response,
        ...result,
      };
    });

    const maxScore = questions.reduce((total, question) => total + question.points, 0);
    const score = answers.reduce((total, answer) => total + answer.awardedPoints, 0);
    const needsReview = answers.some((answer) => answer.needsReview);

    const attempt = await Attempt.create({
      test: testId,
      studentName,
      studentEmail,
      studentInstitution,
      studentGroup,
      submittedAt: new Date(),
      status: needsReview ? "submitted" : "reviewed",
      score,
      maxScore,
      proctoring,
      answers,
    });

    const populated = await attempt.populate(["test", "answers.question"]);
    res.status(201).json(populated);
  } catch (error) {
    next(error);
  }
}

export async function revokeAttempt(req, res, next) {
  try {
    const attempt = await Attempt.findByIdAndUpdate(
      req.params.id,
      {
        isRevoked: true,
        revokedAt: new Date(),
        revokedBy: req.body.revokedBy || "admin",
        revokeReason: req.body.reason || "Retake allowed by admin",
      },
      { new: true }
    )
      .populate("test")
      .populate("answers.question");

    if (!attempt) {
      return res.status(404).json({ message: "Attempt not found" });
    }

    res.json(attempt);
  } catch (error) {
    next(error);
  }
}
