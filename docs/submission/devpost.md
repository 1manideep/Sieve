# Sieve: Devpost submission text

What to paste into the Devpost form for #BuildHybridAI 2026. Sources: `docs/spec/60-testing-bench-submission.md` sections 2.1 and 8, and `README.md`. Rules that bind this text: English only; no third-party advertising, slogan, logo or trademark; no production keys, project secrets, connector links, tokens or personal data; no number about data exposure until the bench has produced it (60 section 4.12).

## Form fields

| Field | Value |
|---|---|
| Project name | Sieve |
| Elevator pitch | Ask an AI about one email and it can read your whole inbox. Sieve lets Gemini Nano search your mail, files and photos on your computer, so any AI agent gets the approved content, not your inbox. |
| Platform | Web (Chrome) |
| Built with | firebase-ai-logic, gemini-nano, gemini-api, firebase-app-check, recaptcha-enterprise, firebase-authentication, cloud-firestore, firebase-realtime-database, cloud-functions-for-firebase, firebase-cloud-messaging, firebase-hosting, firebase-emulator-suite, chrome-extensions, model-context-protocol, gmail-api, typescript, react, vite, python, transformers.js, minisearch, pdf.js, ratchet, playwright, vitest |
| Try it out links | https://sieve.manideep.info/playground, https://sieve.manideep.info/try, https://sieve.manideep.info, https://github.com/1manideep/Sieve, https://github.com/1manideep/Sieve/releases/latest, and the Chrome Web Store listing only once it is live |
| Video | The YouTube URL (pending) |
| Repository | https://github.com/1manideep/Sieve (public, Apache-2.0) |
| Testing instructions | The block under "Testing instructions" below |
| Images | 3 to 5 screenshots of the Playground and the side panel, sample data only, no third-party logos or sites in the frame |

Remote Config is not used, so it is not listed.

## About the project

Paste everything between the two rules into the project story field.

---

## Inspiration

I asked an AI assistant connected to my Gmail about my dog's vet appointment. I watched it search my whole inbox and open email after email to work out which one I meant, including emails with my bank and card details. It needed one line: the date and time. It read far more than that, and I had no way to stop it or even see what it had read.

AI agents today get far more access than a task needs. So Naveen and I built Sieve: give AI the answer, not your inbox.

## What it does

Sieve sits between your data and any AI agent. It connects to your Gmail, a folder of files and your photos, and indexes them inside Chrome, on your own computer. Every item gets a category, and you set the rules: Health is never shared, Money always asks first.

- Ask it yourself. Gemini Nano finds the answer right on your computer. A step bar shows every step that ran, and that nothing left the machine.
- Ask Gemini for a second opinion. Gemini in the cloud reads only the lines that hold the answer. Follow-ups stay in that chat, and nothing new from your data is sent.
- Use it from any AI agent. Claude, ChatGPT, Gemini CLI, Cursor, GitHub Copilot, or anything that can add an MCP server by URL can ask Sieve. The request waits on your computer, Nano finds the answer there, and you see the exact line that would leave. Approve it in the Sieve tab or the Chrome extension's side panel, and the agent gets that one line. Nothing more.

Every share is a step on a need-to-know ladder: a one-sentence answer (the default), an excerpt, the full item with personal details masked, or the file itself when you allow it. "What has AI seen?" keeps a receipt of every share: what left, to whom, how many characters, and when. Hidden instructions in emails are removed before any model reads them and flagged when Nano spots them, and they can never trigger an action, because Sieve has no send, reply or delete.

No Gemini Nano on your computer yet? The Playground is a pretend computer with sample mail, files and photos and no login. Or take a seat on our demo Mac, with Nano ready, streamed into the page.

## How we used Firebase AI Logic

Every model call goes through Firebase AI Logic, and the inference mode follows whose data it is:

- Your own data: `ONLY_ON_DEVICE` on Gemini Nano, for finding the answer, checking it, categories, photo captions, the personal details pass and the injection check. If a call ever comes back from the cloud, it fails.
- Ask Gemini: `PREFER_IN_CLOUD` on Gemini, reading only the approved lines.
- Playground sample data: `PREFER_ON_DEVICE`, or the cloud, clearly labelled, on a browser without Nano.
- The Playground's assistant: Gemini in the cloud with function calling plays the outside agent, so anyone can watch an approval without connecting anything.

On-device calls use our own Chrome adapter, passed to the public `GenerativeModel` constructor: it keeps sessions warm, can stop a call midway and streams. Every answer shows where each step ran, as the SDK reported it. The code is in `web/src/ai/hybrid.ts`, `web/src/ai/policy.ts` and `web/src/ai/device/adapter.ts`.

## How we built it

