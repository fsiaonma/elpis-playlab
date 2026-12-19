# <img src="website/site/icon.svg" width="28" height="28" alt="" align="top"> Playlab · 万物互联实验室

输入任意一个原理或道理，模型分析它的机制，现写一张能拖滑块的互动讲解图。

**官网：<https://fsiaonma.github.io/elpis-playlab/>　线上体验：<https://fsiaonma.github.io/elpis-playlab/demo/>**

![潮汐实验截图](website/screenshots/tides.jpg)

> 线上体验使用预生成的模拟数据，不调用模型：输入原理时会从 27 个现成实验里匹配最接近的一个。
> 要输入任意原理现场生成，需要按下面的方式本地运行并配置模型。

## 它怎么工作

1. **原理分析**：模型把原理拆成因果链，设计 2~4 个控件和读数。
2. **画面编写**：模型用 Canvas 2D 写出这个原理专属的动画代码。
3. **运行校验**：代码在隔离进程里真实执行，用每个滑块的最小值和最大值各跑一遍，检查报错、无效读数、控件是否真的影响画面。
4. **修复定稿**：发现问题就把报错交还给模型修，最多两轮；仍失败则明确报错，不会退回成空壳。

生成的画面在无同源权限的沙箱 iframe 里运行。自动校验只保证能运行、控件有效，不保证科学上完全准确。

## 本地运行

本项目基于 [Elpis](https://github.com/fsiaonma/elpis) 框架，依赖写的是 `file:../elpis`，需要把它克隆到同级目录：

```bash
git clone https://github.com/fsiaonma/elpis.git
git clone https://github.com/fsiaonma/elpis-playlab.git
cd elpis && npm install && cd ../elpis-playlab
npm install
cp config/config.local.example.js config/config.local.js   # 填入模型 apiKey
npm run build && npm start
```

打开 <http://localhost:8031/view/lab>。

模型走 OpenAI 兼容接口，默认用阿里云百炼上的 `deepseek-v4.1-flash`（单次生成约 20~60 秒）。可选模型和参数见 `config/config.local.example.js`。不配置 apiKey 时只能使用离线预设实验。

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm start` | 编译后端并启动服务（端口 8031） |
| `npm run dev` | 开发模式，前后端自动重载 |
| `npm run build` | 编译后端和前端 |
| `npm run test:lab` | 运行测试（含沙箱校验器） |
| `npm run build:demo` | 构建官网和线上体验到 `docs/` |
| `npm run build:demo -- --snapshot` | 先用本地 `data/experiments` 刷新演示数据再构建 |

## 目录

- `app/modules/lab/`：后端。`lab.generative.ts` 是生成链路和提示词，`lab.sandbox*.ts` 是运行校验，`lab.runtime.ts` 是画面运行时。
- `app/pages/lab/`：前端页面。
- `website/`：官网源文件（手写的静态页面）。
- `demo/`：线上体验的入口、模拟后端和数据快照。
- `docs/`：构建产物（官网在根目录，线上体验在 `docs/demo/`），推送后由 GitHub Actions 发布到 Pages。
