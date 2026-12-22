# 隐私政策 / Privacy Policy

最后更新：2026-12-23

**PoE2 汉化工具箱 - Ninja & 国际服市集**（MIT 开源扩展）重视用户隐私，遵循最小权限与本地处理原则。

## 简体中文

1. **不收集任何个人数据**：本扩展不收集、存储、出售或向任何开发者服务器发送用户的账号信息、Cookie、浏览历史、市集交易记录、聊天内容或设备标识符。
2. **本地存储 (`chrome.storage.local`)**：仅在用户浏览器本地保存以下偏好设置：
   - 语言选择（`lang`：简体中文 / 繁體中文 / 关闭翻译）
   - 悬浮抽屉展开状态（`poe2tk_drawer_open`）、词缀数值高亮开关（`poe2tk_highlight`）
   - 用户主动保存的市集查询收藏夹（`poe2tk_bookmarks`）
   - 汇率缓存（`poe2tk_rates:*`，默认 15 分钟）
3. **外部网络请求**：仅在用户在市集助手抽屉中点击「刷新实时汇率」时，浏览器会直接向公开接口 `https://poe.ninja/poe2/api/economy/exchange/current/overview` 请求当前赛季通货参考汇率，不经过任何第三方中转服务器，也不携带用户账号凭据。
4. **翻译词库完全本地加载**：`poe.ninja/poe2` 与 PoE2 官方市集的所有词库均随扩展包本地内置，翻译过程及国际服→国服市集链接转换均在浏览器本地完成。
5. **非官方声明**：本扩展为社区爱好者制作的 MIT 开源工具，与 Grinding Gear Games、`poe.ninja`、`poe2db.tw` 无隶属或官方合作关系。

## English

1. **No personal data collection**: This extension does not collect, store, sell, or transmit any user credentials, cookies, browsing history, trade whispers, or device identifiers to any developer-controlled server.
2. **Local storage only (`chrome.storage.local`)**: Only user preferences are stored locally in the browser: selected language (`zh-CN` / `zh-TW` / `off`), floating drawer open state, rolled-value highlight toggle, user-saved trade search bookmarks, and a 15-minute cached exchange rate snapshot.
3. **External requests**: Only when the user clicks to refresh currency rates in the trade widget does the browser fetch public economy data directly from `https://poe.ninja/poe2/api/economy/exchange/current/overview`, with no intermediary server and no user credentials attached.
4. **Offline bundled dictionaries**: All localization dictionaries and URL conversion mappings are bundled locally within the extension package.
5. **Unofficial notice**: This is an unofficial MIT-licensed community tool and is not affiliated with or endorsed by Grinding Gear Games, `poe.ninja`, or `poe2db.tw`.

## 联系方式 / Contact

如有隐私相关问题或建议，请通过 GitHub Issues 反馈：<https://github.com/Juhuaaaa/poe2-zh-toolkit/issues>
