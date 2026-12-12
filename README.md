# Blood Donor Finder

When someone in India needs blood urgently, the family usually forwards the same message to every WhatsApp group they are in. Nobody can tell whether the request is real, whether a reply is from someone who can actually donate, or whether the need was met hours ago.

Blood Donor Finder replaces that with one flow. A family posts a request at a hospital, the hospital confirms it is genuine, and only donors whose blood group is compatible and who are medically allowed to donate again get to see it. The hospital then records who actually donated, which updates each donor's history and the date they can give again.

Built with the MERN stack (MongoDB, Express, React, Node.js) as the technical task for the Software Developer Intern role at Frigga Cloud Labs.

## Contents

- [Features](#features)
- [Technologies](#technologies)
- [Architecture](#architecture)
- [Setup and installation](#setup-and-installation)
- [Running the app](#running-the-app)
- [Screenshots](#screenshots)
- [Testing](#testing)
- [Security decisions](#security-decisions)
- [Known limitations](#known-limitations)
- [AI development experience with Code0](#ai-development-experience-with-code0)
- [API reference](#api-reference)

## Features

There are three kinds of account.

A person (role `user`) can be a donor, a family member asking for blood, or both:

- Create a donor profile with blood group, sex, city and the date of their last donation.
- See "You can donate now" or the exact date they become eligible again.
- Switch themselves off as unavailable without deleting the profile.
- See verified requests in their city that their blood can go to, sorted critical first, then urgent, then normal.
- Tap "I can donate" on a request. Only then do the family and the hospital see their name and phone number.
- Earn badges for confirmed donations: First Drop (1), Lifesaver (3), Hero (5) and Legend (10).
- Post a blood request at an approved hospital (at most 3 open at a time), follow its status, and cancel it.

A hospital (role `hospital`) signs up with its registration number and stays pending until an admin approves it. Once approved, it can:

- Verify or reject requests sent to it (a rejection needs a reason).
- See which donors responded, with phone numbers.
- Mark a request fulfilled and tick the donors who actually gave blood.

An admin (role `admin`) approves or rejects hospital accounts. Admins can't sign up through the app; they are created with a script.

### The matching rules

Compatibility follows the standard red cell table. O- can give to everyone and AB+ can receive from everyone. The rules only work one way: an A- patient can receive O- or A- blood, never A+.

| Patient | Can receive from |
|---|---|
| O- | O- |
| O+ | O-, O+ |
| A- | O-, A- |
| A+ | O-, O+, A-, A+ |
| B- | O-, B- |
| B+ | O-, O+, B-, B+ |
| AB- | O-, A-, B-, AB- |
| AB+ | all eight groups |

The gap between whole-blood donations uses the Indian NBTC guidance: 90 days for men and 120 for women. Donors who chose "other" or have no value stored get the longer 120-day gap. The values live in one place, `server/src/config/constants.js`.

Matching happens in a single MongoDB query (compatible group, same city, available, and last donation older than the gap for their sex), so the database does the filtering and can use the `bloodGroup + city` index.

### Request lifecycle

```
pending_verification --> verified --> fulfilled
         |                  |
         v                  v
      rejected          cancelled (by the family, also possible while pending)
```

Only `verified` requests reach the donor feed.

## Technologies

| Part | What I used |
|---|---|
| Database | MongoDB Atlas (free M0 cluster), Mongoose 9 |
| Backend | Node.js 26, Express 5, express-validator, jsonwebtoken, bcryptjs, helmet, express-rate-limit, cors |
| Frontend | React with Vite 8, React Router, Axios, plain CSS, Atkinson Hyperlegible font |
| Testing | Jest 30, Supertest, mongodb-memory-server |
| Code quality | ESLint (client) |
| AI tooling | Code0 (CodeZero AI IDE) VS Code extension with Claude Code as the agent |

Node 26 has `--env-file` and `--watch` built in, so the server doesn't need dotenv or nodemon.

## Architecture

```
React (Vite, port 5173)  --/api-->  Express (port 4000)  -->  MongoDB Atlas
                         dev proxy
```

In development Vite forwards every `/api` call to the backend, so the React code never contains a full server URL.

```
blood-donor-finder/
  client/
    src/
      api.js              Axios instance that attaches the login token
      context/            AuthContext: the logged-in user, login, register, logout
      components/         Layout, ProtectedRoute, Field, BloodGroupTag
      pages/              one file per screen
  server/
    src/
      app.js              Express app (no listening, so tests can import it)
      server.js           connects to MongoDB, then starts listening
      config/             database connection and shared constants
      routes/             URL to handler mapping
      middleware/         auth, role checks, validation, error handler
      validators/         express-validator rules per route
      controllers/        read the request, call logic, send the response
      services/           matching rules (compatibility, eligibility)
      models/             User, Donor, BloodRequest
      utils/              AppError, token signing, badges
    scripts/createAdmin.js
    tests/                unit and integration tests
  docs/
    code0-log.md          notes on every Code0 task
    screenshots/
```

A request passes through the server in this order: route, then middleware (login check, role check, input validation), then controller, then service and model. Every error ends up in one error handler that always answers in the same shape, `{ message, errors }`, so the frontend can show a field's message right under that field.

### Data model

- `users`: name, email (unique), hashed password, phone, city, role, and for hospitals a registration number and approval status. Hospitals are users with a role instead of a separate collection, because they log in exactly like everyone else.
- `donors`: one per user, with blood group, sex, city, last donation date, availability and a list of confirmed donations. Donations are stored inside the donor because they are only ever read together with that donor.
- `bloodrequests`: who asked, which hospital, patient name, blood group, units, urgency, needed-by date, notes, status, the donors who responded and the donors the hospital confirmed.

## Setup and installation

You need Node.js 22.12 or newer (I developed on 26), Git, and a free MongoDB Atlas cluster.

1. Clone the repo.

   ```bash
   git clone https://github.com/eashanmathur/blood-donor-finder.git
   cd blood-donor-finder
   ```

2. Install both halves.

   ```bash
   cd server && npm install
   cd ../client && npm install
   ```

3. Create the server's environment file.

   ```bash
   cd ../server
   cp .env.example .env
   ```

   Fill in `server/.env`:

   | Variable | Value |
   |---|---|
   | `PORT` | 4000 |
   | `MONGODB_URI` | your Atlas connection string, ending in `/blood_donor_finder` |
   | `JWT_SECRET` | a random string of at least 32 characters, for example from `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `JWT_EXPIRES_IN` | 7d |
   | `CLIENT_URL` | http://localhost:5173 |

   In Atlas, allow your IP address under Network Access.

4. Create an admin account.

   ```bash
   npm run create-admin -- admin@example.com a-strong-password
   ```

## Running the app

Use two terminals.

```bash
# terminal 1
cd server
npm run dev
```

```bash
# terminal 2
cd client
npm run dev
```

Open http://localhost:5173.

To try the whole flow:

1. Register a hospital account (choose "I represent a hospital").
2. Log in as the admin and approve it.
3. Register a person, create a donor profile, and log out.
4. Register a second person and post a request at the hospital.
5. Log in as the hospital and verify the request.
6. Log in as the donor, open "Requests near you" and tap "I can donate".
7. Log in as the hospital, tick the donor and mark the request fulfilled.
8. The donor's profile now shows the First Drop badge and the next eligible date.

## Screenshots

| Screen | |
|---|---|
| Donor profile, eligible | ![Donor profile](docs/screenshots/app-01.png) |
| Family's request, waiting for the hospital | ![New request](docs/screenshots/app-02.png) |
| Hospital verifying a request | ![Hospital verification](docs/screenshots/app-03.png) |
| Donor feed after responding | ![Donor feed](docs/screenshots/app-04.png) |
| Hospital confirming the donor | ![Fulfil request](docs/screenshots/app-05.png) |
| Donor profile with the First Drop badge | ![Badge](docs/screenshots/app-06.png) |
| Admin approving hospitals | ![Admin approvals](docs/screenshots/app-07.png) |

## Testing

```bash
cd server
npm test
```

80 tests run in about 8 seconds. The first run also downloads a MongoDB binary (around 100 MB) for the in-memory test database, so it takes longer once.

- 64 unit tests in `tests/matchingService.test.js` cover the compatibility table for all eight groups (including the one-way rules), unknown groups, the 90 and 120 day gaps, the exact boundary day, and the MongoDB eligibility filter. Every test passes a fixed date, so results never depend on the day you run them.
- 16 integration tests in `tests/workflow.test.js` send real HTTP requests to the Express app with Supertest. They run against a temporary in-memory MongoDB, so they never touch Atlas. They cover the whole request lifecycle, permissions (401 and 403 cases, a pending hospital trying to verify, a signup trying to set `"role": "admin"`), matching through the API, and validation errors.

I checked that the tests can actually fail. I planted two bugs by hand (A+ added to the A- donor list, and `<=` changed to `<` on the eligibility boundary) and 9 unit tests failed. I removed the approved-hospital check from the verify route and the permission tests failed. Both were reverted afterwards.

On the client, `npm run lint` passes with no errors, and I walked through the full flow in the browser as family, hospital, donor and admin.

Bugs found and fixed along the way:

- Every city was rejected at signup. `CITIES` had been added to the constants file but not to its exports, so the validator checked against `undefined`. Mongoose had silently accepted the empty list, which is why it only showed up at the API.
- `getRecipientGroupsFor` wasn't exported, which would have broken the donor feed. The new unit tests caught it first.
- `requireApprovedHospital` was declared twice in `auth.js`. Node quietly used the second copy; Jest refused to load the file. Code0 reported it while writing the integration tests.
- The login page showed only "Validation failed" for a badly typed email. It now shows the field's own message.
- `mongoose.connect` timed out inside Jest on Node 26. Running Jest with `--experimental-vm-modules` fixed it, and the `test` script includes that flag.

## Security decisions

- Passwords are hashed with bcrypt in a `pre("save")` hook. Validation runs before that hook, so the 8-character minimum is checked on the real password.
- The password field is excluded from queries by default and stripped from every JSON response.
- Signup copies only name, email, password, phone and city from the request body. The role is decided by the server from the account type, so sending `"role": "admin"` has no effect (there's a test for this).
- Every text field is checked to be a string first. Before this fix, sending a number as the password gave different errors for registered and unregistered emails.
- Login and signup allow 20 attempts per IP every 15 minutes.
- Registration numbers only have to be unique among approved hospitals, so an impostor can't block a real hospital by registering its number first. The admin decides between duplicates.
- helmet adds standard security headers, CORS accepts only the client's address, and the server refuses to start with a JWT secret shorter than 32 characters.
- Donors' phone numbers are shown only to the family and the hospital of a request, and only after that donor has responded. The match list shows first names and blood groups only.
- Responding to a request uses one atomic update, so a double click can't add the same donor twice.

## Known limitations

- Hospitals are verified by an admin by hand. A real system would check the registration number against a government registry.
- Email addresses and phone numbers are never verified (no OTP), because that needs a paid SMS or email service.
- The login token is kept in `localStorage`, which any script on the page can read. An httpOnly cookie would be safer.
- Tokens last 7 days and can't be revoked before then.
- The rate limiter counts per IP in memory, so it resets when the server restarts and isn't shared between several servers.
- Marking a request fulfilled updates the donors and the request in two writes, not one transaction.
- Eligibility only looks at the donation gap. Age, weight and haemoglobin limits are not checked.
- The city list is fixed at 15 cities, and phone numbers must be Indian mobile numbers, so a hospital with only a landline can't register.
- The signup form says when an email is already registered, which reveals that the account exists. Rate limiting reduces the risk.
- The Atlas cluster accepts connections from any IP (protected by the database password). A production setup would allow only the server's address.
- Tests need the `--experimental-vm-modules` flag on Node 26 (already in the `test` script).

## AI development experience with Code0

I used Code0 (the CodeZero AI IDE extension) in VS Code with Claude Code as the coding agent, on Sonnet. Code0 indexes the repository and plans work. For review questions I used its Code-Zero agent, which answers without editing anything. For code changes it writes a plan with tasks, and nothing is edited until I approve it. I kept it in "asks first" mode throughout.

My rule was that Code0 could suggest and draft, but I decided and verified. Every review got a written verdict from me (accept, move to a later step, or reject with a reason), and all generated tests were checked by planting bugs to see whether they failed. The full notes are in `docs/code0-log.md`.

What helped most: Code0 read the existing code before answering, and it reported things it couldn't do instead of working around my instructions. When I told it to touch only the tests folder, it stopped and reported a bug in another file instead of editing it. Where it went wrong, it was usually on context it couldn't know, such as the order in which Mongoose runs its hooks.

### Five tasks where I used Code0

1. Reviewing the data models. I asked for a list of missing validations, missing indexes and mismatched fields, with no edits. Code0 ran a reviewer sub-agent and checked its 17 findings against the code. I accepted the registration-number uniqueness, the cleanup of hospital fields on normal users, the future-date check on donations, the required rejection reason, a fixed city list (so "bangalore" and "bengaluru" can't split the donor pool) and three indexes. I moved the hospital check, mass-assignment protection and donation syncing into controllers. I disagreed on one point: it warned that hashing would make the password length check useless, but hashing in a pre-save hook runs after validation, so the check still sees the real password. Screenshot: `docs/screenshots/02-model-review.png`.

2. Security review of authentication. Code0 found 1 high, 3 medium and 4 low issues and confirmed one of them by running the validators in memory. I fixed the missing rate limit, the non-string input leak, registration-number squatting, the short JWT secret check, helmet, the CORS origin and bcrypt's 72-byte limit. I listed email enumeration on signup, token revocation and phone verification under known limitations. Afterwards I confirmed by hand that a numeric password returns 400 and that login attempts start returning 429 once the limit is used up. Screenshot: `docs/screenshots/03-auth-security-review.png`.

3. Unit tests for the matching rules. After I approved its plan, Claude Code wrote 61 tests. It wrote the compatibility table out separately in the test file instead of importing it, so a typo in the service would fail. I then broke the code on purpose and 9 tests failed, which showed the tests catch real mistakes. Screenshots: `docs/screenshots/04-tests-plan.png` and `docs/screenshots/05-tests-catch-bugs.png`.

4. Integration tests for the whole workflow. Code0 wrote 16 Supertest tests against an in-memory MongoDB and kept to my rule of only editing `server/tests/`. It reported two blockers: a duplicate middleware function I had introduced, and a MongoDB connection failure under Jest on Node 26. I removed the duplicate myself and added the `--experimental-vm-modules` flag to the test script. Removing the hospital check from the verify route made the permission tests fail, as they should. Screenshot: `docs/screenshots/06-integration-plan.png`

5. Building the frontend pages. With the login, layout, API client and styles already written by hand, I asked Code0 to build the seven role pages using the same patterns. It read the backend routes first, planned eight tasks and built them on a feature branch (`code0/client-remaining-pages`). It flagged two lint errors in `AuthContext.jsx`, a file I had written and told it not to edit. I fixed those myself, walked through the full flow in the browser for every role, and merged the branch through pull request #1. Screenshots: `docs/screenshots/08-frontend-pages-plan.png` and `docs/screenshots/09-pull-request.png`.

## API reference

All routes are under `/api`. Everything except register, login and the health check needs an `Authorization: Bearer <token>` header.

| Method | Path | Who | What it does |
|---|---|---|---|
| GET | /health | anyone | server and database status |
| POST | /auth/register | anyone | create an account (`accountType`: user or hospital) |
| POST | /auth/login | anyone | get a token |
| GET | /auth/me | logged in | the current user |
| POST | /donors/me | user | create your donor profile |
| GET | /donors/me | user | your profile with eligibility and badges |
| PATCH | /donors/me | user | change availability, city or last donation date |
| GET | /requests/hospitals?city= | logged in | approved hospitals, optionally in one city |
| POST | /requests | user | post a request |
| GET | /requests/mine | user | your requests |
| GET | /requests/feed | user with donor profile | verified requests you can donate to |
| GET | /requests/queue | approved hospital | requests sent to your hospital |
| GET | /requests/:id | family, its hospital, admin | full details with responders |
| GET | /requests/:id/matches | family, its hospital, admin | how many eligible donors match |
| POST | /requests/:id/respond | donor | offer to donate |
| PATCH | /requests/:id/verify | its approved hospital | mark as genuine |
| PATCH | /requests/:id/reject | its approved hospital | reject with a reason |
| PATCH | /requests/:id/fulfill | its approved hospital | confirm donors and close |
| PATCH | /requests/:id/cancel | the family | cancel |
| GET | /admin/hospitals?status= | admin | hospitals by status |
| PATCH | /admin/hospitals/:id/approve | admin | approve a hospital |
| PATCH | /admin/hospitals/:id/reject | admin | reject a hospital |
