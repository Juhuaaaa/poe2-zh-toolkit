#!/usr/bin/env python3
"""
Clean-room PoE2 Official International Trade dictionary builder.

Fetches the 12 public official PoE2 Trade API endpoints directly:
  - https://www.pathofexile.com/api/trade2/data/{stats,items,filters,static}
  - https://poe.game.qq.com/api/trade2/data/{stats,items,filters,static}
  - https://pathofexile.tw/api/trade2/data/{stats,items,filters,static}

Cross-fills any missing base types, unique item names, or stat templates from
our own poe2db.tw dictionaries (extension/data/dict_zh_cn.json & dict_zh_tw.json).

Outputs:
  - extension/trade/data/trade_zh_cn.js  (window.__POE2_TK_TRADE_CN__)
  - extension/trade/data/trade_zh_tw.js  (window.__POE2_TK_TRADE_TW__)

Pure Python 3 standard library. MIT License.
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NINJA_DATA_DIR = ROOT / "extension" / "data"
OUT_DIR = ROOT / "extension" / "trade" / "data"

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

CJK_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")
SPACE_RE = re.compile(r"[ \t]+")
HASH_RE = re.compile(r"[+-]?\d+(?:\.\d+)?")

ENDPOINTS = {
    "en": "https://www.pathofexile.com/api/trade2/data",
    "cn": "https://poe.game.qq.com/api/trade2/data",
    "tw": "https://pathofexile.tw/api/trade2/data",
}

# Original curated UI dictionary for Path of Exile 2 official trade interface
TRADE_UI_CN: dict[str, str] = {
    # Navigation & tabs
    "Search Listed Items": "搜索装备",
    "Bulk Item Exchange": "批量兑换",
    "Settings": "设置",
    "About": "关于",
    "Trade": "市集",
    "Standard": "标准模式",
    "Hardcore": "专家模式",
    "Solo Self-Found": "独狼模式",
    # Main actions
    "Search": "搜索",
    "Clear": "清除",
    "Clear Filter": "清除筛选",
    "Show Filters": "展开筛选",
    "Hide Filters": "收起筛选",
    "Reset": "重置",
    "Add Stat Filter": "添加词缀筛选",
    "Add Stat Group": "添加词缀分组",
    "Direct Whisper": "直接私聊",
    "Whisper": "私聊",
    "Copy Whisper": "复制私聊",
    "Copied!": "已复制",
    "Ignore Player": "屏蔽玩家",
    "Unignore Player": "取消屏蔽",
    "Hide": "隐藏",
    "Show": "显示",
    "Load More": "加载更多",
    "Live Search": "实时搜索",
    "Activate Live Search": "开启实时搜索",
    "Deactivate Live Search": "关闭实时搜索",
    "Refresh": "刷新",
    "Save": "保存",
    "Cancel": "取消",
    "Edit": "编辑",
    "Remove": "移除",
    "Back to Search": "返回搜索",
    "New Search": "新建搜索",
    "Collapse": "折叠",
    "Expand": "展开",
    "Options": "选项",
    # Filter group labels
    "Type Filters": "类型筛选",
    "Equipment Filters": "装备筛选",
    "Requirement Filters": "需求筛选",
    "Map Filters": "地图筛选",
    "Miscellaneous": "杂项",
    "Trade Filters": "交易筛选",
    "Status": "状态",
    "Stat Filters": "词缀筛选",
    "And": "全部满足 (AND)",
    "Count": "至少满足 (COUNT)",
    "Not": "排除 (NOT)",
    "Weighted Sum": "权重求和",
    "Weighted Sum v2": "权重求和 v2",
    "If": "条件 (IF)",
    # Status & sort labels
    "Any": "任意",
    "Yes": "是",
    "No": "否",
    "Online": "在线",
    "Offline": "离线",
    "AFK": "暂离",
    "Online Only": "仅在线",
    "Online in League": "当前赛季在线",
    "Instant Buyout": "立即购买",
    "Instant Buyout and In Person": "立即购买与当面交易",
    "In Person (Online in League)": "当面交易（当前赛季在线）",
    "In Person (Online)": "当面交易（在线）",
    "Exact Price:": "一口价:",
    "Asking Price:": "标价:",
    "Negotiable Price:": "可议价:",
    "Price": "价格",
    "Buyout Price": "一口价",
    "Listed": "上架时间",
    "Sort by": "排序方式",
    "No results found": "未找到匹配物品",
    "Nothing found": "暂无结果",
    "Searching...": "搜索中...",
    "Loading...": "加载中...",
    "Search Items...": "搜索物品...",
    "+ Add Stat Filter": "+ 添加词缀筛选",
    "min": "最小",
    "max": "最大",
    "weight": "权重",
    # Item card headers & properties
    "Item Level": "物品等级",
    "Item Level:": "物品等级:",
    "Level": "等级",
    "Level:": "等级:",
    "Quality": "品质",
    "Quality:": "品质:",
    "Requires": "需求",
    "Requires:": "需求:",
    "Str": "力量",
    "Dex": "敏捷",
    "Int": "智慧",
    "Strength": "力量",
    "Dexterity": "敏捷",
    "Intelligence": "智慧",
    "Armour": "护甲",
    "Evasion Rating": "闪避值",
    "Evasion": "闪避",
    "Energy Shield": "能量护盾",
    "Ward": "结界",
    "Spirit": "精魂",
    "Block chance": "格挡率",
    "Physical Damage": "物理伤害",
    "Elemental Damage": "元素伤害",
    "Fire Damage": "火焰伤害",
    "Cold Damage": "冰霜伤害",
    "Lightning Damage": "闪电伤害",
    "Chaos Damage": "混沌伤害",
    "Critical Hit Chance": "暴击率",
    "Attacks per Second": "每秒攻击次数",
    "Weapon Range": "武器范围",
    "Reload Time": "装填时间",
    "Charm Slots": "护符槽位",
    "Sockets": "插槽",
    "Stack Size": "堆叠数量",
    "Waystone Tier": "换界石阶级",
    "Map Tier": "地图阶级",
    "Item Rarity": "物品稀有度",
    "Item Quantity": "物品数量",
    "Monster Pack Size": "怪物群规模",
    "Corrupted": "已腐化",
    "Unidentified": "未鉴定",
    "Mirrored": "已复制",
    "Sanctified": "已圣化",
    "Twice Corrupted": "双重腐化",
    "Desecrated": "渎灵",
    "Fractured": "已分裂",
    "Normal": "普通",
    "Magic": "魔法",
    "Rare": "稀有",
    "Unique": "暗金",
    "Gem": "宝石",
    "Currency": "通货",
    "Divination Card": "命运卡",
    "Exact Match": "精确匹配",
    "Total": "总计",
    "Note:": "备注:",
    "IGN:": "角色名:",
    "Verify": "核验",
    "Verified": "已核验",
    "Outdated": "已过期",
    "Sold": "已售出",
    "Relative Price": "相对价格",
    "Sum": "总和",
    "Pseudo": "综合",
    "Explicit": "显式",
    "Implicit": "基底",
    "Enchant": "附魔",
    "Rune": "符文",
    "Crafted": "工艺",
    "Sanctum": "圣域",
    "Desecrated": "渎灵",
    "Skill": "技能",
    "Grants Skill": "赋予技能",
    "Flask": "药剂",
    "Life Flask": "生命药剂",
    "Mana Flask": "魔力药剂",
    "Charm": "护符",
    "Consumes {0} of {1} Charges on use": "使用时消耗 {0} / {1} 点充能",
    "Currently has {0} Charges": "当前拥有 {0} 点充能",
    "Recovers {0} Life over {1} Seconds": "在 {1} 秒内恢复 {0} 点生命",
    "Recovers {0} Mana over {1} Seconds": "在 {1} 秒内恢复 {0} 点魔力",
    "Lasts {0} Seconds": "持续 {0} 秒",
    "History": "历史记录",
    "Travel to Hideout": "传送至藏身处",
    "Fee:": "手续费:",
    "Fee": "手续费",
    "No Mana Recovery": "无法回复魔力",
    "Requires no charge to use": "使用时无需充能",
    "Cannot be used more than once per second": "每秒最多只能使用一次",
}

TRADE_UI_TW: dict[str, str] = {
    # Navigation & tabs
    "Search Listed Items": "搜尋裝備",
    "Bulk Item Exchange": "批次兌換",
    "Settings": "設定",
    "About": "關於",
    "Trade": "市集",
    "Standard": "標準模式",
    "Hardcore": "專家模式",
    "Solo Self-Found": "孤狼模式",
    # Main actions
    "Search": "搜尋",
    "Clear": "清除",
    "Clear Filter": "清除篩選",
    "Show Filters": "展開篩選",
    "Hide Filters": "收起篩選",
    "Reset": "重設",
    "Add Stat Filter": "新增詞綴篩選",
    "Add Stat Group": "新增詞綴群組",
    "Direct Whisper": "直接密語",
    "Whisper": "密語",
    "Copy Whisper": "複製密語",
    "Copied!": "已複製",
    "Ignore Player": "封鎖玩家",
    "Unignore Player": "解除封鎖",
    "Hide": "隱藏",
    "Show": "顯示",
    "Load More": "載入更多",
    "Live Search": "即時搜尋",
    "Activate Live Search": "開啟即時搜尋",
    "Deactivate Live Search": "關閉即時搜尋",
    "Refresh": "重新整理",
    "Save": "儲存",
    "Cancel": "取消",
    "Edit": "編輯",
    "Remove": "移除",
    "Back to Search": "返回搜尋",
    "New Search": "新增搜尋",
    "Collapse": "摺疊",
    "Expand": "展開",
    "Options": "選項",
    # Filter group labels
    "Type Filters": "類型篩選",
    "Equipment Filters": "裝備篩選",
    "Requirement Filters": "需求篩選",
    "Map Filters": "地圖篩選",
    "Miscellaneous": "其他",
    "Trade Filters": "交易篩選",
    "Status": "狀態",
    "Stat Filters": "詞綴篩選",
    "And": "全部符合 (AND)",
    "Count": "至少符合 (COUNT)",
    "Not": "排除 (NOT)",
    "Weighted Sum": "權重加總",
    "Weighted Sum v2": "權重加總 v2",
    "If": "條件 (IF)",
    # Status & sort labels
    "Any": "任意",
    "Yes": "是",
    "No": "否",
    "Online": "線上",
    "Offline": "離線",
    "AFK": "暫離",
    "Online Only": "僅限線上",
    "Online in League": "目前聯盟線上",
    "Instant Buyout": "立即購買",
    "Instant Buyout and In Person": "立即購買與當面交易",
    "In Person (Online in League)": "當面交易（目前聯盟線上）",
    "In Person (Online)": "當面交易（線上）",
    "Exact Price:": "直購價:",
    "Asking Price:": "標價:",
    "Negotiable Price:": "可議價:",
    "Price": "價格",
    "Buyout Price": "直購價",
    "Listed": "上架時間",
    "Sort by": "排序方式",
    "No results found": "找不到符合的物品",
    "Nothing found": "尚無結果",
    "Searching...": "搜尋中...",
    "Loading...": "載入中...",
    "Search Items...": "搜尋物品...",
    "+ Add Stat Filter": "+ 新增詞綴篩選",
    "min": "最小",
    "max": "最大",
    "weight": "權重",
    # Item card headers & properties
    "Item Level": "物品等級",
    "Item Level:": "物品等級:",
    "Level": "等級",
    "Level:": "等級:",
    "Quality": "品質",
    "Quality:": "品質:",
    "Requires": "需求",
    "Requires:": "需求:",
    "Str": "力量",
    "Dex": "敏捷",
    "Int": "智慧",
    "Strength": "力量",
    "Dexterity": "敏捷",
    "Intelligence": "智慧",
    "Armour": "護甲",
    "Evasion Rating": "閃避值",
    "Evasion": "閃避",
    "Energy Shield": "能量護盾",
    "Ward": "守護",
    "Spirit": "精魂",
    "Block chance": "格擋率",
    "Physical Damage": "物理傷害",
    "Elemental Damage": "元素傷害",
    "Fire Damage": "火焰傷害",
    "Cold Damage": "冰冷傷害",
    "Lightning Damage": "閃電傷害",
    "Chaos Damage": "混沌傷害",
    "Critical Hit Chance": "暴擊率",
    "Attacks per Second": "每秒攻擊次數",
    "Weapon Range": "武器範圍",
    "Reload Time": "裝填時間",
    "Charm Slots": "護符欄位",
    "Sockets": "插槽",
    "Stack Size": "堆疊數量",
    "Waystone Tier": "換界石階級",
    "Map Tier": "地圖階級",
    "Item Rarity": "物品稀有度",
    "Item Quantity": "物品數量",
    "Monster Pack Size": "怪物群數量",
    "Corrupted": "已汙染",
    "Unidentified": "未鑑定",
    "Mirrored": "已複製",
    "Sanctified": "已聖化",
    "Twice Corrupted": "雙重汙染",
    "Desecrated": "瀆靈",
    "Fractured": "已破裂",
    "Normal": "普通",
    "Magic": "魔法",
    "Rare": "稀有",
    "Unique": "傳奇",
    "Gem": "寶石",
    "Currency": "通貨",
    "Divination Card": "命運卡",
    "Exact Match": "精確符合",
    "Total": "總計",
    "Note:": "備註:",
    "IGN:": "角色名:",
    "Verify": "驗證",
    "Verified": "已驗證",
    "Outdated": "已過期",
    "Sold": "已售出",
    "Relative Price": "相對價格",
    "Sum": "總和",
    "Pseudo": "綜合",
    "Explicit": "顯性",
    "Implicit": "固定",
    "Enchant": "附魔",
    "Rune": "符文",
    "Crafted": "工藝",
    "Sanctum": "聖域",
    "Skill": "技能",
    "Grants Skill": "賦予技能",
    "Flask": "藥劑",
    "Life Flask": "生命藥劑",
    "Mana Flask": "魔力藥劑",
    "Charm": "護符",
    "Consumes {0} of {1} Charges on use": "使用時消耗 {0} / {1} 充能",
    "Currently has {0} Charges": "目前擁有 {0} 充能",
    "Recovers {0} Life over {1} Seconds": "在 {1} 秒內回復 {0} 生命",
    "Recovers {0} Mana over {1} Seconds": "在 {1} 秒內回復 {0} 魔力",
    "Lasts {0} Seconds": "持續 {0} 秒",
    "History": "歷史紀錄",
    "Travel to Hideout": "傳送至藏身處",
    "Fee:": "手續費:",
    "Fee": "手續費",
    "No Mana Recovery": "沒有魔力恢復",
    "Requires no charge to use": "不需充能即可使用",
    "Cannot be used more than once per second": "每秒最多只能使用一次",
}


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8", "replace"))


def clean(s: str | None) -> str:
    if not s:
        return ""
    return SPACE_RE.sub(" ", str(s).replace("\u00a0", " ")).strip()


def to_mod_tpl(s: str) -> str:
    return HASH_RE.sub("#", clean(s))


def load_ninja_dict(fname: str) -> tuple[dict[str, str], dict[str, str]]:
    p = NINJA_DATA_DIR / fname
    if not p.exists():
        return {}, {}
    d = json.loads(p.read_text(encoding="utf-8"))
    exact: dict[str, str] = {}
    exact.update(d.get("exact") or {})
    exact.update(d.get("ui") or {})
    mods: dict[str, str] = dict(d.get("mods") or {})
    return exact, mods


def build_lang_bundle(
    lang: str,
    en_data: dict[str, list],
    zh_data: dict[str, list],
    ui_base: dict[str, str],
    ninja_exact: dict[str, str],
    ninja_mods: dict[str, str],
) -> dict:
    # 1. Stat groups, stat templates by official ID, and option labels
    stat_groups: dict[str, str] = {}
    stats_by_id: dict[str, str] = {}
    stat_options: dict[str, dict[str, str]] = {}

    zh_stat_groups = {g.get("id"): g for g in zh_data["stats"] if g.get("id")}
    en_stat_entries: dict[str, str] = {}

    for g in en_data["stats"]:
        gid = g.get("id")
        if not gid:
            continue
        zg = zh_stat_groups.get(gid)
        if zg and zg.get("label") and CJK_RE.search(zg["label"]):
            stat_groups[gid] = clean(zg["label"])
        for e in g.get("entries") or []:
            eid = e.get("id")
            if eid and e.get("text"):
                en_stat_entries[eid] = clean(e["text"])

    for g in zh_data["stats"]:
        for e in g.get("entries") or []:
            eid = e.get("id")
            txt = clean(e.get("text"))
            if eid and txt and CJK_RE.search(txt):
                stats_by_id[eid] = txt
            opt = e.get("option") or {}
            opts = opt.get("options") or []
            if eid and opts:
                om: dict[str, str] = {}
                for o in opts:
                    oid = o.get("id")
                    otxt = clean(o.get("text"))
                    if oid is not None and otxt and CJK_RE.search(otxt):
                        om[str(oid)] = otxt
                if om:
                    stat_options[eid] = om

    # Cross-fill missing stat IDs from our own poe2db.tw mod templates
    cross_filled_stats = 0
    for eid, en_txt in en_stat_entries.items():
        if eid in stats_by_id:
            continue
        if en_txt in ninja_exact and CJK_RE.search(ninja_exact[en_txt]):
            stats_by_id[eid] = ninja_exact[en_txt]
            cross_filled_stats += 1
            continue
        tpl = to_mod_tpl(en_txt)
        if tpl in ninja_mods and CJK_RE.search(ninja_mods[tpl]):
            stats_by_id[eid] = ninja_mods[tpl]
            cross_filled_stats += 1

    # 2. Item groups, base types, and unique names
    item_groups: dict[str, str] = {}
    items_map: dict[str, str] = {}
    types_map: dict[str, str] = {}
    names_map: dict[str, str] = {}

    zh_item_groups = {g.get("id"): g for g in zh_data["items"] if g.get("id")}
    for g in en_data["items"]:
        gid = g.get("id")
        zg = zh_item_groups.get(gid)
        if not gid or not zg:
            continue
        if zg.get("label") and CJK_RE.search(zg["label"]):
            item_groups[gid] = clean(zg["label"])

        en_entries = g.get("entries") or []
        zh_entries = zg.get("entries") or []

        # Build index by flags+index only when lengths match (official API preserves order per category)
        if len(en_entries) == len(zh_entries):
            for ee, ze in zip(en_entries, zh_entries):
                en_type = clean(ee.get("type"))
                zh_type = clean(ze.get("type"))
                if en_type and zh_type and CJK_RE.search(zh_type):
                    types_map.setdefault(en_type, zh_type)
                    items_map.setdefault(en_type, zh_type)
                en_name = clean(ee.get("name"))
                zh_name = clean(ze.get("name"))
                if en_name and zh_name and CJK_RE.search(zh_name):
                    names_map.setdefault(en_name, zh_name)
                    items_map.setdefault(en_name, zh_name)
        else:
            # Fallback: align any entry whose EN key is present in our poe2db.tw dict
            for ee in en_entries:
                en_type = clean(ee.get("type"))
                en_name = clean(ee.get("name"))
                if en_type and en_type in ninja_exact and CJK_RE.search(ninja_exact[en_type]):
                    types_map.setdefault(en_type, ninja_exact[en_type])
                    items_map.setdefault(en_type, ninja_exact[en_type])
                if en_name and en_name in ninja_exact and CJK_RE.search(ninja_exact[en_name]):
                    names_map.setdefault(en_name, ninja_exact[en_name])
                    items_map.setdefault(en_name, ninja_exact[en_name])

    # Cross-fill any remaining EN item base/unique names from poe2db.tw dictionary
    for g in en_data["items"]:
        for ee in g.get("entries") or []:
            en_type = clean(ee.get("type"))
            en_name = clean(ee.get("name"))
            if en_type and en_type not in types_map and en_type in ninja_exact and CJK_RE.search(ninja_exact[en_type]):
                types_map[en_type] = ninja_exact[en_type]
                items_map.setdefault(en_type, ninja_exact[en_type])
            if en_name and en_name not in names_map and en_name in ninja_exact and CJK_RE.search(ninja_exact[en_name]):
                names_map[en_name] = ninja_exact[en_name]
                items_map.setdefault(en_name, ninja_exact[en_name])

    # 3. Static exchange categories & entries (Currency, Fragments, Runes, etc.)
    static_groups: dict[str, str] = {}
    static_entries: dict[str, str] = {}
    zh_static_groups = {g.get("id"): g for g in zh_data["static"] if g.get("id")}
    for g in en_data["static"]:
        gid = g.get("id")
        zg = zh_static_groups.get(gid)
        if not gid or not zg:
            continue
        if zg.get("label") and CJK_RE.search(zg["label"]):
            static_groups[gid] = clean(zg["label"])
        zh_by_id = {e.get("id"): clean(e.get("text")) for e in (zg.get("entries") or []) if e.get("id")}
        for ee in g.get("entries") or []:
            eid = ee.get("id")
            en_txt = clean(ee.get("text"))
            zh_txt = zh_by_id.get(eid, "")
            if zh_txt and CJK_RE.search(zh_txt):
                static_entries[eid] = zh_txt
                if en_txt:
                    items_map.setdefault(en_txt, zh_txt)
            elif en_txt and en_txt in ninja_exact and CJK_RE.search(ninja_exact[en_txt]):
                static_entries[eid] = ninja_exact[en_txt]
                items_map.setdefault(en_txt, ninja_exact[en_txt])

    # 4. Filters (titles & dropdown options keyed by official IDs)
    filter_groups: dict[str, str] = {}
    filters_text: dict[str, str] = {}
    filter_options: dict[str, dict[str, str]] = {}
    zh_filter_groups = {g.get("id"): g for g in zh_data["filters"] if g.get("id")}

    for g in en_data["filters"]:
        gid = g.get("id")
        zg = zh_filter_groups.get(gid)
        if not gid or not zg:
            continue
        if zg.get("title") and CJK_RE.search(zg["title"]):
            filter_groups[gid] = clean(zg["title"])
        zh_filters = {f.get("id"): f for f in (zg.get("filters") or []) if f.get("id")}
        for ef in g.get("filters") or []:
            fid = ef.get("id")
            zf = zh_filters.get(fid)
            if not fid or not zf:
                continue
            fk = f"{gid}.{fid}"
            if zf.get("text") and CJK_RE.search(zf["text"]):
                filters_text[fk] = clean(zf["text"])
            en_opts = ((ef.get("option") or {}).get("options")) or []
            zh_opts = ((zf.get("option") or {}).get("options")) or []
            zh_opt_map = {str(o.get("id")): clean(o.get("text")) for o in zh_opts if o.get("id") is not None}
            om: dict[str, str] = {}
            for eo in en_opts:
                oid = eo.get("id")
                if oid is None:
                    continue
                ok = str(oid)
                ztxt = zh_opt_map.get(ok, "")
                if ztxt and CJK_RE.search(ztxt):
                    om[ok] = ztxt
                elif clean(eo.get("text")) in ui_base:
                    om[ok] = ui_base[clean(eo.get("text"))]
            if om:
                filter_options[fk] = om

    # 5. Merge UI map + official league names + non-conflicting ninja UI/item fallbacks for DOM pass
    ui_map: dict[str, str] = dict(ui_base)
    leagues_for_lang = (en_data.get("leagues_map") or {}).get(lang) or {}
    for en_lg, zh_lg in leagues_for_lang.items():
        if en_lg and zh_lg and CJK_RE.search(zh_lg):
            ui_map[en_lg] = zh_lg
    for k, v in items_map.items():
        if k not in ui_map:
            ui_map[k] = v

    # Keep small modText map from our poe2db.tw exact/mod entries (for any string-only mods)
    mod_text: dict[str, str] = {}
    for k, v in ninja_mods.items():
        if CJK_RE.search(v) and "#" in k and "#" in v:
            mod_text[k] = v

    today = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    bundle = {
        "meta": {
            "lang": "zh-TW" if lang == "tw" else "zh-CN",
            "version": f"1.2.1-{today}",
            "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "source": f"official-api-{lang}+poe2db",
            "counts": {
                "stats": len(stats_by_id),
                "statsCrossFilled": cross_filled_stats,
                "types": len(types_map),
                "names": len(names_map),
                "static": len(static_entries),
                "filters": len(filters_text),
                "ui": len(ui_map),
            },
        },
        "statGroups": stat_groups,
        "stats": stats_by_id,
        "statOptions": stat_options,
        "itemGroups": item_groups,
        "types": types_map,
        "names": names_map,
        "staticGroups": static_groups,
        "static": static_entries,
        "filterGroups": filter_groups,
        "filters": filters_text,
        "filterOptions": filter_options,
        "leagues": en_data.get("leagues_map", {}),
        "ui": ui_map,
        "modText": mod_text,
    }
    return bundle


def write_js_bundle(path: Path, global_name: str, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    path.write_text(f"globalThis.{global_name}={body};\n", encoding="utf-8")
    mb = path.stat().st_size / (1024 * 1024)
    c = payload["meta"]["counts"]
    print(
        f"  Wrote {path.name} ({mb:.2f} MB) | stats={c['stats']} (xfill={c['statsCrossFilled']}), "
        f"types={c['types']}, names={c['names']}, static={c['static']}, filters={c['filters']}, ui={c['ui']}"
    )


def main() -> int:
    print("Fetching 12 official PoE2 Trade API endpoints...")
    raw: dict[str, dict[str, list]] = {}
    for lang, base in ENDPOINTS.items():
        raw[lang] = {}
        for kind in ("stats", "items", "filters", "static", "leagues"):
            url = f"{base}/{kind}"
            data = fetch_json(url)
            raw[lang][kind] = data.get("result") or []
            print(f"  OK {lang}/{kind}: {len(raw[lang][kind])} groups")

    # Build EN -> CN/TW league lookup map for convenience
    leagues_cn = {}
    leagues_tw = {}
    en_l = raw["en"]["leagues"]
    cn_l = raw["cn"]["leagues"]
    tw_l = raw["tw"]["leagues"]
    if len(en_l) == len(cn_l):
        leagues_cn = {e["id"]: c["id"] for e, c in zip(en_l, cn_l) if e.get("id") and c.get("id")}
    if len(en_l) == len(tw_l):
        leagues_tw = {e["id"]: t["id"] for e, t in zip(en_l, tw_l) if e.get("id") and t.get("id")}
    raw["en"]["leagues_map"] = {"cn": leagues_cn, "tw": leagues_tw}

    cn_exact, cn_mods = load_ninja_dict("dict_zh_cn.json")
    tw_exact, tw_mods = load_ninja_dict("dict_zh_tw.json")

    print("\nBuilding clean-room trade bundles...")
    bundle_cn = build_lang_bundle("cn", raw["en"], raw["cn"], TRADE_UI_CN, cn_exact, cn_mods)
    bundle_tw = build_lang_bundle("tw", raw["en"], raw["tw"], TRADE_UI_TW, tw_exact, tw_mods)

    write_js_bundle(OUT_DIR / "trade_zh_cn.js", "__POE2_TK_TRADE_CN__", bundle_cn)
    write_js_bundle(OUT_DIR / "trade_zh_tw.js", "__POE2_TK_TRADE_TW__", bundle_tw)
    print("Done.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
