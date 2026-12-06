import { describe, expect, it } from "vitest";
import {
  hasFairQuestionCount,
  pickFiftyFiftyEliminations,
  playerIndexForTurn,
  pointsForAnswer,
  sharedRanks,
  shuffleAnswers,
} from "./game-rules";

describe("game rules", () => {
  it("shuffles answer options without changing the source order", () => {
    const options = ["a", "b", "c", "d"];
    const randomValues = [0, 0, 0];
    let randomIndex = 0;

    expect(shuffleAnswers(options, () => randomValues[randomIndex++])).toEqual(["b", "c", "d", "a"]);
    expect(options).toEqual(["a", "b", "c", "d"]);
  });
  it("awards the configured points only for correct answers", () => {
    expect([1, 2, 3, 4, 5].map((difficulty) => pointsForAnswer(difficulty, true))).toEqual([10, 20, 50, 100, 150]);
    expect(pointsForAnswer(5, false)).toBe(0);
  });

  it("rejects question counts that cannot be shared evenly", () => {
    expect(hasFairQuestionCount(6, 3)).toBe(true);
    expect(hasFairQuestionCount(5, 2)).toBe(false);
    expect(hasFairQuestionCount(0, 2)).toBe(false);
    expect(hasFairQuestionCount(2, 0)).toBe(false);
  });

  it("rotates turns in participant order", () => {
    expect([0, 1, 2, 3, 4].map((turn) => playerIndexForTurn(turn, 3))).toEqual([0, 1, 2, 0, 1]);
  });

  it("assigns shared ranks to ties, including zero-point scores", () => {
    expect(sharedRanks([{ name: "A", points: 50 }, { name: "B", points: 50 }, { name: "C", points: 10 }])).toEqual([
      { name: "A", points: 50, rank: 1 },
      { name: "B", points: 50, rank: 1 },
      { name: "C", points: 10, rank: 3 },
    ]);
    expect(sharedRanks([{ name: "A", points: 0 }, { name: "B", points: 0 }]).map((entry) => entry.rank)).toEqual([1, 1]);
  });

  it("picks two wrong options for the 50% helper and never removes the correct one", () => {
    const options = [
      { id: "o1", correct: true },
      { id: "o2", correct: false },
      { id: "o3", correct: false },
      { id: "o4", correct: false },
    ];
    const eliminated = pickFiftyFiftyEliminations(options, () => 0);
    expect(eliminated).toHaveLength(2);
    expect(eliminated).not.toContain("o1");
    expect(new Set(eliminated).size).toBe(2);
  });
});