<div align="center">

<img src="website/site/icon.svg" width="72" height="72" alt="Elpis Playlab logo">

# Elpis Playlab

**Name a principle. Play with it.**

Type any principle and a model works out its mechanism, writes an animation for that exact principle,<br>
and the code is executed and checked before it reaches you. Built on [Elpis](https://github.com/fsiaonma/elpis).

**English** · [简体中文](README.zh-CN.md)

[![Website](https://img.shields.io/badge/Website-elpis--playlab-a78bfa?style=flat-square)](https://fsiaonma.github.io/elpis-playlab/)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Try%20in%20Browser-3fc48f?style=flat-square)](https://fsiaonma.github.io/elpis-playlab/demo/)
[![Deploy Pages](https://img.shields.io/github/actions/workflow/status/fsiaonma/elpis-playlab/pages.yml?branch=main&style=flat-square&label=Pages)](https://github.com/fsiaonma/elpis-playlab/actions/workflows/pages.yml)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22-5fa04e?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Built on Elpis](https://img.shields.io/badge/Built%20on-Elpis-5ee6ff?style=flat-square)](https://github.com/fsiaonma/elpis)

[Website](https://fsiaonma.github.io/elpis-playlab/) · [Live Demo](https://fsiaonma.github.io/elpis-playlab/demo/) · [Features](#features) · [How It Works](#how-it-works) · [Quick Start](#quick-start) · [Configuration](#configuration) · [Project Structure](#project-structure)

</div>

---

<p align="center">
  <a href="https://fsiaonma.github.io/elpis-playlab/demo/">
    <img src="website/screenshots/tides.jpg" alt="Playlab showing an interactive tide explainer: Earth with two tidal bulges, the Moon and Sun, a row of live readouts above the scene and sliders below" width="100%">
  </a>
</p>

| Why rainbows have seven colours | How inflation happens | Why soap removes grease |
| :---: | :---: | :---: |
| [![Rainbow](website/screenshots/rainbow.jpg)](https://fsiaonma.github.io/elpis-playlab/demo/?id=exp-abad4586) | [![Inflation](website/screenshots/inflation.jpg)](https://fsiaonma.github.io/elpis-playlab/demo/?id=exp-977aec3c) | [![Soap](website/screenshots/soap.jpg)](https://fsiaonma.github.io/elpis-playlab/demo/?id=exp-6b4e5f47) |

> *Every scene above was generated from a single sentence and is shown exactly as the model wrote it. The app interface is in Chinese.*

---

## Elpis 3.0.0 · Repair an experiment slider

Experiment template → validation → repair

Set the minimum to 50, the maximum to 10 and the default to 999. Repair inverted slider bounds and reset an out-of-range default to the midpoint.

[`playlab.repair`](https://fsiaonma.github.io/elpis-playlab/site/business.html) · [Rules](sdd/elpis-3/business.md) · [Implementation](app/modules/lab/lab.eval.ts) · [Replay](scripts/business/replay.cjs)

From the repository root with Node.js 22.12+ and `@fsiaonma/elpis@3.0.0`, run the following checks. The replay uses synthetic data and a fixed model. It covers denial and answer correction. Production access and model quality need separate verification.

```sh
npm ci --ignore-scripts
npm run build:modules
npm run verify:impact
npm run verify:business
```

## Why Playlab?

A paragraph tells you how something works. A picture you can adjust lets you see it.

Most "interactive explainers" pick one of a few fixed templates, and anything outside those templates gets a generic chart. Playlab writes a new scene for every principle:

- **Written for your principle** — The model breaks the principle into a causal chain, designs the controls and readouts, and writes a Canvas animation from scratch. Soap molecules, tidal bulges and supply curves each get their own drawing.
- **Run before you see it** — Generated code is executed in an isolated process, once at every slider's minimum and maximum. Crashes, invalid readouts and controls that change nothing go back to the model for repair.
- **Honest about its limits** — Automatic checks prove that a scene runs and that its controls work. They do not prove that it is scientifically exact, and every scene's explanation card says so.

## Features

| Capability | Description |
| :--- | :--- |
| **Any principle as input** | Free text, no preset list: physics, economics, biology, psychology, everyday sayings. The model decides what to draw and which quantities can be adjusted. |
| **Controls that matter** | Sliders, toggles, option groups and action buttons, with value ranges set to real-world magnitudes. Scene presets jump straight to the most revealing cases. |
| **Live readouts** | Key quantities are computed by the same code that draws the scene and shown in a row above it, so the numbers and the picture never disagree. |
| **Explanation card** | Each scene comes with the model's analysis: the principle in plain words, the causal steps, and the simplified model used for the calculation. |
| **Verification report** | Every experiment carries a score and a per-dimension report from the run check, including which problems were repaired. |
| **Runtime self-repair** | If a scene throws an error in the browser, one click sends the error back to the model for a fix. |
| **Plaza** | A permanent side panel lists every experiment, built-in and generated, with subject filters and likes. Each experiment has a shareable link. |
| **Sandboxed execution** | Model-written code runs only inside an iframe without same-origin access. Code that touches the DOM, timers or the network is rejected during generation. |
| **Bring your own model** | Any OpenAI-compatible endpoint works. Switch models by changing one field, or use a separate model just for writing scene code. |
| **Admin dashboard** | An Elpis schema-driven dashboard at `/view/dashboard` manages the experiments in the plaza. |

## How It Works

```mermaid
flowchart LR
    P[Principle<br/>free text] --> A[1 · Analyse<br/>causal steps, controls,<br/>readouts]
    A --> W[2 · Write<br/>Canvas 2D scene code<br/>update + render]
    W --> C{3 · Run check<br/>static rules +<br/>isolated execution}
    C -- problems --> R[4 · Repair<br/>up to 2 rounds]
    R --> C
    C -- passes --> S[Saved experiment<br/>+ verification report]
    S --> F[Sandboxed iframe<br/>in the browser]
```

| Step | What happens |
| :--- | :--- |
| **1 · Analyse** | The model explains the principle, lists the causal steps, and designs the controls and the readouts that go with them. Plans that fail validation are redone, up to three attempts. |
| **2 · Write** | The model writes the scene in plain JavaScript and Canvas 2D: an `update(dt, t, p)` function that advances the simulation and returns the readouts, and a `render(ctx, w, h, t, p, r)` function that draws it. |
| **3 · Run check** | Static rules first reject code that reaches for the DOM, timers, the network, `eval` or `import`. The code is then executed in a separate Node.js process inside an empty `vm` context, with each slider at its minimum and maximum, each toggle and option, and two canvas sizes. The check looks for exceptions, non-finite readouts, controls with no visible effect, content drawn off-canvas and full-canvas background fills. |
| **4 · Repair** | Problems are returned to the model with line numbers for up to two rounds. The version with the fewest problems that still runs is kept and saved. If nothing runs, generation fails with a clear error instead of falling back to an empty shell. |

Progress is streamed to the page over Server-Sent Events, so each step is visible while it runs. A generation takes about 20 to 60 seconds with the default model.

## Live Demo

Try Playlab in your browser at **[fsiaonma.github.io/elpis-playlab/demo/](https://fsiaonma.github.io/elpis-playlab/demo/)**. No install, no account.

The demo is the real frontend built as static files, with the backend replaced by an in-browser mock:

- It ships **27 experiments**: 21 written by models and 6 hand-built flagship scenes.
- It **does not call a model**. Typing a principle opens the closest match among the pre-generated experiments; if nothing is close enough, it says so and suggests prompts that work.
- To generate a scene for any principle, run Playlab locally with your own model key.

## Quick Start

**Prerequisite:** Node.js **22** or later.

Playlab uses [Elpis](https://github.com/fsiaonma/elpis) 3.0.0 from npm.

```bash
git clone https://github.com/fsiaonma/elpis-playlab.git

cd elpis-playlab
npm ci

cp config/config.local.example.js config/config.local.js   # add your model apiKey
npm run build && npm start
```

Open **<http://localhost:8031/view/lab>**.

> Without an `apiKey`, only the built-in offline experiments are available. `config/config.local.js` is git-ignored.

## Configuration

The model is called through an OpenAI-compatible API. The default endpoint is Alibaba Cloud Model Studio (DashScope), where one key can call models from several vendors.

Set the model in `config/config.local.js`:

```js
module.exports = {
  ai: {
    llm: {
      models: {
        qwen: {
          model: 'deepseek-v4.1-flash',
          apiKey: 'sk-...',
          // codeModel: 'kimi-k3.1-pro',              // optional: a separate model for writing scene code
          // thinking: true,                          // optional: deep thinking, adds 1–2 minutes per generation
          // maxTokens: 8000,                         // optional: token limit per reply
          // baseURL: 'https://api.deepseek.com/v1',  // optional: any other OpenAI-compatible service
        },
      },
    },
  },
};
```

Or use environment variables:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `LLM_API_KEY` | — | API key for the model endpoint. |
| `LLM_MODEL` | `deepseek-v4.1-flash` | Model used for analysis and for writing scene code. |
| `LLM_BASE_URL` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | OpenAI-compatible endpoint. |
| `PORT` | `8031` | HTTP server port. |

### Choosing a Model

Scene quality depends almost entirely on how well the model writes code.

- **`deepseek-v4.1-flash`** (default) passed 10 of 10 new principles in our runs, at about 35 seconds each.
- **`kimi-k3.1-pro`** produced the most detailed scenes but takes around two minutes.
- The older aliases `qwen-max` and `qwen-plus` produce very plain scenes and are not recommended.

Compare models side by side on your own prompts:

```bash
npm run build:modules
NODE_PATH=./node_modules/@fsiaonma/elpis/node_modules \
  node scripts/try-generate.js --model=kimi-k3.1-pro "How do tides form" "Diminishing marginal utility"
```

## Scripts

| Command | Description |
| :--- | :--- |
| `npm start` | Compile the backend and start the server on port 8031. |
| `npm run dev` | Development mode with automatic rebuild and restart. |
| `npm run build` | Compile the backend and build the frontend. |
| `npm run test:lab` | Run the tests, including the sandbox checker. |
| `npm run build:demo` | Build the website and the live demo into `docs/`. |
| `npm run build:demo -- --snapshot` | Refresh the demo data from local `data/experiments`, then build. |

## Project Structure

```text
elpis-playlab/
├── app/
│   ├── modules/lab/        Backend (NestJS)
│   │   ├── lab.generative.ts     Generation pipeline and prompts
│   │   ├── lab.sandbox*.ts       Static rules and isolated run check
│   │   ├── lab.runtime.ts        Scene runtime and iframe host page
│   │   └── lab.controller.ts     HTTP API under /api/lab
│   └── pages/lab/          Frontend (Vue 3): stage, plaza, readouts, control dock
├── model/playlab/          Schema config for the admin dashboard
├── config/                 Default config and local config example
├── website/                Official site source (hand-written static pages)
├── demo/                   Live demo entry, in-browser mock API and data snapshot
├── docs/                   Build output published to GitHub Pages
├── scripts/                Demo build, tests and model comparison
└── sdd/                    Spec, plan and task documents
```

### HTTP API

| Endpoint | Description |
| :--- | :--- |
| `POST /api/lab/generate/stream` | Generate an experiment from a prompt. Streams progress and the result over SSE. |
| `GET /api/lab/list` | List experiments, optionally filtered by `subject` and `keyword`. |
| `GET /api/lab/detail?id=` | Get one experiment, including its scene code and verification report. |
| `POST /api/lab/repair` | Send a browser runtime error back to the model and get a fixed experiment. |
| `POST /api/lab/like` | Like an experiment. |
| `GET /api/lab/config` | Runtime info: whether a model is configured, the model name and the scene host page. |

## Security Model

Model-written code is treated as untrusted at every stage:

- **Before execution** — static rules reject access to `document`, `window`, timers, network APIs, `eval`, `Function`, `import`, `require` and `constructor`.
- **During the run check** — the code runs in a separate Node.js process with an empty environment, a 192 MB heap limit and a 15-second kill timer. Where Node.js supports it, the process is started with the permission model, so it cannot write files or spawn child processes. The code itself runs inside an empty `vm` context with a mocked Canvas.
- **In the browser** — scenes run in an `<iframe sandbox="allow-scripts">` without same-origin access and talk to the page only through `postMessage`.

## Related

- **[Elpis](https://github.com/fsiaonma/elpis)** ([Docs](https://fsiaonma.github.io/elpis/)) — The NestJS + Vue 3 framework that provides module scanning, layered configuration, the build pipeline and the server for Playlab.
- [Elpis Eval](https://fsiaonma.github.io/elpis/en/index.html#guide/eval.md)
- **[Elpis RAG](https://github.com/fsiaonma/elpis-rag)** — Self-hosted knowledge base and RAG platform.
