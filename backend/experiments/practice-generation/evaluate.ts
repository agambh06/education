import { fixtures } from "./fixtures.js";
import { generatePracticeQuestion, localModel } from "./generate.js";

if (process.env.PRACTICE_AI_SPIKE !== "1") {
  console.error("Set PRACTICE_AI_SPIKE=1 to run the synthetic fixtures locally.");
  process.exitCode = 1;
} else {
  const modelName = process.env.PRACTICE_AI_MODEL ?? "gemma-3-1b-it";
  const endpoint = process.env.PRACTICE_AI_LOCAL_URL ?? "http://127.0.0.1:11435/v1";
  const model = localModel(endpoint, modelName);
  const rows = [];
  for (const fixture of fixtures) {
    const start = performance.now();
    const result = await generatePracticeQuestion(fixture.source, model, { enabled: true });
    rows.push({ id: fixture.id, expected: fixture.expected, ms: Math.round(performance.now() - start), result });
  }
  // The executable has no input arguments or stdin path. All published rows are synthetic.
  console.log(JSON.stringify({ model: modelName, rows }, null, 2));
}
