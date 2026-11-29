# Contributing to Sieve

Thanks for helping. Sieve is small and moves fast, so short pull requests with a clear reason work best.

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
