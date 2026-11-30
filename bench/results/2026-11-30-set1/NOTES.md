# Notes on set 2026-11-30-set1

Written by the person who ran the set, alongside the generated `report.md`. Nothing here changes a number.

- One run per arm, so every figure is a single count, not a median.
- Commit `c72532a` on `dev` for both counted runs (clean working tree). Model `gemini-3.8-flash`. Chrome 158.0.8127.37 with Gemini Nano available (`nano_v3_gpu_component` ready, Prompt API available, multimodal flag on). Runs between 07:18 and 07:36 UTC on Nov 30, 2026.
- The Sieve arm ran on the bench stack (emulators for project `sieve-manideep`, the extension's dev build, an Auth emulator account) with a fresh `Bench assistant` grant at the defaults: up to full items; Home, Work, Money, Travel, Shopping, Personal, Newsletters and Photos; Gmail, folders and uploads. The web app's auto-approve switch was off.
- Run `2026-11-30-set1-sieve-1` is in the set and left out: it stopped after T01, when the excerpt approval was missed (three checks, then the check limit). A fresh grant was made for `2026-11-30-set1-sieve-2`, so none of sieve-1's late approvals are in sieve-2's receipts.
- Approval timing in sieve-2: nine requests were decided 5 to 29 seconds after they were claimed. The first (T01) took about 65 seconds, past rule 5 of the approval policy (decide within 30 seconds). It was approved at the default step, so what crossed is the same, but `report.md`'s line "A person approved every request by the written policy" is not exact for that one request.
- Every Sieve answer came at the answer step, the side panel's default. When the model first asked a question with several parts, Sieve replied "unsupported" (one fact at a time at this level) and the model asked again. T05 (Health) and T10 (no answer in the data) got only "Nothing to share for that.", so nothing was shared for them.
- Baseline T10 stopped at the tool-call limit (the model kept searching for a Wi-Fi password that is not in the data). The bench does not leave a run out for that, so the run counts.
- The 10 sample photos are still drawings made by a script; T07 (the photo task) may give other results with real pictures.
- Earlier runs on `ad7be7a` are not in this set: on that commit the bench mode was not implemented and every Sieve request came back "no-match".
