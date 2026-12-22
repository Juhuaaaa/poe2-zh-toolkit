# 商店上架文案与审核说明

适用于 **Microsoft Edge Add-ons** 与 **Chrome Web Store** 提交时复制使用。

> [!WARNING]
> **公开上架前授权提示**：本扩展集成了 `poe2_trade_cn`（v1.2.6）中的 PoE2 市集翻译脚本与词库，原压缩包内未附带 `LICENSE` 文件。在正式公开提交到 Edge / Chrome 商店前，请先确认上游仓库的开源协议（按协议保留署名与许可声明）或征得原作者同意。

---

## 1. 基础信息

- **扩展名称**：`PoE2 汉化工具箱 - Ninja & 国际服市集`
- **简短摘要（≤132 字）**：`为 poe.ninja/poe2 与《流放之路 2》国际服官方市集提供简繁中文汉化，内置汇率、收藏夹与词缀数值高亮侧栏。`
- **分类**：效率工具（Productivity） / 游戏辅助
- **隐私政策 URL**：`https://github.com/Juhuaaaa/poe2-zh-toolkit/blob/main/PRIVACY.md`
- **主页 / 支持 URL**：`https://github.com/Juhuaaaa/poe2-zh-toolkit`

## 2. 详细描述

```text
PoE2 汉化工具箱是一款面向《流放之路 2》（Path of Exile 2）玩家的非官方社区浏览器扩展，同时支持 poe.ninja/poe2 与国际服官方市集，并提供简体中文（国服术语）与繁體中文（台服術語）一键切换。

主要功能：
1. poe.ninja/poe2 完整汉化（词库源自 poe2db.tw）
   - 覆盖导航、经济物价、构筑筛选、职业与升华、技能/辅助宝石、暗金装备、底材、通货、预兆、符文与天赋树关键词。
   - 支持装备、宝石、天赋 Tooltip 动态词缀模板匹配与数值还原。
   - 点击扩展图标即可零刷新切换「简体中文 / 繁體中文 / 关闭翻译（原文）」。

2. PoE2 国际服官方市集汉化（pathofexile.com/trade2 & pathofexile2.com/trade）
   - 在页面渲染前本地替换筛选器、物品名称与搜索结果词缀文案。
   - 保留官方查询 ID 与密语字段，搜索、复制密语和生成链接完全兼容官方接口。
   - 内置右侧「市集助手」侧栏（可折叠）：简繁切换、查询收藏夹、poe.ninja 实时汇率参考（本地缓存 15 分钟）以及词缀数值高亮开关。

隐私说明：
- 全部词库随扩展本地打包加载，不向任何第三方服务器上传账号、Cookie 或浏览记录。
- 仅在用户点击更新汇率时直接请求 poe.ninja 公开经济接口。

免责声明：
本扩展为非官方社区汉化工具，与 Grinding Gear Games、poe.ninja、poe2db.tw 无隶属或官方合作关系。
```

---

## 3. 单一用途与权限正当性说明（Chrome Web Store 审核必填）

### 单一用途（Single Purpose）
为 `poe.ninja/poe2` 和《流放之路 2》国际服官方市集提供简体中文 / 繁體中文界面与物品词缀本地化显示，并附带同站点的汇率参考、查询收藏夹与词缀数值高亮辅助。

### 权限说明（Permission Justifications）

- **`storage`**：在用户浏览器本地保存语言偏好（简体 / 繁體 / 原文）、市集侧栏展开状态、数值高亮开关、用户自建的市集查询收藏夹及 15 分钟汇率缓存。
- **`activeTab`**：仅在用户主动点击扩展图标打开弹窗时，检测当前活动标签页是否为 `poe.ninja/poe2` 或 PoE2 官方市集页面，用于显示对应状态并在用户点击刷新按钮时重载当前市集标签页。
- **`host_permissions` (`https://poe.ninja/*`)**：用于在国际服官方市集右侧「市集助手」侧栏中，响应用户点击「从 poe.ninja 更新汇率」时直接请求 `https://poe.ninja/poe2/api/economy/exchange/current/overview` 公开通货参考价。
- **`content_scripts` 中 `world: "MAIN"`（仅作用于 `pathofexile.com/trade2/*` 与 `pathofexile2.com/trade/*`）**：官方市集前端通过 `fetch` / `XHR` 加载筛选器与搜索结果 JSON。扩展需在页面渲染前拦截 `/api/trade2/data/*` 与 `/api/trade2/fetch/*` 响应，仅在本地将显示文本字段替换为中文，保留所有官方 `id` / `type` / `name` 字段；不采集 Cookie、账号凭据或交易数据，也不向任何外部服务器发送数据。

---

## 4. 商店素材清单

- **扩展包**：`dist/poe2-zh-toolkit-v1.1.0.zip`（根目录直接包含 `manifest.json`）
- **图标**：`extension/icons/icon128.png`（128×128，已有）
- **截图**：至少准备 1 张 `1280×800` 或 `640×400` 实机截图（建议：poe.ninja 技能宝石 Tooltip 截图 + 官方市集汉化及右侧助手侧栏截图）
- **宣传图（Chrome 必填）**：`440×280` 小型宣传磁贴（可选准备 `1400×560` 顶部横幅）
