# Contributing to Sieve

Thanks for helping. Sieve is small and moves fast, so short pull requests with a clear reason work best.

## When pull requests get reviewed

Sieve is an entry in Google's #BuildHybridAI 2026 hackathon, and judging runs until December 16, 2026. Pull requests are welcome any time; ones opened before then are reviewed and merged after judging ends.

## Your first pull request

1. Pick an issue and comment that you're taking it, so two people don't do the same work. New to the code? Start with `good first issue`. Experienced? Look at `intermediate` and `advanced`, and filter by area: `area: on-device AI`, `area: search and retrieval`, `area: privacy and security`, `area: agents and MCP`, `area: infra and deploy`, `area: Chrome extension`, `area: web app` or `area: evals and research`. Want Sieve to run on another local model? See `model support`.
2. Fork the repository, clone your fork, and make a branch from `dev`.
3. Set up as below, make the change, and run `npm run check`.
4. Open the pull request against `dev`, say which issue it closes (`Closes #12`), and add a screenshot if anything visible changed.

Stuck? Ask in the issue. Small questions are welcome.

## Before you start

- Look at the open issues, especially the ones labelled `good first issue`.
- For anything bigger than a fix, open an issue first so we can agree on the approach.

## Set up

Follow [Run it locally](docs/DETAILS.md#run-it-locally). You need Node 24, Python 3.13 and Java 21 for the emulators. Gemini Nano is optional: without it the Playground runs its sample data in the cloud, and every automated test uses a stand-in model.

## Make a change

1. Branch from `dev` and open your pull request against `dev`. `main` holds only what is deployed.
2. Run `npm run check` before you push: type check, lint, tests and the repository checks.
3. Add or update a test for what you changed.
4. Use invented data only. No real names, emails, addresses or numbers in code, tests or fixtures.
5. Keep copy short and plain, with no em dashes. The repository check enforces it.

## What we will not merge

- Anything that sends a person's own data to a cloud model without their approval, or weakens a privacy rule.
- New runtime dependencies without a reason in the pull request.
- Raised size budgets or loosened checks without a discussion first.

## Reporting a security problem

Please don't open a public issue. See [SECURITY.md](SECURITY.md).
