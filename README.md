<div align="center">

# Sieve

**Give AI the answer, not your inbox.** Open source under the [Apache 2.0 license](LICENSE).

Gemini Nano finds what a task needs in your email, files and photos, on your own computer.<br>
You see the exact text that would leave, and your AI gets only the line you approve.<br>
Built for #BuildHybridAI 2026 with Firebase AI Logic: Gemini Nano on the device, Gemini in the cloud.

**[Try it on our Mac mini](https://sieve.manideep.info/try)** · [Open Sieve](https://sieve.manideep.info/ask) · [Extension](docs/DETAILS.md#the-extension) · [How it works](https://sieve.manideep.info/how) · [Tests](https://sieve.manideep.info/how#tests) · [Demo video](#demo-video)

<img src="docs/media/works-with.svg" alt="Works with Claude, ChatGPT, Cursor, Gemini CLI, GitHub Copilot, Windsurf and any MCP client" width="900">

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

## What Sieve does

When you connect an AI assistant to your inbox, it searches and reads widely to find one answer, including mail written by strangers. Sieve turns that around.

<img src="docs/media/sieve-flow.svg" alt="Animation: emails from your inbox stream into Gemini Nano on your computer and stop there; one line comes out, you approve it, and your AI gets 41 characters and nothing else." width="900">

- **Ask it yourself.** Gemini Nano searches your Gmail, folders and photos and answers right on your computer. A step bar shows every step that ran, and that nothing left the machine.
- **Ask Gemini for a second opinion.** Gemini in the cloud reads only the lines that hold the answer. Follow-ups stay in that chat, and nothing new from your data is sent.
- **Use it from any AI agent.** Claude, ChatGPT, Gemini CLI, Cursor, GitHub Copilot, or anything that can add an MCP server by URL can ask Sieve. The request waits on your computer, Nano finds the answer there, and you see the exact line that would leave. Approve it in the Sieve tab or the Chrome extension's side panel, and the agent gets that one line. Nothing more.
- **Rules you set.** Health is never shared, Money asks first, one-time codes are never read, and hidden instructions in email are stripped before any model reads them. Every share leaves a receipt.

### Why not just connect ChatGPT or Gemini to Gmail?

A direct connector searches your mailbox and hands whole emails to the model: the one it needs and the ones it read along the way, including mail from strangers that can hide instructions for an AI. Sieve does the searching and reading on your computer with Gemini Nano, removes hidden text first, and sends back one line you have read and approved. The assistant gets the answer, never the inbox.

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

The demo video is linked from our Devpost entry.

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

- **Gemini Nano on the device** (`ONLY_ON_DEVICE` for your own data): labels, search words, the answer, the second check, photo captions, personal details and the check for hidden instructions. Your own data is read only here, unless you turn on cloud fallback and allow a request.
- **Gemini in the cloud** (`PREFER_IN_CLOUD`): Ask Gemini, a second answer and follow-ups from only the lines you approved.
- **Firebase** around it: App Check, Authentication, Firestore and Realtime Database for the relay, Cloud Functions for the MCP endpoint, Cloud Messaging and Hosting.

Where each call lives in the code: [docs/DETAILS.md](docs/DETAILS.md#where-the-firebase-ai-logic-calls-live).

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

## What an outside AI receives

<!-- bench:start -->
### The measured number

Not measured yet. The method is described below; results appear here only after the bench has run.
<!-- bench:end -->

## Support the project

If you'd like AI to see less of your inbox, **[star the repo](https://github.com/1manideep/Sieve/stargazers)**: it helps other people find Sieve. Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[Apache License 2.0](LICENSE).
