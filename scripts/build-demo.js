/**
 * 构建 GitHub Pages 站点（输出到 docs/，随代码提交，由 .github/workflows/pages.yml 发布）：
 *   docs/        官网，源文件在 website/
 *   docs/demo/   在线体验（静态演示版），源文件在 demo/
 *
 *   npm run build:demo             用已提交的 demo/mock-data.json 构建
 *   npm run build:demo -- --snapshot   先从本地 data/experiments 重新快照演示数据再构建
 *
 * 演示版没有后端：demo/mock-api.js 在浏览器里拦截 /api/lab/*，用快照数据应答。
 */
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const root = path.resolve(__dirname, '..');
const demoDir = path.join(root, 'demo');
const siteDir = path.join(root, 'website');
const outDir = path.join(root, 'docs');
const demoOutDir = path.join(outDir, 'demo');
const dataFile = path.join(demoDir, 'mock-data.json');

// vite / vue 装在 elpis 框架的依赖里，从那里解析
const elpisDir = fs.realpathSync(path.join(root, 'node_modules/@fsiaonma/elpis'));
const elpisRequire = createRequire(path.join(elpisDir, 'package.json'));

function snapshot() {
  const runtimeFile = path.join(root, 'dist/modules/lab/lab.runtime.js');
  const expDir = path.join(root, 'data/experiments');
  if (!fs.existsSync(runtimeFile)) throw new Error('缺少 dist/，请先运行 npm run build:modules');
  if (!fs.existsSync(expDir)) throw new Error('缺少 data/experiments，请先启动一次服务生成种子实验');
  const { SCENE_FRAME_HTML } = require(runtimeFile);

  // 只收录 6 个手写旗舰场景 + 模型现写的实验（旧的离线公式台不进演示）
  const experiments = fs
    .readdirSync(expDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(expDir, f), 'utf8')))
    .filter((e) => e.meta?.featured || e.template === 'generated')
    .sort((a, b) => {
      const fa = a.meta?.featured ? 1 : 0;
      const fb = b.meta?.featured ? 1 : 0;
      if (fa !== fb) return fb - fa;
      // 与正式版列表同序：新的在前，第一个就是默认打开的实验
      const byTime = String(b.meta?.createdAt || '').localeCompare(String(a.meta?.createdAt || ''));
      return byTime || String(a.id).localeCompare(String(b.id));
    });

  fs.writeFileSync(dataFile, `${JSON.stringify({ sceneFrameHtml: SCENE_FRAME_HTML, experiments }, null, 1)}\n`);
  const generated = experiments.filter((e) => e.template === 'generated').length;
  console.log(`snapshot: ${experiments.length} 个实验（${generated} 个模型现写）→ demo/mock-data.json`);
}

async function main() {
  if (process.argv.includes('--snapshot')) snapshot();
  if (!fs.existsSync(dataFile)) throw new Error('缺少 demo/mock-data.json，请加 --snapshot 生成');

  const { build } = elpisRequire('vite');
  const vuePlugin = elpisRequire('@vitejs/plugin-vue');
  const vue = vuePlugin.default || vuePlugin;

  // 官网是手写的静态文件，原样拷到站点根目录
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.cpSync(siteDir, outDir, { recursive: true, filter: (src) => path.basename(src) !== '.DS_Store' });
  fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

  await build({
    configFile: false,
    root: demoDir,
    base: './', // 相对路径：挂在 https://<user>.github.io/<repo>/ 下也能用
    plugins: [vue()],
    resolve: {
      alias: [
        {
          find: /^vue$/,
          replacement: path.join(path.dirname(elpisRequire.resolve('vue/package.json')), 'dist/vue.runtime.esm-bundler.js'),
        },
      ],
    },
    build: { outDir: demoOutDir, emptyOutDir: true, chunkSizeWarningLimit: 1500 },
    logLevel: 'warn',
  });

  const size = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).reduce((n, d) => {
      const p = path.join(dir, d.name);
      return n + (d.isDirectory() ? size(p) : fs.statSync(p).size);
    }, 0);
  console.log(`site built → docs/ (官网) + docs/demo/ (在线体验)，共 ${(size(outDir) / 1024).toFixed(0)} KB`);
}

main().catch((err) => {
  console.error(`build-demo failed: ${err.message || err}`);
  process.exit(1);
});