A React and TypeScript web app on Firebase Hosting. Firebase Authentication signs people in, anonymously in the Playground, and App Check with reCAPTCHA Enterprise protects AI Logic. Firestore holds the request queue, receipts and grants; the Realtime Database knows whether your Sieve tab is online; Cloud Messaging says "A request is waiting" with no content. A Python Cloud Function is the MCP server, with Ratchet (our open-source authorization library) for scoped, expiring grants and a tamper-evident audit log. Search runs in the browser: a small embedding model through Transformers.js, keyword search with MiniSearch, and a reranker. The Chrome extension talks to the Sieve tab through local messaging, so previews never touch a server.

## Challenges we ran into

Gemini Nano is small, and a small model is a careless reader. We ran Sieve's real prompts against Nano from a script, so every change was measured, and moved each weak spot out of the model and into plain code:

- Five candidates, not seven. Given five similar emails, Nano picked the right one in 19 of 20 runs; given seven, 16 of 20.
- Code finds "the latest". Shown several emails from one sender, Nano sometimes answered from an older one. Now code picks the newest and Nano reads only that.
- Examples in a prompt leak. One example answer ended "paid on March 3", and Nano copied that shape into real answers. Examples now hold one fact and no date.
- Long numbers lose digits. Nano dropped a digit from a nine-digit number in 9 of 9 answers, so code puts back any long number that is one edit away from the original.
- Prompt length is the real cost. A 6,000-character prompt took 4 seconds; a 9,000-character one took 23.

## Accomplishments that we're proud of

- Tested on a real mailbox. We had an assistant ask Sieve questions about my own Gmail through the connector, checked every answer against the mailbox, and wrote down the bar before the first round. Round 1 got 5 of 27 right. Round 10 got 24 of 27, with 1 missed, 1 wrong and nothing made up. Two sets of 15 questions written before seeing any result each got 11 of 12 answerable questions right, with nothing wrong.
- Search that puts the right item in front of Nano. On a benchmark of 68 questions, each with one right item hidden among 2,020, the right item was in the five Nano reads for 65.
- One approval for any agent, in the app or the side panel, without leaving the agent's tab.

## What we learned

The structure is the real defence, and the model is the warning light: Sieve cannot send or delete anything, so no email can make it act. Small on-device models need plain-code guards, and every prompt change needs a measurement. And hybrid AI is a question of whose data it is: the private reading happens on the device, and the cloud only sees what you approved.

## What's next for Sieve

The Chrome Web Store listing, approvals from your phone with end-to-end encryption, more sources such as Drive and Calendar, and a proper measurement: the same tasks through a plain Gmail connector and through Sieve, counting what the agent actually received.

## Built during the hackathon, and pre-existing work

We started Sieve for #BuildHybridAI 2026. Our first commit is Nov 15, 2026, inside the submission period (Nov 11 to Nov 30, 2026), so we built all of it after the period opened.

Pre-existing work: Ratchet (`ratchet-authz-core` on PyPI), an open-source authorization library (MIT) I wrote before Sieve. We use it unmodified for the connector grants and the audit log; Sieve's grant model, MCP tools and Firestore audit store are new. We also use open-source libraries, two browser models, a word list and free-to-use photos, each under its own license.

More in the write-up: https://manideep.info/blog/sieve

---

The measured number is left out on purpose: the bench has not run yet. When it has, add a heading "The measured number" before "Challenges we ran into", with only the lines printed by the bench's `lines` command for the final run set and one sentence of method.

## Additional info

