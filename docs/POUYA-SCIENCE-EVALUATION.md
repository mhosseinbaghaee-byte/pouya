# Pouya live educational evaluation

The repository previously referenced four rounds totalling 61 designed scenarios, but the exact historical prompts were not available in the current repository or retrievable conversation context. To avoid pretending to rerun unavailable material, `scripts/pouya-science-eval.mjs` defines a **new, explicit 61-case replacement suite**.

## Coverage

| Area | Cases |
|---|---:|
| Mathematics | 20 |
| Physics | 18 |
| Chemistry | 19 |
| Multi-turn context retention | 4 |
| **Total** | **61** |

The first 57 questions run in isolated conversations. The final four run in one conversation and test a change of topic followed by return to the original algebra problem.

## Execution

The GitHub Actions CI workflow runs this suite against the feature branch's Vercel preview after the ordinary UI smoke test. It spaces requests to reduce provider rate-limit pressure. The application uses its configured model-provider fallback order; no key or environment variable is added by this test.

## Scoring limitations

This is a deterministic answer-pattern smoke evaluation, not an independent expert review of every explanation. A case passes when the response contains the expected numeric result or key scientific concept. It does not fully grade derivation quality, completeness, pedagogy, citation quality, or subtle scientific nuance. The 4-turn context cases are stricter continuity checks.

The test runner prints all responses (truncated per answer), pass/fail totals, and category-level scores. A passing threshold is 85% overall, with all four context cases required to pass. Any result must be interpreted alongside manual review and the separate real-device TinyASR microphone tests.
