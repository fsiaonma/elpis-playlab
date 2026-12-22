# Elpis 2.2.0 升级任务

- [x] 核对原工作区和依赖基线。
- [x] 固定正式版并验证锁文件和实际安装。
- [x] 执行 npm run build、npm run test:lab 和框架 T07 验证，记录结果。

## 验收记录 · 2026-12-22

- 原声明 `file:../elpis`，原锁定 `link`。清单精确固定为 2.2.0，已核验 npm 官方地址、SHA-512、工作区实际安装路径和 432 个框架文件。
- v22.22.0，npm 10.9.4。升级前后均在隔离副本按锁文件执行 `npm ci --offline --ignore-scripts`。`npm run build` 通过。核对 2 个生产模板。test:lab 通过。
- 使用框架 T07 的 verify 与正式归档隔离复验，入口、最小 Job、构建及可用测试通过。报告在 Elpis 本地 `outputs/compat/2026-12-22T09-12-07-385Z-hiHIDA/report.md`。未连接真实外部模型。
- 原 file:../elpis 指向本地框架。旧配置在副本中使用相同版本的本地框架，切换为正式包后锁定框架及传递依赖，同步单仓安装说明。未发布站点。
- 原链接 `../../../elpis` 已切换为 npm 包。原 TypeScript 解析命中相邻框架的 Nest 声明，已改为项目内解析并验证。
