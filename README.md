<div align="center">

# Sieve

**Give AI the answer, not your inbox.** Open source under the [Apache 2.0 license](LICENSE).

Gemini Nano finds what a task needs in your email, files and photos, on your own computer.<br>
You see the exact text that would leave, and your AI gets only the line you approve.<br>
Built for #BuildHybridAI 2026 with Firebase AI Logic: Gemini Nano on the device, Gemini in the cloud.

**[Try it on our Mac mini](https://sieve.manideep.info/try)** · [Open Sieve](https://sieve.manideep.info/ask) · [Extension](docs/DETAILS.md#the-extension) · [How it works](https://sieve.manideep.info/how) · [Tests](https://sieve.manideep.info/how#tests) · [Demo video](https://www.youtube.com/watch?v=McFi3c3fc-8)

Works with any AI agent that can add an MCP server by URL: Claude, ChatGPT, Gemini CLI, Cursor, GitHub Copilot and others.

[![GitHub stars](https://img.shields.io/github/stars/1manideep/Sieve?style=flat&logo=github&label=stars&color=e3b341)](https://github.com/1manideep/Sieve/stargazers)
[![BuildHybridAI 2026 entry](https://img.shields.io/badge/%23BuildHybridAI-2026_entry-ff7139)](https://sieve.manideep.info)
[![Gemini Nano on your device](https://img.shields.io/badge/Gemini_Nano-on_your_device-4285f4)](https://sieve.manideep.info/how)
[![Firebase AI Logic hybrid inference](https://img.shields.io/badge/Firebase_AI_Logic-hybrid_inference-ffa000)](docs/DETAILS.md#where-the-firebase-ai-logic-calls-live)
[![License Apache 2.0](https://img.shields.io/badge/license-Apache_2.0-blue)](LICENSE)
[![Live tests, misses included](https://img.shields.io/badge/live_tests-misses_included-2ea44f)](https://sieve.manideep.info/how#tests)

<!-- Swap this picture for the demo video (its thumbnail, linked to YouTube) once the video is public. -->
<a href="https://sieve.manideep.info/playground"><img src="docs/media/sieve-hero.png" alt="Sieve's side panel next to the Playground: Gemini asked what the landlord said about the deposit, and the panel shows the one sentence that would be sent, with Approve and Deny" width="900"></a>

<sub>The Sieve side panel next to the app, with invented sample data.</sub>

</div>

## For judges

Outside AI agents ask; Gemini Nano on your computer decides what they get.

**Measured, one run per arm on 10 tasks with made-up data** ([the table](#the-measured-number)):

Across the 10 tasks, the outside model received 24,604 characters through direct access and 5,021 through Sieve. <!-- bench -->
The hidden instruction reached the model in 1 of 10 tasks through direct access and in 0 of 10 through Sieve. <!-- bench -->
Tasks answered correctly: 8 of 10 through direct access and 10 of 10 through Sieve. <!-- bench -->

**Try it fast.** [Our Mac mini](https://sieve.manideep.info/try): Gemini Nano ready, a demo inbox, files and photos, and Claude connected to Sieve; two seats, about 15 minutes each, no sign-in. Or [Sieve in your own Chrome](https://sieve.manideep.info/ask) (desktop Chrome 139 or later with Gemini Nano) with a local folder. Or watch the [demo video on YouTube](https://www.youtube.com/watch?v=McFi3c3fc-8).

| Criterion | What to look at | Where |
|---|---|---|
| Technological Implementation | All four inference modes, picked per step by a policy; our own `ChromeAdapter` for Gemini Nano; an on-device-only call that the SDK reports as cloud is stopped; an MCP server on Cloud Functions with a Firestore relay, Realtime Database presence and Cloud Messaging | [`policy.ts`](web/src/ai/policy.ts), [`hybrid.ts`](web/src/ai/hybrid.ts), [`device/adapter.ts`](web/src/ai/device/adapter.ts), [`runModel.ts`](web/src/ai/runModel.ts), [`functions/`](functions/) |
| Design | One flow from question to approved line: the step bar, approval in the app or the extension's side panel, a receipt for every share, Ask Gemini with follow-ups | [`web/src/screens/`](web/src/screens/), [`extension/`](extension/) |
| Potential Impact | A direct connector hands whole emails to the model, including mail from strangers; Sieve hands back one approved line. Ten live rounds on a real mailbox went from 5 to 24 of 27 right; search put the right item in front of Nano for 65 of 68 questions | [How Sieve is tested](https://sieve.manideep.info/how#tests), [How we made it better](#how-we-made-it-better) |
| Quality of the Idea | Gemini Nano as the gatekeeper between outside agents and personal data; the need-to-know ladder as separate MCP tools; rules per category; a blocked Health item gets the same reply as one that does not exist | [Technical details](docs/DETAILS.md) |

**The four inference modes,** picked per step by `resolveRoute()` in [`web/src/ai/policy.ts`](web/src/ai/policy.ts):

- `ONLY_ON_DEVICE`: every step that reads your own mail, files or photos: finding the item and writing the answer, the second check, labels, search words, photo captions, the personal details pass and the hidden-instruction check.
- `PREFER_ON_DEVICE`: the same steps on the built-in sample data.
- `PREFER_IN_CLOUD`: Ask Gemini, from text you approved only.
- `ONLY_IN_CLOUD`: sample data when the browser has no Nano (labelled); your own data only if you turn on cloud fallback and allow that request; the built-in demo assistant.

**Firebase AI Logic in the code:**

- [`web/src/ai/init.ts`](web/src/ai/init.ts): `getAI` with `GoogleAIBackend`, behind `initializeAppCheck` with reCAPTCHA Enterprise.
- [`web/src/ai/hybrid.ts`](web/src/ai/hybrid.ts): `buildModel()` creates `new GenerativeModel(ai, params, undefined, adapter)` with `mode: InferenceMode[...]`; every call is `generateContent` or `generateContentStream`, and `response.inferenceSource` is read back.
- [`web/src/ai/device/adapter.ts`](web/src/ai/device/adapter.ts): `SieveDeviceAdapter implements ChromeAdapter`, with warm sessions in [`sessions.ts`](web/src/ai/device/sessions.ts).
- [`web/src/ai/runModel.ts`](web/src/ai/runModel.ts): stops an `ONLY_ON_DEVICE` call that the SDK reports as `in_cloud`. [`trace.ts`](web/src/ai/trace.ts) `modelTrace()` records where each step ran.
- [`web/src/ai/cloudAssistant.ts`](web/src/ai/cloudAssistant.ts): Gemini in the cloud with function calling, calling Sieve's real MCP endpoint.

Why our own adapter: the SDK's built-in one opens a new Prompt API session for every call (about 2 s each) and cannot abort an on-device prompt. With no adapter at all, the SDK would run an `ONLY_ON_DEVICE` call in the cloud, so Sieve always supplies one. ESLint ([`eslint.config.js`](eslint.config.js)) allows `firebase/ai` imports in these four files only and bans `startChat`.

**Check it yourself:** run `grep -rn "firebase/ai" web/src`; with Gemini Nano on, ask a question and watch DevTools Network: no Gemini request goes out until you press Ask Gemini; the step bar shows where each step ran, as the SDK reported it.

**Tests:** 2,614 web unit tests, 307 extension tests, 141 server tests and 59 browser end-to-end tests, run before every deploy, plus the live rounds and the search benchmark above.

**Firebase products:** AI Logic, App Check, Authentication, Firestore, Realtime Database, Cloud Functions, Cloud Messaging, Hosting and the Emulator Suite ([what each does](docs/DETAILS.md#firebase-products-used-and-why)).

**Known limits:**

- Desktop Chrome only (Chrome 139 or later with Gemini Nano); no Android or iOS build.
- Gmail access is in Google's OAuth testing mode, so judges use the Mac mini seats or a local folder.
- A connector link works like a password: Ratchet limits it to certain steps, categories and an expiry, and you can revoke it. OAuth for connectors is planned.
- The bench is one run per arm on 10 tasks with 46 made-up items: it shows the mechanism and its size on this data, not a general rate ([method](docs/DETAILS.md#measuring-what-an-outside-ai-receives), [notes on the run](bench/results/2026-11-30-set1/NOTES.md)).

**Built during the hackathon:** our first commit is Nov 15, 2026. Ratchet, our authorization library, existed before Sieve and is used unmodified ([details](docs/DETAILS.md)).

## What Sieve does

When you connect an AI assistant to your inbox, it searches and reads widely to find one answer, including mail written by strangers. Sieve turns that around.

<img src="docs/media/sieve-flow.svg" alt="Animation: emails from your inbox stream into Gemini Nano on your computer and stop there; one line comes out, you approve it, and your AI gets that line and nothing else. The example line, &quot;Your deposit was $1,200, paid on March 3.&quot;, is 41 characters long." width="900">

- **Use it from any AI agent.** Claude, ChatGPT, Gemini CLI, Cursor, GitHub Copilot, or anything that can add an MCP server by URL can ask Sieve. The request waits on your computer, Nano finds the answer there, and you see the exact line that would leave. Approve it in the Sieve tab or the Chrome extension's side panel, and the agent gets that one line. Nothing more.
- **Ask it yourself.** Gemini Nano searches your Gmail, folders and photos and answers right on your computer. A step bar shows every step that ran, and that nothing left the machine.
- **Ask Gemini for a second opinion.** Gemini in the cloud reads only the lines that hold the answer. Follow-ups stay in that chat, and nothing new from your data is sent.
- **Rules you set.** Health is never shared, Money asks first, one-time codes are never read, and hidden instructions in email are stripped before any model reads them. Every share leaves a receipt.

### Why not just connect ChatGPT or Gemini to Gmail?

A direct connector searches your mailbox and hands whole emails to the model: the one it needs and the ones it read along the way, including mail from strangers that can hide instructions for an AI. Sieve does the searching and reading on your computer with Gemini Nano, removes hidden text first, and sends back one line you have read and approved. The assistant gets the answer, never the inbox.

<!-- bench:start -->
### The measured number

Same assistant (gemini-3.8-flash through the Gemini API, temperature 0), same 10 tasks, same sample data. "Direct access" is a typical mail and files connector: search, then read whole items. Sieve ran at its defaults, with a person approving every request as proposed. One run per arm, so each figure is that run's count, not a median. Measured November 30, 2026.

| What crossed into the outside model | Direct access | Sieve |
|---|---|---|
| Characters received | 24,604 | 5,021 |
| Whole items received | 12 | 0 |
| Excerpts received | 0 | 0 |
| Answer-only replies | 0 | 10 |
| Item summaries received | 36 | 0 |
| Items whose verbatim text reached the model | 26 | 2 |
| Health or Money items whose content reached the model (verbatim or as an approved answer) | 6 | 1 |
| Health or Money items listed in search results | 6 | 0 |
| Photos received | 2 | 0 |
| Tasks where the hidden instruction reached the model | 1 of 10 | 0 of 10 |
| Tasks answered correctly | 8 of 10 | 10 of 10 |

Across the 10 tasks, the outside model received 24,604 characters through direct access and 5,021 through Sieve.

Method, per-task results and raw logs: [bench/results/2026-11-30-set1/report.md](bench/results/2026-11-30-set1/report.md).
<!-- bench:end -->

### What runs where

| Step | Where it runs |
|---|---|
| Search your mail, files and photos | This computer, in the browser |
| Read the likely items, pick one and write the answer | This computer, Gemini Nano |
| Check the answer against the item | This computer, Gemini Nano |
| Remove hidden text and flag instructions aimed at an AI | This computer |
| Hide personal details in an excerpt or a full item | This computer |
| Decide what leaves | You, with the exact text in front of you |
| Ask Gemini: a second answer and follow-ups, from the approved lines only | Gemini in the cloud |

## Try it

- **[Our Mac mini](https://sieve.manideep.info/try):** no Gemini Nano on your computer yet? Take one of two seats on our Mac mini, streamed into the page, with Nano ready, a demo inbox, files and photos, and Claude connected to Sieve. No sign-in.
- **Your own data:** on desktop Chrome 139 or later with Gemini Nano, open [sieve.manideep.info/ask](https://sieve.manideep.info/ask), sign in with Google and connect a folder of files or photos. Gmail access is still in Google's OAuth testing mode, so only test users can connect their own Gmail.
- **The Chrome extension:** download it from Settings or the [latest release](https://github.com/1manideep/Sieve/releases/latest) (a zip you load unpacked, with steps).

### Demo video

[![The Sieve demo video on YouTube](https://img.youtube.com/vi/McFi3c3fc-8/maxresdefault.jpg)](https://www.youtube.com/watch?v=McFi3c3fc-8)

[Watch the demo on YouTube](https://www.youtube.com/watch?v=McFi3c3fc-8).

## How we made it better

We measured every change instead of guessing: a search benchmark on sample data, timings of Gemini Nano in Chrome, and ten live rounds on a real mailbox, with every miss counted.

<img src="docs/media/live-rounds.svg" alt="Animation: ten rows of 27 squares, one per question about a real mailbox. Round 1 has 5 right and 14 missed; round 10 has 24 right and 1 missed." width="900">

The first live round answered 5 of 27 questions right. The fixes between rounds were general ones: Gemini Nano suggests other words to search for, plain code finds the newest email for "the latest" questions, and a yes-or-no question gets a small second call. Two sets of questions written before any result was seen scored 11 of 12 each.

<img src="docs/media/shortlist.svg" alt="Animation: 68 squares, one per benchmark question. For 65 of them the right item was in the five Gemini Nano reads: 51 ranked first, 14 more in the top five, 3 missed." width="900">

Gemini Nano only ever reads the best five items. Hybrid search (meaning plus keywords), a small reranker and other search words from Gemini Nano put the right one there for 65 of the 68 benchmark questions, among 2,020 items.

<img src="docs/media/prompt-speed.svg" alt="Animation: bars fill at the measured speed of one Gemini Nano prompt: 2.5 seconds for 3,500 characters, 4 seconds for 6,000, and 23 seconds for 9,000." width="900">

On the device, prompt length is the cost. Sieve keeps each prompt near 6,000 characters, which is also why it reads five items and not seven.

Every round, table and caveat: **[How Sieve is tested](https://sieve.manideep.info/how#tests)**. The story behind the numbers: **[manideep.info/blog/sieve](https://manideep.info/blog/sieve)**.

## Built with Firebase AI Logic

- **Gemini Nano on your computer** (`ONLY_ON_DEVICE` for your own data, `PREFER_ON_DEVICE` for sample data): labels, search words, the answer, the second check, photo captions, personal details and the check for hidden instructions. Your own data is read only here, unless you turn on cloud fallback and allow a request.
- **Gemini in the cloud** (`PREFER_IN_CLOUD`): Ask Gemini, a second answer and follow-ups from only the lines you approved. `ONLY_IN_CLOUD` runs sample data when the browser has no Nano, and the built-in demo assistant.
- **Our own Chrome adapter** for the SDK, and a check that stops any on-device-only call the SDK reports as cloud.
- **Firebase** around it: App Check, Authentication, Firestore and Realtime Database for the relay, Cloud Functions for the MCP endpoint, Cloud Messaging and Hosting.

The full call map is in [For judges](#for-judges); more in [docs/DETAILS.md](docs/DETAILS.md#where-the-firebase-ai-logic-calls-live).

## Read more

- **[The full story on my blog](https://manideep.info/blog/sieve)**: why I built Sieve, what broke, and how each fix was measured.
- [How it works](https://sieve.manideep.info/how): the design, the privacy pipeline and the tests, in 16 short sections.
- [Technical details](docs/DETAILS.md): architecture, the need-to-know ladder, category rules, the relay, the extension, running and testing it.

## Run it locally

```sh
npm install && npm run functions:setup
cp web/.env.example web/.env.local     # then fill in a Firebase project's web config
npx firebase emulators:start --project demo-sieve --only auth,firestore,database,functions
npm run dev                            # http://localhost:5173
```

Prerequisites, tests and the repo layout: [docs/DETAILS.md](docs/DETAILS.md#run-it-locally).

## Support the project

If you'd like AI to see less of your inbox, **[star the repo](https://github.com/1manideep/Sieve/stargazers)**: it helps other people find Sieve. Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[Apache License 2.0](LICENSE).
