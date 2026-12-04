import { afterEach, describe, expect, it, vi } from "vitest";
import { parseLlmModel, translateQuestion } from "./llm-translation";

const translatedJson = JSON.stringify({
  text: "Una domanda tradotta?",
  answers: ["Corretta", "Errata 1", "Errata 2", "Errata 3"],
});

const providerResponses = {
  openai: { choices: [{ message: { content: translatedJson } }] },
  mistral: { choices: [{ message: { content: translatedJson } }] },
  anthropic: { content: [{ type: "text", text: translatedJson }] },
  gemini: { candidates: [{ content: { parts: [{ text: translatedJson }] } }] },
  ollama: { message: { content: translatedJson } },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("LLM model identifiers", () => {
  it.each([
    ["openai/gpt-4o", "openai", "gpt-4o"],
    ["anthropic/claude-sonnet-4-5", "anthropic", "claude-sonnet-4-5"],
    ["gemini/gemini-2.5-flash", "gemini", "gemini-2.5-flash"],
    ["mistral/mistral-large-latest", "mistral", "mistral-large-latest"],
    ["ollama/library/llama3.2", "ollama", "library/llama3.2"],
  ])("parses %s", (input, provider, model) => {
    expect(parseLlmModel(input)).toEqual({ provider, model });
  });

  it("rejects identifiers without a supported provider", () => {
    expect(() => parseLlmModel("gpt-4o")).toThrow();
    expect(() => parseLlmModel("other/model")).toThrow();
  });

  it.each(Object.entries(providerResponses))("extracts %s provider translations", async (provider, responseBody) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(responseBody), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    if (provider === "ollama") vi.stubEnv("OLLAMA_BASE_URL", "http://ollama.test:11434");

    const result = await translateQuestion({
      modelId: `${provider}/model-name`,
      token: provider === "ollama" ? null : "test-token",
      sourceLanguage: "en",
      targetLanguage: "it",
      text: "A question to translate?",
      answers: ["Correct", "Wrong one", "Wrong two", "Wrong three"],
    });

    expect(result).toEqual({ text: "Una domanda tradotta?", answers: ["Corretta", "Errata 1", "Errata 2", "Errata 3"] });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});