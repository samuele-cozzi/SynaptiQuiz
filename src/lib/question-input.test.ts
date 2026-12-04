import { describe, expect, it } from "vitest";
import { includedQuestionLanguages, questionInputSchema } from "./question-input";

const completeVariant = (language: "en" | "it") => ({
  language,
  text: "A complete question?",
  answers: [
    { text: "Correct", correct: true, plausibility: 90 },
    { text: "Wrong one", correct: false, plausibility: 70 },
    { text: "Wrong two", correct: false, plausibility: 50 },
    { text: "Wrong three", correct: false, plausibility: 30 },
  ],
});

const questionInput = {
  topicId: "topic-1",
  difficulty: 2,
  primaryLanguage: "en" as const,
  variants: [completeVariant("en")],
};

describe("question input languages", () => {
  it("includes only the selected primary language until a translation is edited", () => {
    expect(includedQuestionLanguages("it", new Set())).toEqual(["it"]);
  });

  it("includes a translation after it has been started", () => {
    expect(includedQuestionLanguages("it", new Set(["en"]))).toEqual(["en", "it"]);
  });

  it("accepts a complete primary language without a translation", () => {
    expect(questionInputSchema.safeParse(questionInput).success).toBe(true);
  });

  it("accepts a complete optional translation", () => {
    expect(questionInputSchema.safeParse({
      ...questionInput,
      variants: [...questionInput.variants, completeVariant("it")],
    }).success).toBe(true);
  });

  it("rejects an incomplete translation", () => {
    const incompleteTranslation = completeVariant("it");
    incompleteTranslation.answers[1].text = "";

    expect(questionInputSchema.safeParse({
      ...questionInput,
      variants: [...questionInput.variants, incompleteTranslation],
    }).success).toBe(false);
  });

  it("requires the primary language to be included", () => {
    expect(questionInputSchema.safeParse({
      ...questionInput,
      primaryLanguage: "it",
    }).success).toBe(false);
  });
});