| Field | Value |
|---|---|
| Submitter type | Team (Manideep Pendyala and Naveen Srinivasa) |
| Start date | 11-15-26 (the repository's first commit) |
| New or existing | New. Pre-existing work used: Ratchet (below) |
| Platform | Web (Chrome) |
| Working demo URL | https://sieve.manideep.info |
| License URL | https://github.com/1manideep/Sieve/blob/main/LICENSE |

## New or existing: explanation

```
New. We started Sieve for this hackathon: our first commit is Nov 15, 2026, and we built everything in the repository during the submission period. The one piece of pre-existing work we use is Ratchet (ratchet-authz-core on PyPI), an open-source authorization library (MIT) that Mani wrote before the hackathon. We use it unmodified for the connector grants and the audit log; Sieve's grant model, MCP tools, Firestore audit store and everything else are new. We also use open-source libraries, two browser models, a word list and free-to-use photos, each under its own license.
```

## How Sieve meets the main technology requirement

```
Here is how we meet each part of the requirement: a Gen AI app built with Firebase AI Logic and supported Firebase products, integrating Gemini Nano through Firebase AI Logic on Web (Chrome), with App Check.

1. We use Firebase AI Logic for every model call, at runtime. Every call is a Firebase AI Logic GenerativeModel call (firebase 13.3.0, firebase/ai):
- web/src/ai/init.ts: we create the AI instance with getAI and the Gemini Developer API backend, behind App Check
- web/src/ai/hybrid.ts: every hybrid call goes through here, with the inference mode set per call
- web/src/ai/device/adapter.ts: we wrote our own Chrome adapter for Gemini Nano and pass it to the public GenerativeModel constructor
- web/src/ai/cloudAssistant.ts: the Playground's assistant, Gemini with function calling
You can check with: grep -rn "firebase/ai" web/src

2. We built Sieve hybrid by design. In web/src/ai/policy.ts we pick the inference mode from whose data it is:
- Your own mail, files and photos: ONLY_ON_DEVICE on Gemini Nano, for finding the answer, checking it, categories, photo captions, personal details and the hidden-instruction check. If the SDK ever reports one of these calls as cloud, we stop it.
- Ask Gemini, a second answer from approved lines only: PREFER_IN_CLOUD on Gemini.
- Playground sample data: PREFER_ON_DEVICE, or ONLY_IN_CLOUD with a visible label when the browser has no Nano.
Every answer shows where each step ran, as the SDK reported it.

3. App Check: we initialize App Check with reCAPTCHA Enterprise in web/src/ai/init.ts, so it protects every Firebase AI Logic call.

4. Supported Firebase products: we use Authentication (Google sign-in, anonymous in the Playground), Cloud Firestore (the request relay, receipts and connection grants) and App Check. We also use the Realtime Database (to know whether your Sieve tab is online), Cloud Functions for Firebase in Python (the MCP server that AI agents call), Cloud Messaging (a "request waiting" notice with no content), Hosting, and the Emulator Suite for our tests. We don't use Remote Config.

5. Platform: we built a web app at https://sieve.manideep.info, plus a Chrome extension (Manifest V3, side panel) for approving requests.

Why we went hybrid: we wanted only Gemini Nano, on your own computer, to ever read your data. The cloud model only sees text you approved.
```

## Testing instructions

Paste this into the testing instructions field.

```
You don't need to log in. We made up everything in the demo inboxes, files and the Playground, and Sieve stays free to use until judging ends on Dec 16, 2026.

1. Our real computer with Gemini Nano ready (the quickest way to see everything)
Open https://sieve.manideep.info/try in Chrome and take one of our two seats. It streams a Mac we set up with Gemini Nano ready. Sieve is connected to a demo Gmail inbox, local files and photos, and Claude is signed in with Sieve added as a connector. Open the inbox, the files and the photos to see what is there, then ask about them in Sieve or in Claude. A visit lasts about 15 minutes, and the seat resets when you leave.

In Sieve, try:
- How much did I pay for Larkvane this month? (the amount is only in the attached PDF)
- When does my flight to Seattle leave?
- What does the parcel delivery email want? (it hides instructions aimed at an AI; Sieve removes them)
- What is my bank sign-in code? (Sieve never shares sign-in codes)
Under an answer, press Ask Gemini for a second answer from Gemini in the cloud, which reads only the approved lines. The step bar shows where each step ran.

In Claude, try:
- When does my new lease end? Claude asks Sieve, the request waits on the Mac, and you approve the exact line in Sieve. Claude gets that one line and nothing more.
- Did my doctor get back to me about my test? Health is never shared, so Claude only hears that there is nothing to share.
Every share leaves a receipt in "What has AI seen?".

2. The Playground, in your own Chrome
Open https://sieve.manideep.info/playground and pick a suggested question. On desktop Chrome 139 or later with Gemini Nano available, it runs on your device; without Nano, the sample data runs in the cloud and says so. Its built-in assistant asks Sieve for you, so you can approve a request without connecting anything.

3. Your own files (optional)
On Chrome 139 or later with Gemini Nano, sign in at https://sieve.manideep.info and connect a local folder of files or photos. Our Gmail access is still in Google's OAuth testing mode, so only test users can connect their own Gmail; the demo seats above have Gmail connected.

4. From an AI agent (optional)
After signing in, go to Settings > New connection to get a connector URL. Add it as a custom MCP connector in any agent that supports remote MCP servers by URL, ask about your data, and approve the request in Sieve. Keep the Sieve tab open.

5. Our Chrome extension (optional)
Download sieve-extension-0.1.3.zip from https://github.com/1manideep/Sieve/releases/latest, unzip it, open chrome://extensions, turn on Developer mode, choose Load unpacked and pick the folder. Requests from agents then show in the toolbar popup or the side panel.
```

Never add a connector link, an App Check debug token or any key to this text.
