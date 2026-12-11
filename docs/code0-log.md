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