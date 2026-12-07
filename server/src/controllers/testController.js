import Question from "../models/Question.js";
import Test from "../models/Test.js";

function makeAccessCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export async function listTests(_req, res, next) {
  try {
    const tests = await Test.find().populate("questions.question").sort({ createdAt: -1 });
    res.json(tests);
  } catch (error) {
    next(error);
  }
}

export async function createTest(req, res, next) {
  try {
    const createdQuestions = [];
    if (Array.isArray(req.body.newQuestions)) {
      for (const questionPayload of req.body.newQuestions) {
        const question = await Question.create(questionPayload);
        createdQuestions.push({ question: question._id, points: question.points || 1 });
      }
    }

    const existingQuestions = Array.isArray(req.body.questions) ? req.body.questions : [];
    const payload = {
      ...req.body,
      eligibleGroups: req.body.visibleToAll ? [] : req.body.eligibleGroups,
      questions: [...existingQuestions, ...createdQuestions],
      accessCode: req.body.accessCode || makeAccessCode(),
    };
    delete payload.newQuestions;
    const test = await Test.create(payload);
    const populated = await test.populate("questions.question");
    res.status(201).json(populated);
  } catch (error) {
    next(error);
  }
}

export async function getTestByCode(req, res, next) {
  try {
    const test = await Test.findOne({ accessCode: req.params.code.toUpperCase() }).populate(
      "questions.question"
    );

    if (!test) {
      return res.status(404).json({ message: "Test not found" });
    }

    res.json(test);
  } catch (error) {
    next(error);
  }
}
