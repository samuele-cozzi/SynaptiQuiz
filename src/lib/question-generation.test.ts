import { describe, expect, it } from "vitest";
import { parseGeneratedQuestions, questionGenerationInputSchema } from "./question-generation";

function generatedQuestion(difficulty: number) {
  return {
    difficulty,
    text: `Question at difficulty ${difficulty}?`,
    answers: [
      { text: "Correct answer", correct: true },
      { text: "Wrong answer one", correct: false },
      { text: "Wrong answer two", correct: false },
      { text: "Wrong answer three", correct: false },
    ],
  };
}

describe("AI question generation contract", () => {
  it("accepts one complete question per selected difficulty", () => {
    expect(parseGeneratedQuestions(JSON.stringify({ questions: [generatedQuestion(1), generatedQuestion(3)] }), [1, 3], 1))
      .toHaveLength(2);
  });

  it("rejects output with the wrong per-difficulty count", () => {
    expect(() => parseGeneratedQuestions(JSON.stringify({ questions: [generatedQuestion(1)] }), [1, 3], 1))
      .toThrow("requested number of questions");
  });

  it("rejects questions without exactly one correct answer", () => {
    const invalid = generatedQuestion(2);
    invalid.answers[0].correct = false;
    expect(() => parseGeneratedQuestions(JSON.stringify({ questions: [invalid] }), [2], 1))
      .toThrow("invalid questions");
  });

  it("requires distinct difficulties and a bounded positive count", () => {
    const valid = { topicId: "topic-1", primaryLanguage: "en", difficulties: [2, 4], countPerDifficulty: 3 };
    expect(questionGenerationInputSchema.safeParse(valid).success).toBe(true);
    expect(questionGenerationInputSchema.safeParse({ ...valid, difficulties: [2, 2] }).success).toBe(false);
    expect(questionGenerationInputSchema.safeParse({ ...valid, countPerDifficulty: 0 }).success).toBe(false);
  });
});