# Code0 usage log

## 1. Model review
Asked: review the three models and constants for missing validations, indexes and mismatches.
Code0: ran a PR Reviewer sub-agent and checked its findings against the code. Found 17 issues.
I verified: accepted the registration number uniqueness, hospital field cleanup, future donatedOn, rejection reason, city list and three indexes. Moved the hospital check, mass-assignment protection and donation sync to controllers and services. Disagreed on password minlength: hashing in a pre-save hook runs after validation, so minlength still checks the real password.
Outcome: models updated in commit "Add models with validation, city list and indexes after Code0 review".