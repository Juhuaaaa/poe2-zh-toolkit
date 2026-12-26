# 商店上架文案与审核说明

适用于 **Microsoft Edge Add-ons** 与 **Chrome Web Store** 提交时直接复制填写。

> ✅ **开源与合规说明**：v1.2.0 起本扩展所有脚本、样式、界面与数据同步管线均为 **100% 自研编写（MIT License）**，词库直接同步自官方公开 PoE2 市集接口与 `poe2db.tw`，不包含任何第三方未授权代码。

---

## 1. Microsoft Edge Add-ons 逐项填表速查表

进入 **Microsoft Partner Center → Microsoft Edge → 创建新扩展** 后，按左侧菜单依次填写：

### ① 程序包（Packages）
- 上传文件：`poe2-zh-toolkit-v1.2.1.zip`（根目录直接包含 `manifest.json`，不含 `.DS_Store`）

### ② 可用性（Availability）
- **可见性**：`公开`（或先选 `隐藏` 仅自己通过链接测试）
- **市场**：`所有市场`（All markets）

### ③ 属性（Properties）
- **类别（Category）**：`生产力`（Productivity）或 `娱乐`（Entertainment）
- **隐私政策 URL**：`https://github.com/Juhuaaaa/poe2-zh-toolkit/blob/main/PRIVACY.md`
- **网站 URL**：`https://github.com/Juhuaaaa/poe2-zh-toolkit`
- **支持联系人 / Issues URL**：`https://github.com/Juhuaaaa/poe2-zh-toolkit/issues`
- **是否包含成人内容**：`否`

### ④ 商店列表（Store listings）

#### 简体中文（`zh-CN`，推荐设为默认语言）
- **扩展名称**：`PoE2 汉化工具箱 - Ninja & 国际服市集`
- **简短说明（Short description，≤132 字）**：
  `为 poe.ninja/poe2 与《流放之路 2》国际服官方市集提供简繁汉化，支持一键跳转国服市集快捷购买与悬浮助手抽屉。`
- **说明（Description）**：

```text
PoE2 汉化工具箱是一款面向《流放之路 2》（Path of Exile 2）玩家的开源非官方社区浏览器扩展（MIT 协议），同时支持 poe.ninja/poe2 与国际服官方市集，并提供简体中文（国服术语）与繁體中文（台服術語）一键切换。

主要功能：
1. poe.ninja/poe2 完整汉化（词库源自 poe2db.tw）
   - 覆盖导航、经济物价、构筑筛选、职业与升华、技能/辅助宝石、暗金装备、底材、通货、预兆、符文与天赋树关键词。
   - 支持装备、宝石、天赋 Tooltip 动态词缀模板匹配与数值还原。
   - 点击扩展图标即可零刷新切换「简体中文 / 繁體中文 / 关闭翻译（原文）」。

2. BD 装备「国服市集」快捷购买入口
   - 在 poe.ninja/poe2 装备的国际服「Search on Trade」按钮旁自动添加「国服市集」快捷链接。
   - 本地自动转换赛季名、装备基底/暗金名与状态筛选，完整保留官方词缀 ID 直达国服官方市集。

3. PoE2 国际服官方市集完整汉化（pathofexile.com/trade2 & pathofexile2.com/trade）
   - 100% 自研翻译引擎，在页面渲染前本地替换筛选器、物品名称与搜索结果词缀文案，保留全部官方查询 ID。
   - 全新「悬浮毛玻璃双标签抽屉」（可收起为右下角悬浮球）：
     · 概览与汇率：三态语言切换（简体 / 繁體 / 原文）、poe.ninja 实时汇率 3 列 KPI（缓存 15 分钟）、词缀数值高亮开关。
     · 查询收藏夹：一键收藏当前搜索、分组折叠、筛选、排序与重命名。

隐私说明：
- 全部词库随扩展本地打包加载，不向任何第三方服务器上传账号、Cookie 或浏览记录。
- 仅在用户点击刷新汇率时直接请求 poe.ninja 公开经济接口。
- 零 eval()、零远程可执行脚本、零 innerHTML。

免责声明：
本扩展为非官方社区开源工具，与 Grinding Gear Games、poe.ninja、poe2db.tw 无隶属或官方合作关系。
```

