# PukiGPT

A tiny, dependency-free chat UI demo. It renders a ChatGPT-style interface and
simulates a reply by streaming the word **"Puki"** back to you — there is no real
backend or network call.

## Features

- Send messages with the **Send** button or the **Enter** key.
- Simulated "streaming" text effect for both your message and the reply.
- Per-message **Delete** control (stops any in-flight typing and frees the input).
- Message content is rendered with `textContent` only, so user input can never
  inject HTML/markup.
- Auto-scrolls to the latest message and keeps the input locked while a reply
  is "thinking".

## Run it

Just open `index.html` in a browser — no build step required.

Or serve the folder (handy for testing on a phone/another device):

```bash
npm start        # uses `npx serve`
```

## Tests

The UI logic is exercised with Node's built-in test runner and
[jsdom](https://github.com/jsdom/jsdom) (no browser needed).

```bash
npm install
npm test
```

Tests cover: the XSS-safe rendering path, message creation, the delete control,
the input lock, the simulated reply, and the dynamic footer year.

## Project structure

```
index.html   # markup + ARIA live region for the message log
styles.css   # dark theme, full-height flex layout with an internal scroll area
script.js    # all UI logic (vanilla JS, no dependencies)
tests/       # jsdom-based behavioural tests
```

## Notes / possible next steps

- Wire `sendMessage` to a real chat API (swap the simulated reply for a `fetch`).
- Persist the conversation to `localStorage`.
- Add a loading indicator while waiting for a reply.
