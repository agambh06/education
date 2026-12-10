# Automated test coverage

This inventory covers the working behaviors exposed by the application and its
HTTP API. The checks use synthetic records and isolated services.

| Area | Existing automated coverage | Added or strengthened in this audit |
| --- | --- | --- |
| Account and session | Registration, validation, duplication, rollback, login, expiry, logout, session restoration, student independence, and denial tests in auth, session, and App suites. | Invalid stored credentials fail closed without creating a session. |
| Navigation and role dashboards | App tests cover role-specific pages and navigation. Icon scripts cover headings and accessible controls. | Mobile drawer navigation, Escape dismissal, theme and logout callbacks. |
| School assignments | Assignment service, HTTP and PostgreSQL tests cover publication, ownership, completion, missing records and rollback. App tests cover filters, retries and mutations. | All denied account roles assert reads and writes make no store call. Teacher demo form verifies required fields and its publish/draft callbacks. |
| School structure | Route tests cover signed-in student reads, parent session, missing authentication and server errors. | Invalid filters on all three routes and real database coverage for teacher, student, admin, parent pending/verified/revoked links and class or subject isolation. |
| Legacy exams | HTTP tests cover scoped lists, publishing, invalid fields, preparing, completing and missing or foreign records. UI tests cover loading, retry, empty and ready states. | Existing tests retained. |
| Independent practice | UI, validation, deterministic grading, persistence and migration tests cover the private demo and account flow, material changes, history, concurrent retries and inaccessible records. | AI research runner has regression tests for disabled operation, unsuitable sources, malformed responses, nonlocal endpoints and fabricated evidence. |
| Parent data and reminders | Parent-link and reminder integration tests cover lifecycle and consent. UI and service tests cover disabled settings, retries, explicit demo UI, stale responses and child switching. | Existing tests retained. |
| Messaging | HTTP, database and component suites cover listing, reading, writing, access denial, failure and stale responses. | Existing tests retained. |
| Shared browser API | Existing service tests cover credentialed requests, mapping, denial and failed requests. | Direct coverage of request headers, abort signals, no-content responses, JSON and non-JSON errors. |
| PWA and deployment | Script suites cover API configuration, manifest, offline shell, update lifecycle and exclusions. Deployment smoke tests cover compiled startup, CORS and error handling. | The default frontend test command now discovers all standalone suites, including the previously opt-in assignment mapper and PWA regressions. |
| Calendar and school demonstrations | Calendar navigation and layout are exercised by App tests. Role/dashboard smoke tests cover visible sample information and actions. | Demo assignment validation has component tests. Placeholder actions without implementation have no behavioral contract. |
| Runtime/API foundations | Health and readiness, invalid configuration, rate limits, JSON size, unknown routes, CORS, and no-cache behavior have tests. | Existing tests retained. |

No persisted calendar, production teacher publishing, live parent progress,
or reminder delivery behavior is available to test. Browser simulations cover
component interactions. Production PWA install and actual browser/assistive
technology checks remain documented in the [frontend guide](../frontend/README.md).

## Running the suites

Use Node.js 24. Install the separate packages with `npm --prefix frontend ci`
and `npm --prefix backend ci`.

- `npm test` runs frontend component and script suites, then backend TypeScript,
  API, and unit tests. No model download or external service is needed.
- `npm run test:integration` requires the [isolated PostgreSQL database](../README.md#isolated-postgresql-integration-tests).
  It applies tracked migrations in a disposable schema.
- `npm run build` compiles both packages. Follow it with
  `npm run test:deployment` and `npm --prefix frontend run test:pwa` to verify
  the built artifacts.
- `npm --prefix frontend run format:check` checks frontend formatting.

GitHub Actions uses these entry points. The inference test with real model
weights is intentionally an [optional local research run](practice-ai-evaluation.md).