- **搜索词（Search terms，最多 7 个）**：
  `PoE2`、`流放之路2`、`poe.ninja`、`汉化`、`Path of Exile 2`、`市集`、`国服市集`
- **商店徽标（Store logo，300×300，必填）**：`store_logo_300x300.png`
- **屏幕截图（Screenshots，1280×800，至少 1 张必填）**：
  1. `screenshot_1_ninja_1280x800.png`
  2. `screenshot_2_trade_1280x800.png`
  3. `screenshot_3_bilingual_1280x800.png`
- **小型促销磁贴（Small promotional tile，440×280，可选）**：`promo_small_440x280.png`

#### 英文补充（`en-US`，可选）
- **Short description**：
  `MIT-licensed Simplified & Traditional Chinese localization toolkit for poe.ninja/poe2 and Path of Exile 2 official trade, with CN quick-buy links.`
- **Description**：
  `Unofficial open-source (MIT) localization extension for Path of Exile 2 covering poe.ninja/poe2 and official trade2 sites. Features instant zh-CN / zh-TW / English switching, dynamic modifier backfill, skill/support gem tooltips, one-click CN server quick-buy links on poe.ninja build items, and a floating glass dual-tab drawer with saved searches, poe.ninja exchange rate snapshots, and rolled-value highlighting. All dictionaries are bundled locally with zero personal data collection. Not affiliated with Grinding Gear Games, poe.ninja, or poe2db.tw.`

### ⑤ 提交验证备注（Notes for certification，直接复制粘贴）

```text
This is an unofficial, 100% original MIT-licensed community localization extension for Path of Exile 2 (poe.ninja/poe2 and official trade2 sites). No login is required to test core functionality.

How to verify:
1. Open https://poe.ninja/poe2/builds or https://poe.ninja/poe2/economy. Navigation, filters, items, and tooltips are localized locally in Simplified Chinese by default. On character gear trade popovers, a companion "国服市集" button is injected next to international "Search on Trade" links, converting the query JSON locally to poe.game.qq.com/trade2/.
2. Click the extension toolbar icon to switch between Simplified Chinese (zh-CN), Traditional Chinese (zh-TW), and Off (original English) with zero page reload.
3. Open https://www.pathofexile.com/trade2/search/poe2 or https://pathofexile2.com/trade. Trade filters/results are localized locally while preserving all official query IDs, and a collapsible floating obsidian-gold drawer (2 tabs: Overview/Rates & Bookmarks) appears on the right.

Privacy & permissions justification:
- storage: Saves language preference, floating drawer open state, rolled-value highlight toggle, user-created search bookmarks, and a 15-minute local cache of public exchange rates.
- activeTab: Reads the active tab URL only when the user opens the popup and reloads the current trade tab when requested.
- host_permissions (https://poe.ninja/*): Used only when the user clicks "刷新实时汇率" in the trade drawer to fetch public currency rates directly from https://poe.ninja/poe2/api/economy/exchange/current/overview.
- world: "MAIN" content script (limited strictly to pathofexile.com/trade2/* and pathofexile2.com/trade/*): Intercepts /api/trade2/data/* and /api/trade2/fetch/* responses locally solely to replace English display labels with Chinese text; preserves all ID/name/type fields, collects no cookies, credentials, or personal data, and sends no data to any external server.
- Zero eval(), zero remote executable scripts, zero innerHTML usage.
```

---

## 2. Chrome Web Store 单一用途与权限说明

### 单一用途（Single Purpose）
为 `poe.ninja/poe2` 和《流放之路 2》国际服官方市集提供简体中文 / 繁體中文界面与物品词缀本地化显示，并提供同体系的国服市集快捷跳转链接、汇率参考、查询收藏夹与词缀数值高亮辅助。

### 商店素材清单（位于 `dist/edge-store-assets/` 与 `~/Downloads/poe2-zh-toolkit-edge-store/`）
- **扩展包**：`poe2-zh-toolkit-v1.2.1.zip`（根目录直接包含 `manifest.json`）
- **Edge 商店徽标**：`store_logo_300x300.png`（300×300）
- **宣传磁贴**：`promo_small_440x280.png`（440×280）
- **商店截图**：
  - `screenshot_1_ninja_1280x800.png`（1280×800）
  - `screenshot_2_trade_1280x800.png`（1280×800）
  - `screenshot_3_bilingual_1280x800.png`（1280×800）
