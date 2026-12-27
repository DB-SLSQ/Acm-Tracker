# 界面语言（中文 / English）

中文环境保持原有中文界面；其他环境自动回退到英文。语言在应用启动时确定，不需要在设置里选择。

## 判定顺序

1. `ACM_TRAINER_LANG`：显式覆盖，例如 `ACM_TRAINER_LANG=en` 或 `ACM_TRAINER_LANG=zh-CN`。
2. 类 Unix 环境：`LANGUAGE` 的第一项 → `LC_ALL` → `LC_MESSAGES` → `LC_CTYPE` → `LANG`。
3. 桌面端使用 Electron 的系统语言；其他情况使用系统区域设置。

`zh`、`zh-CN`、`zh_TW`、`zh-Hans-CN` 等中文变体都显示中文。`en`、`C`、`POSIX`、其他非中文语言以及缺少区域设置时显示英文。

## 覆盖范围

- 浏览器界面：静态 HTML、动态渲染的按钮/表头/表单/空状态和错误提示。
- 服务端：API 的 `error` / `message` 等提示、通知，以及 `index.html` 的 `lang` 和标题。
- 桌面壳：窗口标题、菜单、文件选择框，以及找不到所选浏览器时的原生对话框。
- 用户数据不翻译：题目名、算法标签、比赛名、账号和自定义文字保持原样；导入的旧数据也不会被改写。

`i18n` 只影响显示文案，不改变 API 字段、数据库键、训练算法或用户的 AI 配置。

## 维护文案

英文词典以中文原文为键，保留在 `tools/i18n/`：

- `i18n-index.en.json`：静态页面文案和补充的精确短语。
- `i18n-app.en.json`：前端动态文案的精确条目和带 `{0}`、`{1}` 的模板。
- `i18n-server.en.json`：服务端提示的精确条目和模板。

修改 JSON 后，在仓库根目录运行：

```powershell
node tools/i18n/build-i18n.mjs
```

脚本会生成运行时的 `public/i18n.en.js` 和 `lib/i18n.en.js`；这两个文件不需要手工修改。模板里的占位符编号必须与中文一致。

前端翻译只替换文本节点和有限的属性（如 `placeholder`、`title`、`aria-label`）。以中文为值的 `<option>` 仍以中文作为提交值，只替换显示文本；带 `data-no-i18n` 的子树整体跳过。动态插入的数据不会经过词典。
