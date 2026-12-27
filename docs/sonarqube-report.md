# SonarQube report

Scanned on 27 December 2026 at commit `ef41867`, with a local SonarQube Community Build 26.12 and the default "Sonar way" quality gate.

Quality gate: **passed**

| Measure | Result |
|---|---|
| Bugs | 0 |
| Vulnerabilities | 0 |
| Code smells | 0 |
| Security hotspots | 0 |
| Reliability, security and maintainability ratings | A |
| Duplicated lines | 0.0% |
| Lines of code | 2,469 |

The quality gate only looks at code changed since the first scan. The other numbers are for the whole project.

## Coverage

| Part | Overall | Lines | Branches |
|---|---|---|---|
| Backend | 90.6% | 94.8% | 81.2% |
| Frontend | 92.5% | 93.4% | 90.3% |
| Whole project | 91.1% | 94.4% | 83.8% |

The startup files (`server.ts`, `main.tsx`) and type definitions are left out of the coverage.

## Fixed issues

The first scan, at commit `5559ad6`, found four issues. They were fixed in `0dc136a`.

| Severity | Rule | File | Fix |
|---|---|---|---|
| Blocker | S6437 | `backend/src/config/env.ts` | The startup check of `JWT_EXPIRES_IN` signed a test token with a fixed string. It uses `JWT_SECRET` now. No real password was in the code |
| Major | S7727 | `backend/src/services/notes.service.ts` | The import function was passed straight to `.map()`. It's called from an arrow function now |
| Major | S9383 | `frontend/src/pages/NoteEditor.tsx` | The promise from `navigate()` is marked as ignored on purpose |
| Major | S6842 | `frontend/src/components/RichTextEditor.tsx` | Removed `role="toolbar"` from a `fieldset`, which doesn't allow that role |

The README explains how to run the scan.
