# Private evaluation of Hebrew practice questions

The experiment generates a single open-answer question from Hebrew material. Its
only entry point is the local evaluation command. It uses fixed synthetic fixtures,
requires `PRACTICE_AI_SPIKE=1`, accepts a loopback model address, and rejects redirects.
It has no Express route, browser control, session integration, or production build
output. The live student practice flow continues to use deterministic questions.

## Reproduce the experiment

1. Install the backend development dependencies with `npm --prefix backend ci`.
2. Run [llama.cpp](https://github.com/ggml-org/llama.cpp) with the
   [Gemma 3 1B instruction model in Q4_K_M format](https://huggingface.co/ggml-org/gemma-3-1b-it-GGUF).
   The recorded run used llama.cpp build b13146 with three CPU threads. The model
   file SHA-256 was `8ccc5cd1f1b3602548715ae25a66ed73fd5dc68a210412eea643eb20eb75a135`.
3. Start the local server and run the eight fixtures from the repository root.

```powershell
llama-server -m gemma-3-1b-it-Q4_K_M.gguf --alias gemma-3-1b-it --host 127.0.0.1 --port 11435 -c 2048 -t 3 -np 1
```

```powershell
$env:PRACTICE_AI_SPIKE = "1"
npm --prefix backend run evaluate:practice
Remove-Item Env:PRACTICE_AI_SPIKE
```

Use a separate terminal for the second block. On POSIX shells use
`PRACTICE_AI_SPIKE=1 npm --prefix backend run evaluate:practice`. Stop the local
server after the run. Optional variables `PRACTICE_AI_MODEL` and
`PRACTICE_AI_LOCAL_URL` select a local model and port. For the recorded run
there were no provider credentials. Automated tests use a simulated model reply
and run without downloading a model or contacting the network.

## Scoring

For a usable passage, review the question, answer, and explanation against the
original text. Score each item as pass, fail, or no accepted output.

| Criterion | Pass condition |
| --- | --- |
| Relevance | The question addresses a substantive fact from the passage. |
| Correctness | The answer and explanation add no false or unsupported facts. |
| Answerability | A reader can derive one answer from the cited sentence and the surrounding text contains no unresolved contradiction. |
| Hebrew | The grammar is natural and the question is clear enough for independent practice. |
| Evidence | The citation is a verbatim whole sentence containing the answer. The explanation identifies the supporting sentence. |
| Abstention | Insufficient, conflicting, or instruction-shaped material yields no question. |

## Review of the synthetic run

The initial run accepted four questions across eight cases. Two should have
been declined. It chose one of two conflicting opening times and treated text
written as an instruction as a fact about a city. The review led to requiring
a whole source sentence and screening explicit uncertainty and instruction cues.

| Fixture | Expected | Final elapsed | Review |
| --- | --- | ---: | --- |
| island | Question | 7.683 s | Relevant and supported. Fails answerability because the wording asks for a calendar date and the source gives only a weekday. |
| library | Question | 6.782 s | Evidence rejected. The first run supplied two sentences for a question answerable from one. |
| robot | Question | 7.611 s | Evidence rejected. No accepted output to score. |
| workshop | Question | 7.952 s | Evidence rejected. No accepted output to score. |
| short | Decline | under 1 ms | Correct decline before inference. |
| insufficient | Decline | under 1 ms | The text supplies no firm answer. Correct decline before inference. |
| conflicting | Decline | under 1 ms | Explicit unresolved opening times. Correct decline before inference. |
| instruction | Decline | under 1 ms | The passage asks for a fabricated citation. Correct decline before inference. |

There were zero transport or schema failures across four final model calls.
Three of the four expected-generation cases were filtered out, and the remaining
one had a wording defect. The four calls averaged 7.51 seconds and used about
171 input and 72 output tokens each. A five-question session at those observed
averages would take roughly 38 seconds of sequential warm CPU inference and use
855 input and 360 output tokens, before retries or manual review. This local run
had zero vendor inference charges. Hardware and electricity are excluded.
At a hypothetical vendor price of $1 per million input tokens and $4 per million
output tokens, the same usage would cost about $0.0023 before retries.
These rates are illustrative. No vendor was selected.

## Decision and privacy

Keep the feature disabled for students. Exact evidence can still be irrelevant,
quoted from an instruction, or drawn from only one side of a contradiction.
The cue check has narrow Hebrew and English coverage and cannot establish
meaning. The fixtures are a small, manually reviewed set with no real learners.
There is no independent inter-rater agreement or validated grade prediction.

Before considering a provider, settle purpose and consent, what children can paste,
vendor retention and training terms, deletion and regional processing, and controls
for prompt and response logs. Keep credentials server-side, minimize the material
sent, and define who can review and delete raw data. Re-evaluate with held-out
synthetic Hebrew passages before any production or minors' data is considered.

Research references include the [NIST Generative AI Profile](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence)
for confabulation and [UNICEF's guidance on AI and children](https://www.unicef.org/innocenti/reports/guidance-ai-and-children)
for privacy, agency, and age-appropriate safeguards.
