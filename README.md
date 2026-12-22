# PoE2 汉化工具箱 - Ninja & 国际服市集（简体 / 繁體）

专为 `poe.ninja/poe2` 与《流放之路 2》国际服官方市集打造的开源浏览器扩展（Manifest V3 · MIT License），全部代码 100% 自研编写，词库直接同步自官方公开接口与 `poe2db.tw`。

## 核心功能

- **`poe.ninja/poe2` 完整汉化**（词库源自 `poe2db.tw`）
  - 覆盖导航、经济物价、构筑筛选、职业与升华、技能/辅助宝石、暗金装备、底材、通货、预兆、符文与天赋树关键词。
  - 支持装备、宝石、天赋 Tooltip 动态词缀模板匹配与数值回填。
  - 零刷新瞬时切换「简体中文 / 繁體中文 / 关闭翻译（原文）」。
- **BD 装备「国服市集」快捷购买入口**
  - 在 `poe.ninja/poe2` 装备的国际服「Search on Trade」按钮旁自动添加 **「国服市集」** 快捷按钮。
  - 自动将国际服查询 URL 转换为国服官方市集链接（`poe.game.qq.com/trade2/search/poe2/<国服赛季>?q=...`），完整保留全部官方词缀 ID 与数值条件，并将装备基底/暗金名与赛季名映射为国服简体，同时将在线筛选映射为国服 `securable`（立即购买）。
- **PoE2 国际服官方市集完整汉化**（自研引擎，官方 API 驱动）
  - 支持 `https://www.pathofexile.com/trade2/*`、`https://pathofexile2.com/trade/*`、`https://www.pathofexile2.com/trade/*`。
  - 通过 `MAIN` world 在页面渲染前拦截并本地替换 `/api/trade2/data/{stats,items,static,filters}` 与 `/api/trade2/fetch/*`，保留所有官方 `id` / `type` / `name` 字段，搜索与密语完全兼容。
  - 自动词缀正负极性对齐与可逆香槟金数值高亮。
- **全新悬浮毛玻璃双标签助手抽屉**
  - 右侧悬浮圆角玻璃卡片（收起为右下角 `PoE2 工具箱` 悬浮球），提供 **「概览与汇率」**（三态语言切换、poe.ninja 实时汇率 3 列 KPI、数值高亮开关、快捷入口）与 **「查询收藏夹」**（一键收藏当前搜索、分组折叠、筛选、排序、改名与删除）两个标签页。

## 安装与使用（Chrome / Edge）

### 方式一：下载 Release 压缩包（推荐）

1. 前往 [Releases 页面](https://github.com/Juhuaaaa/poe2-zh-toolkit/releases/latest) 下载最新的 `poe2-zh-toolkit-v*.zip`。
2. 将压缩包解压到一个**不会被误删的固定文件夹**（确认文件夹内直接包含 `manifest.json`）。
3. 打开浏览器扩展管理页：Edge 访问 `edge://extensions/`，Chrome 访问 `chrome://extensions/`。
4. 开启 **「开发者模式」**。
5. 点击 **「加载解压缩的扩展」 / 「加载已解压的扩展程序」**，选择刚刚解压的文件夹。
6. 刷新已打开的 [poe.ninja/poe2](https://poe.ninja/poe2) 或 PoE2 国际服官方市集页面即可生效。

### 方式二：从源码加载（开发者）

```bash
git clone https://github.com/Juhuaaaa/poe2-zh-toolkit.git
```

在扩展管理页开启「开发者模式」，点击「加载已解压的扩展程序」，选择仓库内的 `extension` 目录。

### 切换语言与更新

- 点击工具栏扩展图标即可在 **简体中文 / 繁體中文 / 关闭翻译（原文）** 间切换，双站同步生效。
- 更新时下载新版 zip 覆盖原解压目录（或执行 `git pull`），在扩展管理页点击 **「重新加载」**，再刷新网页即可。

## 目录结构

- `extension/`：可直接加载的扩展目录（MV3 v1.2.0）
  - `manifest.json`：最小权限配置（`storage`、`activeTab`、`host_permissions: ["https://poe.ninja/*"]`）
  - `src/`：`poe.ninja/poe2` 翻译引擎、国服市集链接转换器（`cn_trade_link.js`）与内容脚本
  - `data/`：`dict_zh_cn.json` & `dict_zh_tw.json`（从 `poe2db.tw` 同步）
  - `trade/data/`：`trade_zh_cn.js` & `trade_zh_tw.js`（从官方 12 个 PoE2 市集接口生成）
  - `trade/src/`：自研市集桥接（`bridge.js`）、翻译引擎（`engine.js`）、挂钩（`hook.js`）与数值高亮（`highlighter.js`）
  - `trade/widget/`：悬浮毛玻璃双标签抽屉（`launcher.js`、`drawer.*`、`rates.js`）
  - `popup/`：统一双站语言切换弹窗
- `scripts/`：
  - `sync_poe2db.py`：同步 `poe2db.tw` Ninja 词库
  - `sync_trade_data.py`：同步官方 PoE2 市集简繁数据
  - `package_extension.py`：打包 Release zip
  - `generate_store_assets.py`：生成 Edge/Chrome 商店所需尺寸图标与截图
- `tests/`：`test_translator.mjs` 与 `test_trade_integration.mjs`

## 常用命令

```bash
# 运行全部测试
node tests/test_translator.mjs
node tests/test_trade_integration.mjs

# 重新同步数据
python3 scripts/sync_poe2db.py
python3 scripts/sync_trade_data.py

# 打包发布 zip
python3 scripts/package_extension.py
```

## 文档与许可

- 开源协议：[MIT License](LICENSE)
- 隐私政策：[PRIVACY.md](PRIVACY.md)
- Edge / Chrome 商店上架文案与审核说明：[STORE_LISTING.md](STORE_LISTING.md)
- 免责声明：本扩展为非官方社区工具，与 Grinding Gear Games、`poe.ninja`、`poe2db.tw` 无隶属或官方合作关系。
