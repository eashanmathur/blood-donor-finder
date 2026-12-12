# Code0 usage log

## 1. Model review
Asked: review the three models and constants for missing validations, indexes and mismatches.
Code0: ran a PR Reviewer sub-agent and checked its findings against the code. Found 17 issues.
I verified: accepted the registration number uniqueness, hospital field cleanup, future donatedOn, rejection reason, city list and three indexes. Moved the hospital check, mass-assignment protection and donation sync to controllers and services. Disagreed on password minlength: hashing in a pre-save hook runs after validation, so minlength still checks the real password.
Outcome: models updated in commit "Add models with validation, city list and indexes after Code0 review".

## 2. Authentication security review
Asked: review the auth code for security problems, with file, line and severity.
Code0: ran a Security Reviewer sub-agent, found 1 high, 3 medium and 4 low issues, and confirmed the non-string bypass by running the validators in memory.
I verified: fixed rate limiting, non-string input, registration number squatting (unique only for approved hospitals), JWT secret length, helmet, CORS origin and the 72-byte bcrypt limit. Deferred the approved-hospital check to the requests step. Kept email enumeration on signup, token revocation and email/phone verification as documented limitations.
Outcome: tested with curl (password as a number now gives 400, the 21st login attempt gives 429).

## 3. Writing unit tests for the matching rules
Asked: write Jest unit tests for matchingService.js covering all 8 blood groups, one-way compatibility rules, unknown groups, the 90/120-day gaps, boundary days and the MongoDB eligibility filter, using a fixed "now".
Code0: made a plan, and after approval Claude Code created tests/matchingService.test.js with 61 tests. It wrote the compatibility table out separately in the test instead of importing it, so a wrong entry in the service would fail.
I verified: ran the tests (61 passed), then planted two bugs by hand (A+ added to the A- donor list, and <= changed to < on the eligibility boundary). 9 tests failed, which proved the tests catch real mistakes. Reverted, and all 61 passed again.
Outcome: matching rules covered by 61 passing unit tests.
## 4. Integration tests for the full workflow
Asked: write supertest + mongodb-memory-server tests for the full request lifecycle, permissions, matching rules and validation, touching only server/tests/.
Code0: created tests/workflow.test.js with 16 tests. It stayed inside tests/ as told and reported two blockers instead of editing src: a duplicate requireApprovedHospital declaration in auth.js (a real bug I introduced while editing), and a MongoDB connection error under Jest on Node 26.
I verified: removed the duplicate function myself and added --experimental-vm-modules to the test script, since Jest could not connect to MongoDB on Node 26 without it. All 80 tests pass.
Outcome: the full backend workflow is covered by automated tests against a throwaway database.

## 5. Building the role-based frontend pages
Asked: build seven pages (donor profile, feed, new request, my requests, request detail, hospital queue, admin approvals) following the existing api.js, AuthContext, Field, BloodGroupTag and CSS patterns, without touching server code, styles or existing components.
Code0: read the backend routes first, planned 8 tasks, built them on a separate branch (code0/client-remaining-pages), and ran lint and build. It reported two lint errors in AuthContext.jsx, a file I had written, and left them alone because I had told it not to edit existing files.
I verified: fixed both lint errors myself (loading state now starts from whether a token exists, and a documented disable comment for the hook export), then walked through the whole flow in the browser as family, hospital, donor and admin. Everything worked.
Outcome: merged into main through pull request #1.
