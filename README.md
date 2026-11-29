<div align="center">

# Sieve

**Give AI the answer, not your inbox.** Open source under the [Apache 2.0 license](LICENSE).

Gemini Nano finds what a task needs in your email, files and photos, on your own computer.<br>
You see the exact text that would leave, and your AI gets only the line you approve.<br>
Built for #BuildHybridAI 2026 with Firebase AI Logic: Gemini Nano on the device, Gemini in the cloud.

**[Try it free in your browser](https://sieve.manideep.info/playground)** · [Real computer](https://sieve.manideep.info/try) · [Extension](docs/DETAILS.md#the-extension) · [How it works](https://sieve.manideep.info/how) · [Tests](https://sieve.manideep.info/how#tests) · [Demo video](#demo-video)

**Works with your AI:** <img src="docs/media/logos/claude.svg" height="18" align="middle" alt=""> Claude &nbsp;·&nbsp; <img src="docs/media/logos/openai.svg" height="18" align="middle" alt=""> ChatGPT &nbsp;·&nbsp; <img src="docs/media/logos/cursor.svg" height="18" align="middle" alt=""> Cursor &nbsp;·&nbsp; <img src="docs/media/logos/gemini.svg" height="18" align="middle" alt=""> Gemini CLI &nbsp;·&nbsp; <img src="docs/media/logos/copilot.svg" height="18" align="middle" alt=""> GitHub Copilot &nbsp;·&nbsp; <img src="docs/media/logos/windsurf.svg" height="18" align="middle" alt=""> Windsurf &nbsp;·&nbsp; any MCP client

[![GitHub stars](https://img.shields.io/github/stars/1manideep/Sieve?style=flat&logo=github&label=stars&color=e3b341)](https://github.com/1manideep/Sieve/stargazers)
[![BuildHybridAI 2026 entry](https://img.shields.io/badge/%23BuildHybridAI-2026_entry-ff7139)](https://sieve.manideep.info)
[![Gemini Nano on your device](https://img.shields.io/badge/Gemini_Nano-on_your_device-4285f4)](https://sieve.manideep.info/how)
[![Firebase AI Logic hybrid inference](https://img.shields.io/badge/Firebase_AI_Logic-hybrid_inference-ffa000)](docs/DETAILS.md#where-the-firebase-ai-logic-calls-live)
[![License Apache 2.0](https://img.shields.io/badge/license-Apache_2.0-blue)](LICENSE)
[![Live tests, misses included](https://img.shields.io/badge/live_tests-misses_included-2ea44f)](https://sieve.manideep.info/how#tests)

<!-- Swap this picture for the demo video (its thumbnail, linked to YouTube) once the video is public. -->
<a href="https://sieve.manideep.info/playground"><img src="docs/media/sieve-hero.png" alt="Sieve's side panel next to the Playground: Gemini asked what the landlord said about the deposit, and the panel shows the one sentence that would be sent, with Approve and Deny" width="900"></a>

<sub>The Sieve side panel next to the Playground, with invented sample data. The demo video goes here.</sub>

</div>

## What Sieve does

When you connect an AI assistant to your inbox, it searches and reads widely to find one answer, including mail written by strangers. Sieve turns that around.

<img src="docs/media/sieve-flow.svg" alt="Animation: emails from your inbox stream into Gemini Nano on your computer and stop there; one line comes out, you approve it, and your AI gets 41 characters and nothing else." width="900">

- **Ask in the app.** Gemini Nano searches your Gmail, folders and photos and answers on your device. If you want a reply drafted, Gemini in the cloud writes it from only the line you approved.
- **Or let your assistant ask.** Claude, ChatGPT, Cursor, Gemini CLI, GitHub Copilot, Windsurf or any other assistant that can add an MCP server by URL can call Sieve. The request shows up in Sieve or its Chrome side panel, and you approve one sentence, an excerpt or the whole item.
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
| Draft a reply from the approved line | Gemini in the cloud |
| Answer about Playground sample data when the browser has no Nano | Gemini in the cloud, labelled |

## Try it

- **[Playground](https://sieve.manideep.info/playground):** a pretend computer with sample mail, files and photos. No sign-in. Works in any desktop Chrome; without Gemini Nano, sample data runs in the cloud and is labelled.
- **[Try on a real computer](https://sieve.manideep.info/try):** can't run Gemini Nano yourself? Use one of two demo Macs with a sample inbox and files set up.
- **Your own data:** open [sieve.manideep.info](https://sieve.manideep.info), sign in with Google and connect Gmail or a folder. Get the Chrome extension from Settings (a zip you load unpacked, with steps).

### Demo video

Coming soon: it will replace the picture at the top.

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

- **Gemini Nano on the device** (`ONLY_ON_DEVICE` for your own data, `PREFER_ON_DEVICE` in the Playground): labels, search words, the answer, the second check, photo captions, personal details and the check for hidden instructions. Your own data is read only here, unless you turn on cloud fallback and allow a request.
- **Gemini in the cloud**: drafts a reply from the line you approved, runs the Playground's sample data when the browser has no Nano, and powers the Playground's cloud assistant.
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
