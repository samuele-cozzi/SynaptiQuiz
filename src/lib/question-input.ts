import { z } from "zod";

export type QuestionLanguage = "en" | "it";

export function includedQuestionLanguages(primaryLanguage: QuestionLanguage, startedLanguages: ReadonlySet<QuestionLanguage>) {
  return (["en", "it"] as const).filter((language) => language === primaryLanguage || startedLanguages.has(language));
}

const answerInputSchema = z.object({
  text: z.string().trim().min(1).max(240),
  correct: z.boolean(),
  plausibility: z.number().int().min(0).max(100),
});

const variantInputSchema = z.object({
  language: z.enum(["en", "it"]),
  text: z.string().trim().min(5).max(500),
  answers: z.array(answerInputSchema).length(4).refine(
    (answers) => answers.filter((answer) => answer.correct).length === 1,
    "Exactly one answer must be correct.",
  ),
});

export const questionInputSchema = z.object({
  id: z.string().optional(),
  topicId: z.string().min(1),
  difficulty: z.number().int().min(1).max(5),
  primaryLanguage: z.enum(["en", "it"]),
  variants: z.array(variantInputSchema).min(1).max(2).refine(
    (variants) => new Set(variants.map((variant) => variant.language)).size === variants.length,
    "A language can only be included once.",
  ),
}).refine(
  (question) => question.variants.some((variant) => variant.language === question.primaryLanguage),
  "Complete the primary language version.",
);