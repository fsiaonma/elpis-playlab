<div align="center">

<img src="website/site/icon.svg" width="72" height="72" alt="Elpis Playlab 图标">

# Elpis Playlab · 万物互联实验室

**说出一个原理，得到一张能玩的图。**

输入任意一个原理，模型先分析它的机制，再为这个原理现写一段动画，<br>
代码真实运行校验通过后才交给你。基于 [Elpis](https://github.com/fsiaonma/elpis) 构建。

[English](README.md) · **简体中文**

[![官网](https://img.shields.io/badge/官网-elpis--playlab-a78bfa?style=flat-square)](https://fsiaonma.github.io/elpis-playlab/)
[![线上体验](https://img.shields.io/badge/线上体验-浏览器直接打开-3fc48f?style=flat-square)](https://fsiaonma.github.io/elpis-playlab/demo/)
[![Deploy Pages](https://img.shields.io/github/actions/workflow/status/fsiaonma/elpis-playlab/pages.yml?branch=main&style=flat-square&label=Pages)](https://github.com/fsiaonma/elpis-playlab/actions/workflows/pages.yml)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22-5fa04e?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Built on Elpis](https://img.shields.io/badge/Built%20on-Elpis-5ee6ff?style=flat-square)](https://github.com/fsiaonma/elpis)

[官网](https://fsiaonma.github.io/elpis-playlab/) · [线上体验](https://fsiaonma.github.io/elpis-playlab/demo/) · [核心能力](#核心能力) · [工作原理](#工作原理) · [快速开始](#快速开始) · [配置](#配置) · [项目结构](#项目结构)

</div>

---

<p align="center">
  <a href="https://fsiaonma.github.io/elpis-playlab/demo/">
    <img src="website/screenshots/tides.jpg" alt="Playlab 的潮汐互动讲解：地球两侧的潮汐隆起、月球和太阳，画面上方是一排实时读数，下方是滑块" width="100%">
  </a>
</p>

| 为什么彩虹有七种颜色 | 通货膨胀是怎么发生的 | 肥皂为什么能洗掉油污 |
| :---: | :---: | :---: |
| [![彩虹](website/screenshots/rainbow.jpg)](https://fsiaonma.github.io/elpis-playlab/demo/?id=exp-abad4586) | [![通货膨胀](website/screenshots/inflation.jpg)](https://fsiaonma.github.io/elpis-playlab/demo/?id=exp-977aec3c) | [![肥皂](website/screenshots/soap.jpg)](https://fsiaonma.github.io/elpis-playlab/demo/?id=exp-6b4e5f47) |

> *上面每个画面都由一句话生成，展示的就是模型写出来的原样。*

---

## Elpis 3.0.0 · 修复实验滑块范围

实验模板 → 参数校验 → 自动修复

把滑块最小值设成 50、最大值设成 10、默认值设成 999。滑块上下限倒置时把最大值修复为最小值加 10，越界默认值回到中点。

[`playlab.repair`](https://fsiaonma.github.io/elpis-playlab/site/business.html) · [业务依据](sdd/elpis-3/business.md) · [业务实现](app/modules/lab/lab.eval.ts) · [运行回放](scripts/business/replay.cjs)

在本仓库根目录使用 Node.js 22.12+ 和 `@fsiaonma/elpis@3.0.0`。合成数据与固定模型用于验证授权拒绝和回答修复。生产授权和模型质量需要另行验证。

```sh
npm ci --ignore-scripts
npm run build:modules
npm run verify:impact
npm run verify:business
```

## 为什么做 Playlab

一段话是告诉你，一张能拨动的图是让你看见。

多数“互动讲解”只能从几个固定模板里挑一个，模板之外的原理只能套一张通用图表。Playlab 为每个原理现写一个新的画面：

- **为你的原理现写** — 模型把原理拆成因果链，设计控件和读数，再从零写出 Canvas 动画。肥皂分子、潮汐隆起、供求曲线，各有各的画法。
- **先跑通，再给你看** — 生成的代码会在隔离进程里真实执行，每个滑块的最小值和最大值各跑一遍。报错、无效读数、拨了没反应的控件都会交还给模型修复。
- **边界说在明处** — 自动校验只能证明画面能运行、控件有效，不能证明科学上完全准确，每个画面的讲解卡里都写明了这一点。

## 核心能力

| 能力 | 说明 |
| :--- | :--- |
| **任意原理输入** | 自由文本，没有预设清单：物理、经济、生物、心理、生活里的道理都可以。由模型决定画什么、哪些量可以调。 |
| **真正起作用的控件** | 滑块、开关、选项组和动作按钮，数值范围按真实世界的量级设定。场景预设可以一键跳到最有看头的情形。 |
| **实时读数** | 关键数值由绘制画面的同一段代码算出，横排显示在画面上方，数字和画面不会各说各话。 |
| **原理讲解卡** | 每个画面都附带模型的分析：用大白话讲的原理、因果步骤，以及计算所用的简化模型。 |
| **校验报告** | 每个实验都带有运行校验给出的分数和分维度报告，包括修复过哪些问题。 |
| **运行时自动修复** | 画面在浏览器里报错时，点一下就把错误交还给模型修复。 |
| **广场** | 常驻侧栏列出全部实验（内置的和生成的），可按学科筛选、点赞。每个实验都有可分享的链接。 |
| **沙箱运行** | 模型写的代码只在没有同源权限的 iframe 里运行；只要碰了 DOM、定时器或网络，生成阶段就会被直接拒绝。 |
| **模型可换** | 任何兼容 OpenAI 接口的服务都可以接入。改一个字段就能换模型，也可以单独指定写画面代码的模型。 |
| **管理后台** | `/view/dashboard` 是由 Elpis schema 驱动的后台，用来管理广场里的实验。 |

## 工作原理

```mermaid
flowchart LR
    P[原理<br/>自由文本] --> A[1 · 原理分析<br/>因果步骤、控件、读数]
    A --> W[2 · 画面编写<br/>Canvas 2D 代码<br/>update + render]
    W --> C{3 · 运行校验<br/>静态规则 +<br/>隔离执行}
    C -- 有问题 --> R[4 · 修复<br/>最多 2 轮]
    R --> C
    C -- 通过 --> S[保存实验<br/>+ 校验报告]
    S --> F[浏览器内<br/>沙箱 iframe]
```

| 步骤 | 做了什么 |
| :--- | :--- |
| **1 · 原理分析** | 模型讲清原理、列出因果步骤，并设计控件和对应的读数。方案不合格会重做，最多三次。 |
| **2 · 画面编写** | 模型用原生 JavaScript 和 Canvas 2D 写出画面：`update(dt, t, p)` 推进模拟并返回读数，`render(ctx, w, h, t, p, r)` 负责绘制。 |
| **3 · 运行校验** | 先用静态规则拒绝访问 DOM、定时器、网络、`eval`、`import` 的代码。再把代码放进独立的 Node.js 进程、空的 `vm` 上下文里真实执行：每个滑块取最小值和最大值、每个开关和选项各跑一遍，并换两种画布尺寸。检查的内容包括报错、非有限的读数、改了没有可见效果的控件、画到画布外的内容，以及整屏填充背景。 |
| **4 · 修复定稿** | 问题连同出错行号交还给模型，最多修两轮，保留并保存问题最少的可运行版本。如果始终跑不起来，就明确报错，不会退回成空壳。 |

生成进度通过 Server-Sent Events 推送到页面，每一步都能实时看到。使用默认模型时，一次生成大约需要 20 到 60 秒。

## 线上体验

直接在浏览器里打开 **[fsiaonma.github.io/elpis-playlab/demo/](https://fsiaonma.github.io/elpis-playlab/demo/)**，无需安装，无需账号。

线上体验是真实前端构建出的静态文件，后端换成了浏览器内的模拟实现：

- 内置 **27 个实验**：21 个由模型现写，6 个是手写的旗舰场景。
- **不调用模型**。输入原理时会在预生成的实验里匹配最接近的一个；没有足够接近的，会明确告知并给出可用的示例。
- 要为任意原理现场生成画面，需要在本地运行并配置自己的模型 key。

## 快速开始

**环境要求：** Node.js **22** 或更高版本。

Playlab 从 npm 安装 [Elpis](https://github.com/fsiaonma/elpis) 3.0.0。

```bash
git clone https://github.com/fsiaonma/elpis-playlab.git

cd elpis-playlab
npm ci

cp config/config.local.example.js config/config.local.js   # 填入模型 apiKey
npm run build && npm start
```

打开 **<http://localhost:8031/view/lab>**。

> 不配置 `apiKey` 时只能使用内置的离线实验。`config/config.local.js` 不进 git。

## 配置

模型通过 OpenAI 兼容接口调用。默认接口是阿里云百炼（DashScope），一把 key 可以调用多家模型。

在 `config/config.local.js` 里设置模型：

```js
module.exports = {
  ai: {
    llm: {
      models: {
        qwen: {
          model: 'deepseek-v4.1-flash',
          apiKey: 'sk-...',
          // codeModel: 'kimi-k3.1-pro',              // 可选：写画面代码时单独用另一个模型
          // thinking: true,                          // 可选：开启深度思考，每次生成多等 1~2 分钟
          // maxTokens: 8000,                         // 可选：单次回复 token 上限
          // baseURL: 'https://api.deepseek.com/v1',  // 可选：换成其他 OpenAI 兼容服务
        },
      },
    },
  },
};
```

也可以用环境变量：

| 变量 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `LLM_API_KEY` | — | 模型接口的 API key。 |
| `LLM_MODEL` | `deepseek-v4.1-flash` | 用于原理分析和画面编写的模型。 |
| `LLM_BASE_URL` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | OpenAI 兼容接口地址。 |
| `PORT` | `8031` | HTTP 服务端口。 |

### 选择模型

画面质量几乎完全取决于模型写代码的能力。

- **`deepseek-v4.1-flash`**（默认）在实测中对 10 个新原理全部通过，平均约 35 秒。
- **`kimi-k3.1-pro`** 画面最精细，但要两分钟左右。
- 旧别名 `qwen-max`、`qwen-plus` 画出的画面很简陋，不建议使用。

可以用自己的题目横向对比不同模型：

```bash
npm run build:modules
NODE_PATH=./node_modules/@fsiaonma/elpis/node_modules \
  node scripts/try-generate.js --model=kimi-k3.1-pro "潮汐是怎么形成的" "边际效用递减"
```

## 常用命令

| 命令 | 作用 |
| :--- | :--- |
| `npm start` | 编译后端并启动服务（端口 8031）。 |
| `npm run dev` | 开发模式，自动重新构建和重启。 |
| `npm run build` | 编译后端并构建前端。 |
| `npm run test:lab` | 运行测试（含沙箱校验器）。 |
| `npm run build:demo` | 构建官网和线上体验到 `docs/`。 |
| `npm run build:demo -- --snapshot` | 先用本地 `data/experiments` 刷新演示数据，再构建。 |

## 项目结构

```text
elpis-playlab/
├── app/
│   ├── modules/lab/        后端（NestJS）
│   │   ├── lab.generative.ts     生成链路和提示词
│   │   ├── lab.sandbox*.ts       静态规则和隔离运行校验
│   │   ├── lab.runtime.ts        画面运行时和 iframe 宿主页
│   │   └── lab.controller.ts     /api/lab 下的 HTTP 接口
│   └── pages/lab/          前端（Vue 3）：舞台、广场、读数、控制台
├── model/playlab/          管理后台的 schema 配置
├── config/                 默认配置和本地配置示例
├── website/                官网源文件（手写的静态页面）
├── demo/                   线上体验的入口、浏览器内模拟接口和数据快照
├── docs/                   构建产物，发布到 GitHub Pages
├── scripts/                演示构建、测试和模型对比
└── sdd/                    规格、方案和任务文档
```

### HTTP 接口

| 接口 | 说明 |
| :--- | :--- |
| `POST /api/lab/generate/stream` | 根据输入生成实验，通过 SSE 推送进度和结果。 |
| `GET /api/lab/list` | 实验列表，可按 `subject`、`keyword` 筛选。 |
| `GET /api/lab/detail?id=` | 单个实验，包含画面代码和校验报告。 |
| `POST /api/lab/repair` | 把浏览器里的运行错误交还给模型，返回修复后的实验。 |
| `POST /api/lab/like` | 给实验点赞。 |
| `GET /api/lab/config` | 运行信息：是否配置了模型、模型名称、画面宿主页。 |

## 安全模型

模型写的代码在每个环节都按不可信代码处理：

- **执行之前** — 静态规则拒绝访问 `document`、`window`、定时器、网络接口、`eval`、`Function`、`import`、`require` 和 `constructor` 的代码。
- **运行校验时** — 代码在独立的 Node.js 进程里运行。进程在 Node.js 支持时启用权限模型（不能写文件、不能启动子进程），环境变量为空，堆内存上限 192 MB，15 秒后强制结束；代码本身放在空的 `vm` 上下文里，Canvas 是模拟的。
- **在浏览器里** — 画面运行在没有同源权限的 `<iframe sandbox="allow-scripts">` 中，只通过 `postMessage` 与页面通信。

## 相关项目

- **[Elpis](https://github.com/fsiaonma/elpis)**（[文档](https://fsiaonma.github.io/elpis/)）— Playlab 底层的 NestJS + Vue 3 框架，提供模块扫描、分层配置、构建流程和服务端。
- [Elpis Eval](https://fsiaonma.github.io/elpis/#guide/eval.md)
- **[Elpis RAG](https://github.com/fsiaonma/elpis-rag)** — 可自托管的知识库与 RAG 平台。
