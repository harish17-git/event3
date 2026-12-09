# 🎪 Event War Room: Multi-Agent Event Planner

> Planning an event means juggling schedule, budget and tasks, and mistakes are easy to miss.
> **Event War Room** puts three AI agents on the job, and one of them exists only to argue with the other two.

**🔗 Live demo:** https://YOUR-SITE.vercel.app  <!-- replace -->

## How it works

Enter the **event type, date, budget and number of guests**. Three agents take over:

| Agent | Role |
|---|---|
| 🧠 **Mastermind** | Breaks the event into tasks (schedule, budget, checklist), writes tailored instructions and shared constraints, and assigns them. |
| 🛠️ **Workhorse** | Completes each step: a timed schedule, a rupee budget split with contingency, and a prioritised checklist. |
| 😈 **Devil's Advocate** | Reviews all three outputs against each other, finds mistakes, and **sends work back** to the Workhorse. Loops up to 3 rounds. |

## What makes it different

- **Two layers of checking.** The Devil's Advocate uses LLM judgment (conflicting times, meals at odd hours, missing essentials, checklist vs schedule contradictions). Deterministic code checks catch hard errors (budget lines must add up exactly to the total, minimum schedule/checklist size).
- **Visible argument.** Every rejection and fix shows in a live agent log, so you can watch the agents disagree.
- **🐒 Chaos Monkey.** After approval, throw a curveball (heavy rain, caterer cancels, budget −25%, +40% guests, venue closes 10 PM). The agents re-plan and re-argue live.
- **Scoreboard:** mistakes caught before the user saw them, curveballs survived, readiness score.
- **India-aware planning:** ₹ budgets, monsoon, power backup, veg options, GST, local vendors.

## Architecture

```
Browser (public/ or index.html)  ──POST /api/agent──▶  Vercel serverless function (api/agent.js)  ──▶  Groq API (openai/gpt-oss-120b)
        agent orchestration loop                         holds the API key server-side
```

- Frontend: vanilla HTML/CSS/JS, no build step. The agent loop (Mastermind → Workhorse → Devil's Advocate → rework) runs in the browser.
- Backend: one serverless function that proxies to Groq so the API key never reaches the browser.
- All prompts are documented in [`PROMPTS.md`](./PROMPTS.md).

## Run locally / deploy

1. Fork or clone this repo.
2. Get a free key at https://console.groq.com/keys.
3. Deploy on Vercel (import the repo, preset **Other**) and add the environment variable `GROQ_API_KEY`.
4. Optional: `GROQ_MODEL` to override the default `openai/gpt-oss-120b`.

For local testing: `npx vercel dev`.

## Tech

HTML · CSS · JavaScript · Vercel Serverless Functions · Groq API

## Team

Built by **Bhavana** for the Syntax Squad × Hack2skill hackathon.

## Testing

```
npm test
```

Uses Node's built-in test runner (no dependencies). Covered: static accessibility lint of the page, prompt builders, budget/schedule/checklist hard checks, issue merging, curveballs, Markdown export, JSON parsing, readiness score, and the API function (method validation, input limits, missing key, success, upstream errors, rate limiting). CI runs the same tests on every push via GitHub Actions.

## Project structure

```
api/agent.js        serverless Groq proxy (key stays server-side, rate limited)
public/index.html   semantic, labelled markup
public/style.css    light/dark themes, focus styles, reduced-motion support
public/checks.js    pure helpers: hard checks, issue merging, curveballs, Markdown export
public/prompts.js   pure prompt builders for the three agents (documented in PROMPTS.md)
public/api.js       client for /api/agent: caching, retry, timeout
public/ui.js        all DOM access and rendering
public/app.js       orchestration: Mastermind -> Workhorse -> Devil's Advocate loop
tests/              unit tests (logic, prompts, API function, accessibility lint)
```

Design notes: `checks.js` and `prompts.js` have no DOM or network access, so they are unit tested directly. `ui.js` is the only file that touches the DOM, and all model output is HTML-escaped before rendering. Run state lives in one object in `app.js`.

## Accessibility and performance

Labelled form fields, live-region agent log, skip link, visible focus outlines, ordered-list schedule, reduced-motion and light/dark support. Responses for identical prompts are cached client-side, renders are batched per animation frame, requests time out after 55 s, and the API enforces a per-IP rate limit.
