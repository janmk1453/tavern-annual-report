# 仓库约定（2026 年度报告）

## 分支与发布

- `main` 是稳定发布分支，也是酒馆扩展自动更新**唯一**检查的分支。
- 所有更新（功能、修复、文案、文档）必须先进入 `dev` 分支：先切到 `dev` 开发、提交并推送 `dev`，验证通过后再合并到 `main`。不要直接把改动提交或推送到 `main`。
- 推荐流程：

  ```sh
  git switch dev
  # 开发、自测、提交
  git push origin dev
  git switch main
  git merge --no-ff dev
  git push origin main
  ```

- 日常使用的酒馆副本只跟踪 `main`；不要把它们切到 `dev`（扩展只在 `main` 上显示更新按钮）。
- 发布后把 PC 酒馆副本与手机 Termux 酒馆副本同步到 `main` 最新提交。

## 提交前检查

- `node --check index.js src/update.js src/report.js src/util.js`
- `node dev/test.mjs`
- `node dev/test-update.mjs`
- `node dev/test-year.mjs`
- 涉及界面或更新流程时，用真实酒馆验证正常路径与失败路径。
