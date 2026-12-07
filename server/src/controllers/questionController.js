import Question from "../models/Question.js";

export async function listQuestions(req, res, next) {
  try {
    const { category, difficulty, type } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (difficulty) filter.difficulty = difficulty;
    if (type) filter.type = type;

    const questions = await Question.find(filter).sort({ createdAt: -1 });
    res.json(questions);
  } catch (error) {
    next(error);
  }
}

export async function createQuestion(req, res, next) {
  try {
    const question = await Question.create(req.body);
    res.status(201).json(question);
  } catch (error) {
    next(error);
  }
}
