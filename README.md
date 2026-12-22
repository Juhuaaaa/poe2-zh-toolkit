# PoE2 汉化工具箱 - Ninja & 国际服市集（简体 / 繁體）

专为 `poe.ninja/poe2` 与《流放之路 2》国际服官方市集打造的 Chrome / Edge 浏览器扩展（Manifest V3），双站共享同一套「简体中文 / 繁體中文 / 关闭翻译（原文）」语言设置：

- **poe.ninja/poe2 完整汉化**（词库源自 **poe2db.tw**）：
  - 界面、经济物价、构筑筛选、职业与升华、技能/辅助宝石、暗金装备、装备底材、通货、预兆、符文/镶嵌物、天赋点名与关键词。
  - 完整版 Tooltip 与动态词缀模板匹配、原数值回填（如 `+38% to Fire Resistance`、`Adds 9 to 17 Cold Damage`、`Requires: Dagger`、`Impales on Hit`、`Multiple Projectiles can hit the same target`）。
  - 零刷新瞬时切换与 SPA 路由适配。
- **PoE2 国际服官方市集汉化**（集成 `poe2_trade_cn v1.2.6` PoE2 部分）：
  - 支持站点：`https://www.pathofexile.com/trade2/*`、`https://pathofexile2.com/trade/*`、`https://www.pathofexile2.com/trade/*`。
  - 通过 `MAIN` world 在页面渲染前拦截并翻译 `/api/trade2/data/{stats,items,static,filters}` 与 `/api/trade2/fetch/*`，同时监听 DOM 补充界面文案。
  - 保留官方 `id`、`type`、`name`，搜索、复制密语和生成查询链接完全兼容官方接口。
  - 内置右侧 **市集助手** 侧栏（点击「市集」竖条可折叠）：简繁切换、查询收藏夹、poe.ninja 实时汇率（缓存 15 分钟）、词缀数值高亮开关。

> 说明：仅集成 PoE2 部分，未包含 PoE1 市集数据与 `/trade/*` 匹配规则以保持扩展精简。

## 安装与使用（Chrome / Edge）

### 方式一：下载 Release 压缩包（推荐）

1. 前往 [Releases 页面](https://github.com/Juhuaaaa/poe2-zh-toolkit/releases/latest) 下载最新的 `poe2-zh-toolkit-v*.zip`。
2. 将压缩包解压到一个**不会被误删的固定文件夹**（例如 `D:\Tools\poe2-zh-toolkit` 或 `~/Extensions/poe2-zh-toolkit`，确认里面直接有 `manifest.json`）。
3. 打开浏览器扩展管理页面：
   - Edge：`edge://extensions/`
   - Chrome：`chrome://extensions/`
4. 开启右上角 **「开发者模式」**（Edge 在左侧或右上角）。
5. 点击 **「加载解压缩的扩展」 / 「加载已解压的扩展程序」**，选择刚刚解压出来的文件夹。
6. 刷新已打开的 [poe.ninja/poe2](https://poe.ninja/poe2) 或 PoE2 国际服官方市集页面即可生效。

### 方式二：从源码加载（开发者）

```bash
git clone https://github.com/Juhuaaaa/poe2-zh-toolkit.git
```

然后在扩展管理页开启「开发者模式」，点击「加载已解压的扩展程序」，选择仓库内的 `extension` 目录。

### 切换语言与使用提示

- 点击浏览器工具栏上的扩展图标，可在 **「简体中文 / 繁體中文 / 关闭翻译（原文）」** 间切换，双站同步生效。
  - `poe.ninja/poe2`：零刷新即时切换。
  - 官方市集：切换后自动刷新一次当前市集页面；右侧「市集」竖条可展开/收起助手侧栏（收藏夹、实时汇率、词缀数值高亮）。
- **如何更新**：下载新版 zip 覆盖原解压目录（或执行 `git pull`），在扩展管理页点击该插件卡片上的 **「重新加载」**，再刷新对应网页即可。
- 如之前单独装过其他 PoE2 市集汉化扩展，建议先停用，避免脚本冲突。

## 目录结构

- `extension/`：可直接加载的扩展目录
  - `manifest.json`：Manifest V3 配置（v1.1.0）
  - `src/`：`poe.ninja/poe2` 翻译引擎与内容脚本（`normalizer.js`、`translator.js`、`content.js`）
  - `data/`：`dict_zh_cn.json` & `dict_zh_tw.json`（从 `poe2db.tw` 同步）
  - `trade/`：PoE2 国际服市集汉化与侧栏模块（`content/`、`data/`、`panel/`）
  - `popup/`：统一语言切换 Popup（双站自动识别）
- `scripts/sync_poe2db.py`：从 `poe2db.tw` 同步 Ninja 词典的 Python 脚本
- `tests/test_translator.mjs`：Ninja 翻译引擎回归测试
- `tests/test_trade_integration.mjs`：国际服市集集成与语言同步测试

## 测试与同步命令

```bash
# 运行 Ninja 与市集全部测试
node tests/test_translator.mjs
node tests/test_trade_integration.mjs

# 打包发布用 zip（输出至 dist/poe2-zh-toolkit-v<version>.zip）
python3 scripts/package_extension.py

# PoE2 版本更新后同步 Ninja 词库
python3 scripts/sync_poe2db.py
```

## 商店上架与隐私政策

- 隐私政策：[PRIVACY.md](PRIVACY.md)
- Chrome / Edge 商店文案与权限审核说明：[STORE_LISTING.md](STORE_LISTING.md)
- 公开上架前请先确认所集成 `poe2_trade_cn` 模块的上游开源许可协议。
