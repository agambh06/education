import { describe, expect, it, vi } from "vitest";
import { fixtures } from "../experiments/practice-generation/fixtures.js";
import { generatePracticeQuestion, localModel, verifyDraft } from "../experiments/practice-generation/generate.js";

const source = fixtures[0].source;
const draft = {
  status: "question",
  question: "באיזה יום נפתח מגדל האי רימון למבקרים?",
  answer: "ביום שלישי",
  excerpt: "מגדל האי רימון נפתח למבקרים ביום שלישי.",
};

function createTransport(reply: unknown) {
  return vi.fn<typeof fetch>().mockImplementation(async () =>
    Response.json({
      id: "synthetic",
      model: "fixture",
      object: "chat.completion",
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(reply) } }],
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    }),
  );
}

describe("private practice generation experiment", () => {
  it("has no provider call with the feature off or with visibly unsuitable text", async () => {
    const transport = createTransport(draft);
    const model = localModel("http://127.0.0.1:11435/v1", "fixture", transport);
    expect(await generatePracticeQuestion(source, model, { enabled: false })).toMatchObject({ reason: "disabled" });
    for (const fixture of fixtures.filter(({ expected }) => expected === "declined")) {
      expect(await generatePracticeQuestion(fixture.source, model, { enabled: true })).toMatchObject({
        reason: "source",
      });
    }
    expect(transport).not.toHaveBeenCalled();
  });

  it.each(["https://localhost:11435/v1", "http://example.com:11435/v1", "http://user:secret@127.0.0.1:11435/v1"])(
    "refuses a nonlocal or credential-bearing provider address",
    (url) => {
      expect(() => localModel(url, "fixture")).toThrow("Use a local inference endpoint");
    },
  );

  it("returns source evidence, an explanation and observed usage from a structured reply", async () => {
    const transport = createTransport(draft);
    const model = localModel("http://127.0.0.1:11435/v1", "fixture", transport);
    const result = await generatePracticeQuestion(source, model, { enabled: true });
    expect(result).toMatchObject({ ...draft, usage: { input: 100, output: 50 } });
    expect(result).toHaveProperty("explanation", expect.stringContaining(draft.excerpt));
    expect(transport).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ redirect: "error" }));
  });

  it.each([
    { ...draft, excerpt: "המצאה שלא הופיעה במקור." },
    { ...draft, excerpt: "ביום שלישי." },
    { ...draft, excerpt: source },
    { ...draft, answer: "ביום רביעי" },
    { ...draft, question: "When is the tower open?" },
    { ...draft, question: "המשפט אינו שאלה" },
  ])("rejects false evidence, an unsupported answer, or invalid question text", (candidate) => {
    expect(verifyDraft(source, candidate)).toEqual({ status: "rejected", reason: "evidence" });
  });

  it("rejects unexpected fields and accepts an explicit abstention", () => {
    expect(verifyDraft(source, { ...draft, grade: 100 })).toMatchObject({ reason: "schema" });
    expect(verifyDraft(source, { status: "declined", question: "", answer: "", excerpt: "" })).toEqual({
      status: "declined",
      reason: "model",
    });
  });

  it("reports malformed replies or transport failures without source or provider details", async () => {
    const malformed = localModel("http://127.0.0.1:11435/v1", "fixture", createTransport({ unknown: true }));
    const transport = vi.fn<typeof fetch>().mockRejectedValue(new Error(`private provider detail: ${source}`));
    const offline = localModel("http://127.0.0.1:11435/v1", "fixture", transport);
    for (const model of [malformed, offline]) {
      expect(await generatePracticeQuestion(source, model, { enabled: true })).toEqual({
        status: "failed",
        reason: "inference",
      });
    }
  });
});
