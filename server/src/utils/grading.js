export function gradeAnswer(question, response) {
  if (question.type === "descriptive") {
    return { isCorrect: false, awardedPoints: 0, needsReview: true };
  }

  if (question.type === "mcq" || question.type === "trueFalse") {
    const isCorrect = String(response) === String(question.correctAnswer);
    return {
      isCorrect,
      awardedPoints: isCorrect ? question.points : 0,
      needsReview: false,
    };
  }

  if (question.type === "shortAnswer") {
    const normalized = String(response || "").trim().toLowerCase();
    const isCorrect = question.acceptedAnswers.some(
      (answer) => answer.trim().toLowerCase() === normalized
    );

    return {
      isCorrect,
      awardedPoints: isCorrect ? question.points : 0,
      needsReview: false,
    };
  }

  return { isCorrect: false, awardedPoints: 0, needsReview: true };
}
