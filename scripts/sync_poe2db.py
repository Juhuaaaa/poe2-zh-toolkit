#!/usr/bin/env python3
"""
Sync PoE2 Simplified Chinese (zh-CN) and Traditional Chinese (zh-TW) dictionaries
directly from poe2db.tw (/us/, /cn/, /tw/) using Python 3 stdlib only.

Outputs:
  - extension/data/dict_zh_cn.json
  - extension/data/dict_zh_tw.json
"""

from __future__ import annotations

import concurrent.futures
import datetime as dt
import html as html_mod
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "extension" / "data"

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

NBSP_RE = re.compile(r"\u00a0")
CRLF_RE = re.compile(r"\r\n?")
SPACES_RE = re.compile(r"[ \t]+")
BR_RE = re.compile(r"<br\s*/?>", re.IGNORECASE)
TAG_RE = re.compile(r"<[^>]+>")
# PoE2DB passive tree embeds keyword markup like [Block|Block], [Spell|法術], [Hit]
BRACKET_PIPE_RE = re.compile(r"\[[^\[\]|]+\|([^\[\]]+)\]")
BRACKET_SIMPLE_RE = re.compile(r"\[([^\[\]|]+)\]")
CJK_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")
DASH_CLASS = "—–−-"
# Must match extension/src/normalizer.js identically
RANGE_OR_NUM_RE = re.compile(
    rf"\(\s*[+-]?\d+(?:\.\d+)?\s*[{DASH_CLASS}]\s*[+-]?\d+(?:\.\d+)?\s*\)|\d+(?:\.\d+)?"
)

# Priority order for autocompletecb category collision resolution (lower number = higher priority)
AUTOCOMPLETE_PRIORITY = {
    "Skill Gems": 1,
    "Support Gems": 2,
    "Meta Skill Gem": 3,
    "Unique": 4,
    "Stackable Currency": 5,
    "Omen": 6,
    "Augment": 7,
    "Waystones": 8,
    "Amulets": 10,
    "Rings": 10,
    "Belts": 10,
    "Charms": 10,
    "Jewels": 10,
    "Timeless Jewel": 10,
    "Flasks": 10,
    "Quivers": 10,
    "Body Armours": 11,
    "Helmets": 11,
    "Gloves": 11,
    "Boots": 11,
    "Shields": 11,
    "Tower Shields": 11,
    "Bucklers": 11,
    "Crest Shields": 11,
    "Targes": 11,
    "Foci": 11,
    "Bows": 12,
    "Crossbows": 12,
    "Quarterstaves": 12,
    "Spears": 12,
    "Staves": 12,
    "Wands": 12,
    "Sceptres": 12,
    "One Hand Maces": 12,
    "Two Hand Maces": 12,
    "One Hand Swords": 12,
    "Two Hand Swords": 12,
    "One Hand Axes": 12,
    "Two Hand Axes": 12,
    "Daggers": 12,
    "Claws": 12,
    "Flails": 12,
    "Talismans": 12,
    "Item Classes": 15,
    "Gem Tags": 16,
    "Passive": 20,
    "Keywords": 25,
    "WorldAreas": 40,
    "Monster": 50,
    "Quest": 60,
    "Achievements": 70,
}

# Curated poe.ninja/poe2 UI & Tooltip headers (CN / TW authentic terminology)
UI_ZH_CN: dict[str, str] = {
    # Navigation & Sections
    "Economy": "经济物价",
    "Builds": "构筑",
    "Build": "构筑",
    "Streamers": "主播",
    "Profile": "角色档案",
    "Search": "搜索",
    "Filter": "筛选",
    "Filters": "筛选",
    "Clear": "清除",
    "Clear all": "清除全部",
    "Reset": "重置",
    "Apply": "应用",
    "Close": "关闭",
    "Back": "返回",
    "Next": "下一页",
    "Previous": "上一页",
    "More": "更多",
    "Show more": "显示更多",
    "Show less": "收起",
    "All": "全部",
    "None": "无",
    "Overview": "概览",
    "Summary": "摘要",
    "Details": "详情",
    "Compare": "对比",
    "Export": "导出",
    "Copy": "复制",
    "Copied": "已复制",
    "Share": "分享",
    "League": "赛季",
    "Leagues": "赛季",
    "Standard": "标准模式",
    "Hardcore": "专家模式",
    "Solo Self-Found": "独狼模式",
    "SSF": "独狼",
    "Ladder": "天梯",
    "Time Machine": "时间机器",
    "Snapshot": "快照",
    "Day": "天",
    "Week": "周",
    "Latest": "最新",
    "Loading...": "加载中...",
    "No results found": "未找到结果",
    # Economy Categories
    "Currency": "通货",
    "Fragments": "碎片",
    "Omens": "预兆",
    "Essences": "精华",
    "Runes": "符文",
    "Soul Cores": "灵魂核心",
    "Augments": "镶嵌物",
    "Idols": "神像",
    "Tablets": "碑牌",
    "Waystones": "换界石",
    "Divination Cards": "命运卡",
    "Artifacts": "探险通货",
    "Catalysts": "催化剂",
    "Distilled Emotions": "精炼情感",
    "Liquid Emotions": "液态情感",
    "Breachstones": "裂隙石",
    "Delirium": "惊悸迷雾",
    "Expedition": "先祖秘藏",
    "Ritual": "驱灵仪式",
    "Breach": "裂隙",
    "Abyss": "深渊",
    "Splinters": "裂片",
    "Unique Weapons": "暗金武器",
    "Unique Armours": "暗金护甲",
    "Unique Accessories": "暗金饰品",
    "Unique Flasks": "暗金药剂",
    "Unique Charms": "暗金护符",
    "Unique Jewels": "暗金珠宝",
    "Unique Relics": "暗金圣物",
    "Unique Tablets": "暗金碑牌",
    "Skill Gems": "技能宝石",
    "Support Gems": "辅助宝石",
    "Spirit Gems": "精魂宝石",
    "Meta Gems": "元技能宝石",
    "Base Types": "装备底材",
    "Uncut Gems": "未切割宝石",
    # Economy Table Columns
    "Name": "名称",
    "Price": "价格",
    "Value": "价值",
    "Chaos Value": "混沌石价值",
    "Divine Value": "神圣石价值",
    "Exalted Value": "崇高石价值",
    "Change": "涨跌",
    "Last 7 days": "近 7 天",
    "Volume": "成交量",
    "Listing": "挂单",
    "Listings": "挂单",
    "Stock": "库存",
    "Sparkline": "走势图",
    "Low confidence": "低置信度",
    "Trend": "趋势",
    "Buying": "收购",
    "Selling": "出售",
    "Trade": "市集",
    "Rate": "汇率",
    # Builds Filters & Sidebar
    "Classes": "职业",
    "Class": "职业",
    "Ascendancy": "升华",
    "Ascendancies": "升华职业",
    "Skills": "技能",
    "Main Skills": "核心技能",
    "All Skills": "全部技能",
    "Active Skills": "主动技能",
    "Supports": "辅助",
    "Items": "装备",
    "Item": "装备",
    "Equipment": "装备栏",
    "Equipped Items": "已装备",
    "Uniques": "暗金",
    "Unique": "暗金",
    "Rare": "稀有",
    "Magic": "魔法",
    "Normal": "普通",
    "Keystones": "核心天赋",
    "Keystone": "核心天赋",
    "Notables": "大点天赋",
    "Notable": "大点天赋",
    "Passives": "天赋",
    "Passive Tree": "天赋树",
    "Passive Skills": "天赋技能",
    "Atlas Tree": "异界天赋树",
    "Jewels": "珠宝",
    "Jewel": "珠宝",
    "Flasks": "药剂",
    "Charms": "护符",
    "Anoints": "涂油",
    "Anoint": "涂油",
    "Weapon Set": "武器组",
    "Weapon Set 1": "武器组 1",
    "Weapon Set 2": "武器组 2",
    "Weapon 1": "主手武器",
    "Weapon 2": "副手武器",
    "Offhand": "副手",
    "Helmet": "头盔",
    "Body Armour": "胸甲",
    "Gloves": "手套",
    "Boots": "鞋子",
    "Belt": "腰带",
    "Amulet": "项链",
    "Ring": "戒指",
    "Ring 1": "戒指 1",
    "Ring 2": "戒指 2",
    "Quiver": "箭袋",
    "Shield": "盾牌",
    "Focus": "法器",
    "Weapons": "武器",
    "Armour": "护甲",
    "Armours": "护甲",
    "Accessories": "饰品",
    "Heatmap": "热力图",
    "Usage": "使用率",
    "Characters": "角色",
    "Character": "角色",
    "Level": "等级",
    "Experience": "经验",
    "Rank": "排名",
    "Sort by": "排序方式",
    "Search characters...": "搜索角色...",
    "Search skills...": "搜索技能...",
    "Search items...": "搜索装备...",
    # Character Profile Stats
    "Stats": "属性",
    "Character Stats": "角色属性",
    "Defences": "防御",
    "Defense": "防御",
    "Defenses": "防御",
    "Offence": "进攻",
    "Offense": "进攻",
    "Attributes": "基础属性",
    "Resistances": "抗性",
    "Life": "生命",
    "Energy Shield": "能量护盾",
    "Mana": "魔力",
    "Spirit": "精魂",
    "Evasion": "闪避",
    "Evasion Rating": "闪避值",
    "Block": "格挡",
    "Block Chance": "格挡率",
    "Effective Hit Pool": "有效生命池",
    "EHP": "有效生命",
    "Strength": "力量",
    "Dexterity": "敏捷",
    "Intelligence": "智慧",
    "Fire Resistance": "火焰抗性",
    "Cold Resistance": "冰霜抗性",
    "Lightning Resistance": "闪电抗性",
    "Chaos Resistance": "混沌抗性",
    "Movement Speed": "移动速度",
    "Attack Speed": "攻击速度",
    "Cast Speed": "施法速度",
    "Critical Hit Chance": "暴击率",
    "Critical Damage Bonus": "暴击伤害加成",
    "Accuracy": "命中值",
    "Damage": "伤害",
    "DPS": "秒伤",
    "Full DPS": "总秒伤",
    "Combined DPS": "综合秒伤",
    "Total DPS": "总秒伤",
    "Hit Damage": "击中伤害",
    "Average Hit": "平均击中伤害",
    "Physical Damage": "物理伤害",
    "Elemental Damage": "元素伤害",
    "Fire Damage": "火焰伤害",
    "Cold Damage": "冰霜伤害",
    "Lightning Damage": "闪电伤害",
    "Chaos Damage": "混沌伤害",
    "PoB Code": "PoB 代码",
    "Copy PoB code": "复制 PoB 代码",
    "Open in Path of Building": "在 PoB 中打开",
    "Skill Setup": "技能配置",
    "Gem Links": "技能连接",
    "Main Hand": "主手",
    "Off Hand": "副手",
    # Tooltip Headers & Mod Flags
    "Item Level": "物品等级",
    "Area Level": "区域等级",
    "Requires": "需求",
    "Quality": "品质",
    "Critical Hit Chance:": "暴击率:",
    "Attacks per Second": "每秒攻击次数",
    "Reload Time": "装填时间",
    "Weapon Range": "武器范围",
    "Charm Slots": "护符槽位",
    "Duration": "持续时间",
    "Charges": "充能",
    "Cooldown Time": "冷却时间",
    "Cast Time": "施法时间",
    "Attack Time": "攻击时间",
    "Mana Cost": "魔力消耗",
    "Spirit Reservation": "精魂保留",
    "Reservation": "保留",
    "Corrupted": "已腐化",
    "Mirrored": "已复制",
    "Unidentified": "未鉴定",
    "Desecrated": "渎灵",
    "Fractured": "分裂",
    "Sanctified": "圣化",
    "Mutated": "变异",
    "Anointed": "涂油",
    "Allocates": "配置天赋",
    "Grants Skill": "赋予技能",
    "Prefix": "前缀",
    "Suffix": "后缀",
    "Prefixes": "前缀",
    "Suffixes": "后缀",
    "Implicit": "基底",
    "Explicit": "显式",
    "Enchant": "附魔",
    "Enchanted": "附魔",
    "Sockets": "插槽",
    "Socketed": "已镶嵌",
    "Stack Size": "堆叠数量",
    "Limited to": "限额",
    "Radius": "范围",
    "Unmet": "未满足",
    "Note": "备注",
    "Physical": "物理",
    "Fire": "火焰",
    "Cold": "冰霜",
    "Lightning": "闪电",
    "Chaos": "混沌",
    "Elemental": "元素",
    "Attack": "攻击",
    "Spell": "法术",
    "Melee": "近战",
    "Projectile": "投射物",
    "Minion": "召唤生物",
    "Totem": "图腾",
    "Curse": "诅咒",
    "Aura": "光环",
    "Herald": "捷",
    "Buff": "增益",
    "Debuff": "减益",
    "Channelled": "引导",
    "AoE": "范围效果",
    "Area of Effect": "范围效果",
    # Extra Character / Builds / Quest UI
    "Base Jewels": "基础珠宝",
    "Ascendancy & Keystones": "升华与核心天赋",
    "Quest Rewards": "任务奖励",
    "Choices": "选项",
    "Open": "打开",
    "Enlarge": "放大",
    "Shrink": "缩小",
    "Collapse": "收起",
    "Expand": "展开",
    "Weapons & Offhand": "武器与副手",
    "Armour & Accessories": "护甲与饰品",
    "Gems": "宝石",
    "Weapon Swap": "武器切换",
    "AVG": "均伤",
    "DOT": "持续",
    "Crit": "暴击",
    "Hit": "命中",
    "Speed": "速度",
    "Total": "总计",
    "Allocated": "已配置",
    "Unallocated": "未配置",
    "Export to PoB": "导出到 PoB",
    "Import": "导入",
    "Settings": "设置",
    "Display": "显示",
    "More Info": "更多信息",
    "Show all": "显示全部",
    "Hide": "隐藏",
    "Active": "主动",
    "Passive": "天赋",
    "Ascendancy Passive": "升华天赋",
    "Small Passive": "小型天赋",
    "Notable Passive": "核心大点",
    "Keystone Passive": "基石天赋",
    "Jewel Socket": "珠宝插槽",
    "Charm": "护符",
    "Relic": "圣物",
    "Relics": "圣物",
    "Clan Relics": "部族圣物",
    "Venom Draught": "毒液饮剂",
    "Karui Lesson": "卡鲁课程",
    "Passive Tree Points": "天赋点数",
    "Weapon Set Points": "武器组天赋点",
    "Ascendancy Points": "升华点数",
    # Live-audited poe.ninja/poe2 UI (Nav, Footer, Builds, Character, Economy)
    "Passive Skill Tree": "天赋树",
    "Log in": "登录",
    "Account": "账号",
    "Contribute": "贡献",
    "Support the site": "赞助本站",
    "About": "关于",
    "Docs & FAQ": "文档与常见问题",
    "Statistics": "统计",
    "Data dumps": "数据导出",
    "Resources": "资源",
    "Privacy Policy": "隐私政策",
    "Available Leagues": "可用赛季",
    "Challenge Leagues": "挑战赛季",
    "Past leagues": "往期赛季",
    "Permanent Leagues": "永久赛季",
    "Private Leagues": "私人赛季",
    "Add private league": "添加私人赛季",
    "Ended": "已结束",
    "Frozen": "已冻结",
    "Top Classes Per League": "各赛季热门职业",
    "See all builds": "查看全部构筑",
    "Current leagues": "当前赛季",
    "Previous leagues": "往期赛季",
    "Private leagues": "私人赛季",
    "Latest snapshot": "最新快照",
    "Search filters...": "搜索筛选条件...",
    "Add your character": "添加你的角色",
    "Passive heatmap": "天赋热力图",
    "Columns": "显示列",
    "Only show items of type": "仅显示类型",
    "Spirit Skills": "精魂技能",
    "Main Skill Traits": "核心技能特性",
    "Damage Type": "伤害类型",
    "Delivery": "施放方式",
    "Anointed Passives": "涂油天赋",
    "Weapon Configuration": "武器配置",
    "Squire": "侍从",
    "ES": "护盾",
    "Unknown": "未知",
    "Vaal Body Part": "瓦尔肢体",
    "Vaal body parts": "瓦尔肢体",
    "Weapon": "武器",
    "View Profile": "查看档案",
    "Last fetched": "最后抓取",
    "Import Code for Path of Building": "导入 Path of Building 代码",
    "Build Planner": "构筑模拟器",
    "Defensive": "防御属性",
    "Energy shield": "能量护盾",
    "Runic Ward": "符文结界",
    "Damage Reduction": "伤害减免",
    "Damage Taken": "承受伤害",
    "Evasion rating": "闪避值",
    "Physical taken as": "物理转伤",
    "Effective Health Pool": "有效生命池",
    "Max Hit": "最大承受击中",
    "Recovery": "恢复",
    "Life regen": "生命秒回",
    "Life leech + on hit": "生命偷取与击回",
    "Life recoup": "生命吸纳",
    "Life on block": "格挡回复生命",
    "avg": "均伤",
    "dot": "持续",
    "Passive tree": "天赋树",
    "General": "常规",
    "Equipment & Tablets": "装备与碑牌",
    "Abyssal Bones": "深渊之骨",
    "Lineage Gems": "血脉宝石",
    "Forgemarks & Bloodmarks": "锻印与血印",
    "Precursor Tablets": "先驱碑牌",
    "Volume / Hour": "每小时成交量",
    "Most Popular": "最受欢迎",
    "Two Hand Mace": "双手锤",
    "One Hand Mace": "单手锤",
    "Two Hand Sword": "双手剑",
    "One Hand Sword": "单手剑",
    "Two Hand Axe": "双手斧",
    "One Hand Axe": "单手斧",
    "Body Armour": "胸甲",
    "Quarterstaff": "细杖",
    "Crossbow": "弩",
    "Bow": "弓",
    "Spear": "长矛",
    "Wand": "法杖",
    "Sceptre": "短杖",
    "Staff": "长杖",
    "Flail": "连枷",
    "Dagger": "匕首",
    "Claw": "爪",
    "Buckler": "轻盾",
    "Tower Shield": "塔盾",
    "Crest Shield": "纹章盾",
    "Guarding Arm": "护卫之臂",
    "Combat Arm": "强袭之臂",
    "Evasive Leg": "闪避之腿",
    "Restorative Leg": "复苏之腿",
    "Valley of the Titans": "巨人之谷",
    "The Venom Crypts": "蛇毒地窟",
    "Whakapanu Island": "瓦卡帕努岛",
    "Abandoned Prison": "废弃监牢",
    "Trial of the Ancestors": "命运试炼",
    "Goddess of Justice": "正义女神",
    # Builds sidebar rarity+slot, DPS tooltip, Recovery, Gem tags & footer
    "Attack/Cast Rate": "攻击/施法频率",
    "Hit Chance": "命中率",
    "AoE Radius": "范围半径",
    "Damage Types": "伤害类型",
    "Mana regen": "魔力秒回",
    "Mana leech": "魔力偷取",
    "Mana leech + on hit": "魔力偷取与击回",
    "Mana recoup": "魔力吸纳",
    "Mana on kill": "击杀回复魔力",
    "Life on kill": "击杀回复生命",
    "ES regen": "护盾秒回",
    "Energy shield regen": "护盾秒回",
    "ES recharge": "护盾充能",
    "Energy shield recharge": "护盾充能",
    "Energy shield leech": "护盾偷取",
    "Energy shield recoup": "护盾吸纳",
    "Skills can be managed in the Skills Panel.": "可在技能面板中管理技能。",
    "Conditional": "条件",
    "Strike": "打击",
    "Slam": "猛击",
    "Sword": "剑",
    "Mace": "锤",
    "Axe": "斧",
    "Warcry": "战吼",
    "Mark": "印记",
    "Nova": "新星",
    "Travel": "位移",
    "Payoff": "清算",
    "Persistent": "持续",
    "Shapeshift": "变形",
    "Companion": "伙伴",
    "Hazard": "危机",
    "Banner": "战旗",
    "Channelling": "引导",
    "Trigger": "触发",
    "Meta": "元技能",
    "Orb": "法球",
    "Brand": "烙印",
    "Trap": "陷阱",
    "Mine": "地雷",
    "Flask": "药剂",
    "Two Handed Sword": "双手剑",
    "One Handed Sword": "单手剑",
    "Two Handed Mace": "双手锤",
    "One Handed Mace": "单手锤",
    "Two Handed Axe": "双手斧",
    "One Handed Axe": "单手斧",
    "Two Handed Weapon": "双手武器",
    "One Handed Weapon": "单手武器",
    "Unarmed": "空手",
    "Equipment": "装备栏",
    "Skills": "技能",
    # Round-3 UI (character bar, defensive, recovery, rune/support tooltips)
    "Back to search": "返回搜索",
    "Favorite": "收藏",
    "Unfavorite": "取消收藏",
    "< Previous": "< 上一页",
    "Next >": "下一页 >",
    "Fire taken as": "火焰转伤",
    "Cold taken as": "冰霜转伤",
    "Lightning taken as": "闪电转伤",
    "Chaos taken as": "混沌转伤",
    "Life leech + on hit (overleech)": "生命偷取与击回（溢出）",
    "Socket-bound": "插槽绑定",
    "Cost Multiplier": "消耗倍率",
    "Support Gem Requirements": "辅助宝石需求",
    "Source": "来源",
    "Martial Weapon": "战斗武器",
    "Martial Weapons": "战斗武器",
    "Wand or Staff": "法杖或长杖",
    "Weapon or Armour": "武器或护甲",
    "Uncut Support Gem": "未切割辅助宝石",
    "Uncut Skill Gem": "未切割技能宝石",
    "Uncut Spirit Gem": "未切割精魂宝石",
    "Prolonged Duration": "持续时间延长",
    "Life Leech": "生命偷取",
    "No Crit": "无暴击",
    "Projectiles": "投射物",
    "Pit Fighter": "角斗士",
    "Choice of Power": "力量之选",
    "Sword": "剑",
    "Mace": "锤",
    "Axe": "斧",
    "Dagger": "匕首",
    "Claw": "爪",
    "Flail": "连枷",
    "Spear": "长矛",
    "Bow": "弓",
    "Quiver": "箭袋",
    "Wand": "法杖",
    "Staff": "长杖",
    "Sceptre": "短杖",
    "Focus": "法器",
    "Shield": "盾牌",
    "Advertisements": "广告",
    # Final live Edge polish
    "Abundance": "丰饶",
    "(trigger)": "(触发)",
    "Loading passive tree...": "正在加载天赋树...",
    "Categories": "分类",
    "Atlas": "异界",
    "Type": "类型",
    "Value Display": "价值显示",
    "Adaptive": "自适应",
    "# Listed": "挂单数",
    "Reset all filters": "重置全部筛选",
    "Not enough data": "数据不足",
    "Socketless Boots": "无槽鞋子",
    "Targe": "圆盾",
    "proj / c": "投射物 / 施放",
    "Privacy Settings": "隐私设置",
    "Select 1 free Weapon Mastery for each Weapon Set": "为每组武器套组选择 1 个免费武器专精",
    # Round-4 (12-page random Edge audit + 3 new screenshots)
    "Evade chance": "闪避几率",
    "Deflect chance": "偏转几率",
    "Companion redirect": "伙伴分担伤害",
    "Recharge delay": "充能延迟",
    "Missing": "缺失",
    "Other": "其他",
    "Point Blank": "零点射击",
    "Talisman": "魔符",
    "Timeless Jewel": "永恒珠宝",
    "Decrepifying Arm": "衰朽之臂",
    "Surefooted Leg": "稳步之腿",
    "Restraint": "克制",
    "All Flames of Chayula that you manifest are Purple": "你显现的所有夏乌拉之焰均为紫色",
    "Adapt to the highest Elemental Damage Type of each Hit you take": "每次受到击中时，你会适应击中伤害最高的元素伤害类型",
    # Round-5 (deep 18-page + 69 live tooltip sweep)
    "(granted)": "(赋予)",
    "Core Drop Pool": "核心掉落池",
    "Base": "基础",
    "BASE": "基础",
    "TREE": "天赋",
    "SKILL": "技能",
    "Increased": "提高",
    "Override": "覆盖",
    "Over cap": "溢出上限",
    "Enemy": "敌人",
    "Hit size": "击中伤害",
    "Effective armour": "有效护甲",
    "% of Armour applied": "护甲生效比例",
    "Cold Damage Reduction": "冰霜伤害减免",
    "Fire Damage Reduction": "火焰伤害减免",
    "Lightning Damage Reduction": "闪电伤害减免",
    "Chaos Damage Reduction": "混沌伤害减免",
    "Deferred life loss": "延迟生命损失",
    "Deferred over 4 seconds": "4 秒内延迟结算",
    "Life Loss Prevented": "阻挡的生命损失",
    "Physical flat vs projectiles": "投射物物理点伤",
    "Maximum Fire Resistance": "火焰抗性上限",
    "Maximum Cold Resistance": "冰霜抗性上限",
    "Maximum Lightning Resistance": "闪电抗性上限",
    "Maximum Chaos Resistance": "混沌抗性上限",
    "Explosion": "爆炸",
    "Anoints": "涂油",
    "Click the row for the full breakdown": "点击该行查看完整明细",
    "Click for quest details": "点击查看任务详情",
    "Click on keystones or jewels to highlight their location on the tree. Click again to clear.": "点击核心天赋或珠宝可在天赋树上高亮其位置，再次点击取消。",
    "View all characters for this account. May contain more recent versions of this character.": "查看该账号下的全部角色（可能包含此角色更新的快照）。",
    "Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.": "放入天赋树上已配置的珠宝插槽中。右键点击可将其从插槽移除。",
    "Used automatically when condition is met. Can only hold charges while in belt. Refill at Wells or by killing monsters.": "满足条件时自动触发。仅在腰带内才能保存充能。可在水井或击杀怪物时补充。",
    "Dark Consequences": "黑暗恶果",
    "Rupture the Flesh": "撕裂血肉",
    "Motoric Implants": "运动植入体",
    "Sprinters Leg": "疾奔之腿",
    "Shroud": "幽影",
    "Equipment has no Attribute Requirements": "装备无属性需求",
    "Cannot be Stunned": "无法被晕眩",
    "Grants Immunity to Freeze": "免疫冰冻",
    "Caster Modifiers": "法术词缀",
    "Life Modifiers": "生命词缀",
    "Mana Modifiers": "魔力词缀",
    "Attack Modifiers": "攻击词缀",
    "Defence Modifiers": "防御词缀",
    "Defense Modifiers": "防御词缀",
    "Elemental Modifiers": "元素词缀",
    "Physical Modifiers": "物理词缀",
    "Fire Modifiers": "火焰词缀",
    "Cold Modifiers": "冰霜词缀",
    "Lightning Modifiers": "闪电词缀",
    "Chaos Modifiers": "混沌词缀",
    "Speed Modifiers": "速度词缀",
    "Critical Modifiers": "暴击词缀",
    "Attribute Modifiers": "属性词缀",
    "Resistance Modifiers": "抗性词缀",
    "Multiple Projectiles can hit the same target": "多个投射物可击中同一目标",
    "Copies parent gem level": "与主技能宝石同级",
    "Stats scale to parent gem level": "属性随主技能宝石等级成长",
    "Instant": "瞬发",
    "Twice Corrupted": "双重腐化",
    "Remnant": "残片",
    "Sustained": "持续",
    "Chaining": "连锁",
    "Movement": "移动",
    "Endurance Charges": "耐力球",
    "Frenzy Charges": "狂怒球",
    "Power Charges": "暴击球",
    "Modifiers": "词缀",
    "Enemy accuracy": "敌人命中",
    "Effective mitigation": "有效减伤",
    "Deflect effect": "偏转效果",
    "Faster Start of Recharge": "充能开始时间缩短",
    "Life Leech + Gain on Hit": "生命偷取 + 击中回复",
    "Gain on hit": "击中回复",
    "Hits": "击中",
    "Damage over time": "持续伤害",
    "DAMAGE OVER TIME": "持续伤害",
    "QUEST": "任务",
    "Arrow": "箭矢",
    "Impact": "冲击",
    "Gas Cloud": "毒气云",
    "Icy Blast": "寒冰爆",
    "Fire-Infused": "火焰灌注",
    "Cold-Infused": "冰霜灌注",
    "Shards": "碎片",
    "Bolt": "雷矢",
    "Fiery Explosion": "烈焰爆炸",
    "Arcing Bolt": "弧光雷矢",
    "Icy Wave": "冰霜波",
    "Sand Disk": "沙盘",
    "Collision": "碰撞",
    "Improved Bolt": "强化雷矢",
    "Corrupted Cry": "腐化战吼",
    "Virulent Burst": "剧毒爆发",
    "Serpent": "巨蛇",
    "Gale Force": "狂风之力",
    "Charged Bolts": "充能雷矢",
    "Wall": "火墙",
    "Combust": "引燃",
    "Eruption": "喷发",
    "Charged Blades": "充能飞刃",
    "Fissures": "裂缝",
    "Shockwave": "冲击波",
    "Volcanic Steps": "火山踏步",
    "Aftershock": "余震",
    "Implosion": "内爆",
    "Mirage": "幻影",
    "Crystal": "水晶",
    "Swing": "挥击",
    "Shade Explosion": "暗影爆炸",
    "Summon Demon Magus": "召唤恶魔法师",
    "Living Lightning": "活化闪电",
    "Living Bolt (<<support_context_attack>>)": "活化雷矢 (攻击)",
    "Living Bolt (<<support_context_spell>>)": "活化雷矢 (法术)",
    "Voltaic Fulmination": "雷霆轰击",
    "Mastery": "专精",
    "Breachlord": "裂隙领主",
    "Retreat": "撤退",
    "Brutality": "残暴",
    "Execute": "斩杀",
    "Defy": "抗衡",
    "Zenith": "巅峰",
    "Seal": "印记",
    "Durability": "耐久",
    "Vanguard": "先锋",
    "Steadfast": "坚定",
    "Retaliate": "反击",
    "Pursuit": "追击",
    "Refraction": "折射",
    "Direstrike": "致命打击",
    "Overabundance": "过剩",
    "Strike quickly with your Maces, alternating between them.": "用你的锤类武器快速打击，并在两者之间交替。",
    "Strike quickly with your Daggers, alternating between them. When Ambushing, dash to your target to Strike.": "用你的匕首快速打击，并在两者之间交替。伏击时冲向目标进行打击。",
    "Supported Skills Consume Parried Debuff on Hit to grant a Frenzy Charge": "被辅助技能击中时消耗被招架减益状态，以获得 1 个狂怒球",
    "Supported Skills Impale on Hit": "被辅助技能击中时施加穿刺",
    "Improves 1 Bolt per Power of enemies from": "从敌人身上消耗冻结时，敌人每有一点威力值强化 1 个闪电",
    "When Ambushing, both weapons Hit separately with 30%": "伏击时，两把武器分别击中并具有 30%",
    "Abundant Remnants": "丰沛残片",
    "Harmonic Remnants": "谐振残片",
    "Boosted Strike": "强化打击",
    "Death Eater": "噬魂者",
    "Long Fuse": "长引信",
    "Short Fuse": "短引信",
    "Grants Cooldown": "赋予冷却",
    "Armour Demolisher": "护甲粉碎",
    "Zerphi's Legacy": "泽菲的遗产",
    "Uhtred of Kalguur": "卡古尔的乌特雷德",
}

UI_ZH_TW: dict[str, str] = {
    # Navigation & Sections
    "Economy": "經濟物價",
    "Builds": "流派構築",
    "Build": "流派",
    "Streamers": "實況主",
    "Profile": "角色檔案",
    "Search": "搜尋",
    "Filter": "篩選",
    "Filters": "篩選",
    "Clear": "清除",
    "Clear all": "清除全部",
    "Reset": "重置",
    "Apply": "套用",
    "Close": "關閉",
    "Back": "返回",
    "Next": "下一頁",
    "Previous": "上一頁",
    "More": "更多",
    "Show more": "顯示更多",
    "Show less": "收起",
    "All": "全部",
    "None": "無",
    "Overview": "總覽",
    "Summary": "摘要",
    "Details": "詳細",
    "Compare": "比較",
    "Export": "匯出",
    "Copy": "複製",
    "Copied": "已複製",
    "Share": "分享",
    "League": "聯盟",
    "Leagues": "聯盟",
    "Standard": "標準模式",
    "Hardcore": "專家模式",
    "Solo Self-Found": "單人自力",
    "SSF": "自力",
    "Ladder": "天梯",
    "Time Machine": "時光機",
    "Snapshot": "快照",
    "Day": "天",
    "Week": "週",
    "Latest": "最新",
    "Loading...": "載入中...",
    "No results found": "找不到結果",
    # Economy Categories
    "Currency": "通貨",
    "Fragments": "碎片",
    "Omens": "預兆",
    "Essences": "精髓",
    "Runes": "符文",
    "Soul Cores": "靈魂核心",
    "Augments": "鑲嵌物",
    "Idols": "神像",
    "Tablets": "碑牌",
    "Waystones": "換界石",
    "Divination Cards": "命運卡",
    "Artifacts": "探險通貨",
    "Catalysts": "催化劑",
    "Distilled Emotions": "精煉情感",
    "Liquid Emotions": "液態情感",
    "Breachstones": "裂痕石",
    "Delirium": "譫妄",
    "Expedition": "探險",
    "Ritual": "祭祀",
    "Breach": "裂痕",
    "Abyss": "深淵",
    "Splinters": "裂片",
    "Unique Weapons": "傳奇武器",
    "Unique Armours": "傳奇護甲",
    "Unique Accessories": "傳奇飾品",
    "Unique Flasks": "傳奇藥劑",
    "Unique Charms": "傳奇護符",
    "Unique Jewels": "傳奇珠寶",
    "Unique Relics": "傳奇聖物",
    "Unique Tablets": "傳奇碑牌",
    "Skill Gems": "技能寶石",
    "Support Gems": "輔助寶石",
    "Spirit Gems": "精魂寶石",
    "Meta Gems": "元技能寶石",
    "Base Types": "基底",
    "Uncut Gems": "未切割寶石",
    # Economy Table Columns
    "Name": "名稱",
    "Price": "價格",
    "Value": "價值",
    "Chaos Value": "混沌石價值",
    "Divine Value": "神聖石價值",
    "Exalted Value": "崇高石價值",
    "Change": "漲跌",
    "Last 7 days": "近 7 天",
    "Volume": "成交量",
    "Listing": "刊登",
    "Listings": "刊登",
    "Stock": "庫存",
    "Sparkline": "走勢圖",
    "Low confidence": "低信心度",
    "Trend": "趨勢",
    "Buying": "收購",
    "Selling": "出售",
    "Trade": "市集",
    "Rate": "匯率",
    # Builds Filters & Sidebar
    "Classes": "職業",
    "Class": "職業",
    "Ascendancy": "昇華",
    "Ascendancies": "昇華職業",
    "Skills": "技能",
    "Main Skills": "核心技能",
    "All Skills": "全部技能",
    "Active Skills": "主動技能",
    "Supports": "輔助",
    "Items": "裝備",
    "Item": "裝備",
    "Equipment": "裝備欄",
    "Equipped Items": "已裝備",
    "Uniques": "傳奇",
    "Unique": "傳奇",
    "Rare": "稀有",
    "Magic": "魔法",
    "Normal": "普通",
    "Keystones": "核心天賦",
    "Keystone": "核心天賦",
    "Notables": "焦點天賦",
    "Notable": "焦點天賦",
    "Passives": "天賦",
    "Passive Tree": "天賦樹",
    "Passive Skills": "天賦技能",
    "Atlas Tree": "輿圖天賦樹",
    "Jewels": "珠寶",
    "Jewel": "珠寶",
    "Flasks": "藥劑",
    "Charms": "護符",
    "Anoints": "塗油",
    "Anoint": "塗油",
    "Weapon Set": "武器組",
    "Weapon Set 1": "武器組 1",
    "Weapon Set 2": "武器組 2",
    "Weapon 1": "主手武器",
    "Weapon 2": "副手武器",
    "Offhand": "副手",
    "Helmet": "頭盔",
    "Body Armour": "胸甲",
    "Gloves": "手套",
    "Boots": "鞋子",
    "Belt": "腰帶",
    "Amulet": "項鍊",
    "Ring": "戒指",
    "Ring 1": "戒指 1",
    "Ring 2": "戒指 2",
    "Quiver": "箭袋",
    "Shield": "盾牌",
    "Focus": "法器",
    "Weapons": "武器",
    "Armour": "護甲",
    "Armours": "護甲",
    "Accessories": "飾品",
    "Heatmap": "熱力圖",
    "Usage": "使用率",
    "Characters": "角色",
    "Character": "角色",
    "Level": "等級",
    "Experience": "經驗",
    "Rank": "排名",
    "Sort by": "排序方式",
    "Search characters...": "搜尋角色...",
    "Search skills...": "搜尋技能...",
    "Search items...": "搜尋裝備...",
    # Character Profile Stats
    "Stats": "屬性",
    "Character Stats": "角色屬性",
    "Defences": "防禦",
    "Defense": "防禦",
    "Defenses": "防禦",
    "Offence": "進攻",
    "Offense": "進攻",
    "Attributes": "基礎屬性",
    "Resistances": "抗性",
    "Life": "生命",
    "Energy Shield": "能量護盾",
    "Mana": "魔力",
    "Spirit": "精魂",
    "Evasion": "閃避",
    "Evasion Rating": "閃避值",
    "Block": "格擋",
    "Block Chance": "格擋率",
    "Effective Hit Pool": "有效生命池",
    "EHP": "有效生命",
    "Strength": "力量",
    "Dexterity": "敏捷",
    "Intelligence": "智慧",
    "Fire Resistance": "火焰抗性",
    "Cold Resistance": "冰冷抗性",
    "Lightning Resistance": "閃電抗性",
    "Chaos Resistance": "混沌抗性",
    "Movement Speed": "移動速度",
    "Attack Speed": "攻擊速度",
    "Cast Speed": "施放速度",
    "Critical Hit Chance": "暴擊率",
    "Critical Damage Bonus": "暴擊傷害加成",
    "Accuracy": "命中值",
    "Damage": "傷害",
    "DPS": "秒傷",
    "Full DPS": "總秒傷",
    "Combined DPS": "綜合秒傷",
    "Total DPS": "總秒傷",
    "Hit Damage": "擊中傷害",
    "Average Hit": "平均擊中傷害",
    "Physical Damage": "物理傷害",
    "Elemental Damage": "元素傷害",
    "Fire Damage": "火焰傷害",
    "Cold Damage": "冰冷傷害",
    "Lightning Damage": "閃電傷害",
    "Chaos Damage": "混沌傷害",
    "PoB Code": "PoB 代碼",
    "Copy PoB code": "複製 PoB 代碼",
    "Open in Path of Building": "在 PoB 中開啟",
    "Skill Setup": "技能配置",
    "Gem Links": "技能連線",
    "Main Hand": "主手",
    "Off Hand": "副手",
    # Tooltip Headers & Mod Flags
    "Item Level": "物品等級",
    "Area Level": "區域等級",
    "Requires": "需求",
    "Quality": "品質",
    "Critical Hit Chance:": "暴擊率:",
    "Attacks per Second": "每秒攻擊次數",
    "Reload Time": "裝填時間",
    "Weapon Range": "武器範圍",
    "Charm Slots": "護符欄位",
    "Duration": "持續時間",
    "Charges": "充能",
    "Cooldown Time": "冷卻時間",
    "Cast Time": "施放時間",
    "Attack Time": "攻擊時間",
    "Mana Cost": "魔力消耗",
    "Spirit Reservation": "精魂保留",
    "Reservation": "保留",
    "Corrupted": "已汙染",
    "Mirrored": "已複製",
    "Unidentified": "未鑑定",
    "Desecrated": "瀆靈",
    "Fractured": "破裂",
    "Sanctified": "聖化",
    "Mutated": "變異",
    "Anointed": "塗油",
    "Allocates": "配置天賦",
    "Grants Skill": "賦予技能",
    "Prefix": "前綴",
    "Suffix": "後綴",
    "Prefixes": "前綴",
    "Suffixes": "後綴",
    "Implicit": "固定",
    "Explicit": "顯性",
    "Enchant": "附魔",
    "Enchanted": "附魔",
    "Sockets": "插槽",
    "Socketed": "已插槽",
    "Stack Size": "堆疊數量",
    "Limited to": "限制",
    "Radius": "範圍",
    "Unmet": "未滿足",
    "Note": "備註",
    "Physical": "物理",
    "Fire": "火焰",
    "Cold": "冰冷",
    "Lightning": "閃電",
    "Chaos": "混沌",
    "Elemental": "元素",
    "Attack": "攻擊",
    "Spell": "法術",
    "Melee": "近戰",
    "Projectile": "投射物",
    "Minion": "召喚物",
    "Totem": "圖騰",
    "Curse": "詛咒",
    "Aura": "光環",
    "Herald": "捷",
    "Buff": "增益",
    "Debuff": "減益",
    "Channelled": "引導",
    "AoE": "範圍效果",
    "Area of Effect": "範圍效果",
    # Extra Character / Builds / Quest UI
    "Base Jewels": "基礎珠寶",
    "Ascendancy & Keystones": "昇華與核心天賦",
    "Quest Rewards": "任務獎勵",
    "Choices": "選項",
    "Open": "開啟",
    "Enlarge": "放大",
    "Shrink": "縮小",
    "Collapse": "收起",
    "Expand": "展開",
    "Weapons & Offhand": "武器與副手",
    "Armour & Accessories": "護甲與飾品",
    "Gems": "寶石",
    "Weapon Swap": "武器切換",
    "AVG": "均傷",
    "DOT": "持續",
    "Crit": "暴擊",
    "Hit": "命中",
    "Speed": "速度",
    "Total": "總計",
    "Allocated": "已配置",
    "Unallocated": "未配置",
    "Export to PoB": "匯出到 PoB",
    "Import": "匯入",
    "Settings": "設定",
    "Display": "顯示",
    "More Info": "更多資訊",
    "Show all": "顯示全部",
    "Hide": "隱藏",
    "Active": "主動",
    "Passive": "天賦",
    "Ascendancy Passive": "昇華天賦",
    "Small Passive": "小型天賦",
    "Notable Passive": "焦點天賦",
    "Keystone Passive": "核心天賦",
    "Jewel Socket": "珠寶插槽",
    "Charm": "護符",
    "Relic": "聖物",
    "Relics": "聖物",
    "Clan Relics": "部落聖物",
    "Venom Draught": "劇毒藥水",
    "Karui Lesson": "卡魯課程",
    "Passive Tree Points": "天賦點數",
    "Weapon Set Points": "武器組天賦點",
    "Ascendancy Points": "昇華點數",
    # Live-audited poe.ninja/poe2 UI (Nav, Footer, Builds, Character, Economy)
    "Passive Skill Tree": "天賦樹",
    "Log in": "登入",
    "Account": "帳號",
    "Contribute": "貢獻",
    "Support the site": "贊助本站",
    "About": "關於",
    "Docs & FAQ": "文件與常見問題",
    "Statistics": "統計",
    "Data dumps": "資料匯出",
    "Resources": "資源",
    "Privacy Policy": "隱私權政策",
    "Available Leagues": "可用聯盟",
    "Challenge Leagues": "挑戰聯盟",
    "Past leagues": "往期聯盟",
    "Permanent Leagues": "永久聯盟",
    "Private Leagues": "私人聯盟",
    "Add private league": "新增私人聯盟",
    "Ended": "已結束",
    "Frozen": "已凍結",
    "Top Classes Per League": "各聯盟熱門職業",
    "See all builds": "查看全部流派",
    "Current leagues": "當前聯盟",
    "Previous leagues": "往期聯盟",
    "Private leagues": "私人聯盟",
    "Latest snapshot": "最新快照",
    "Search filters...": "搜尋篩選條件...",
    "Add your character": "新增你的角色",
    "Passive heatmap": "天賦熱力圖",
    "Columns": "顯示欄位",
    "Only show items of type": "僅顯示類型",
    "Spirit Skills": "精魂技能",
    "Main Skill Traits": "核心技能特性",
    "Damage Type": "傷害類型",
    "Delivery": "施放方式",
    "Anointed Passives": "塗油天賦",
    "Weapon Configuration": "武器配置",
    "Squire": "侍從",
    "ES": "護盾",
    "Unknown": "未知",
    "Vaal Body Part": "瓦爾肢體",
    "Vaal body parts": "瓦爾肢體",
    "Weapon": "武器",
    "View Profile": "查看檔案",
    "Last fetched": "最後抓取",
    "Import Code for Path of Building": "匯入 Path of Building 代碼",
    "Build Planner": "構築模擬器",
    "Defensive": "防禦屬性",
    "Energy shield": "能量護盾",
    "Runic Ward": "符文守護",
    "Damage Reduction": "傷害減免",
    "Damage Taken": "承受傷害",
    "Evasion rating": "閃避值",
    "Physical taken as": "物理轉傷",
    "Effective Health Pool": "有效生命池",
    "Max Hit": "最大承受擊中",
    "Recovery": "回復",
    "Life regen": "生命秒回",
    "Life leech + on hit": "生命偷取與擊回",
    "Life recoup": "生命吸收",
    "Life on block": "格擋回復生命",
    "avg": "均傷",
    "dot": "持續",
    "Passive tree": "天賦樹",
    "General": "常規",
    "Equipment & Tablets": "裝備與碑牌",
    "Abyssal Bones": "深淵之骨",
    "Lineage Gems": "血脈寶石",
    "Forgemarks & Bloodmarks": "鍛印與血印",
    "Precursor Tablets": "先驅碑牌",
    "Volume / Hour": "每小時成交量",
    "Most Popular": "最受歡迎",
    "Two Hand Mace": "雙手錘",
    "One Hand Mace": "單手錘",
    "Two Hand Sword": "雙手劍",
    "One Hand Sword": "單手劍",
    "Two Hand Axe": "雙手斧",
    "One Hand Axe": "單手斧",
    "Body Armour": "胸甲",
    "Quarterstaff": "細杖",
    "Crossbow": "弩",
    "Bow": "弓",
    "Spear": "長矛",
    "Wand": "法杖",
    "Sceptre": "短杖",
    "Staff": "長杖",
    "Flail": "連枷",
    "Dagger": "匕首",
    "Claw": "爪",
    "Buckler": "輕盾",
    "Tower Shield": "塔盾",
    "Crest Shield": "紋章盾",
    "Guarding Arm": "守護之臂",
    "Combat Arm": "戰鬥之臂",
    "Evasive Leg": "閃避之腿",
    "Restorative Leg": "恢復之腿",
    "Valley of the Titans": "泰坦之谷",
    "The Venom Crypts": "劇毒墓穴",
    "Whakapanu Island": "瓦卡帕努島",
    "Abandoned Prison": "廢棄監獄",
    "Trial of the Ancestors": "祖靈的試煉",
    "Goddess of Justice": "正義女神",
    # Builds sidebar rarity+slot, DPS tooltip, Recovery, Gem tags & footer
    "Attack/Cast Rate": "攻擊/施放頻率",
    "Hit Chance": "命中率",
    "AoE Radius": "範圍半徑",
    "Damage Types": "傷害類型",
    "Mana regen": "魔力秒回",
    "Mana leech": "魔力偷取",
    "Mana leech + on hit": "魔力偷取與擊回",
    "Mana recoup": "魔力吸收",
    "Mana on kill": "擊殺回復魔力",
    "Life on kill": "擊殺回復生命",
    "ES regen": "護盾秒回",
    "Energy shield regen": "護盾秒回",
    "ES recharge": "護盾充能",
    "Energy shield recharge": "護盾充能",
    "Energy shield leech": "護盾偷取",
    "Energy shield recoup": "護盾吸收",
    "Skills can be managed in the Skills Panel.": "可在技能面板中管理技能。",
    "Conditional": "條件",
    "Strike": "打擊",
    "Slam": "重擊",
    "Sword": "劍",
    "Mace": "錘",
    "Axe": "斧",
    "Warcry": "戰吼",
    "Mark": "印記",
    "Nova": "新星",
    "Travel": "旅行",
    "Payoff": "結算",
    "Persistent": "持續",
    "Shapeshift": "變形",
    "Companion": "夥伴",
    "Hazard": "危害",
    "Banner": "戰旗",
    "Channelling": "引導",
    "Trigger": "觸發",
    "Meta": "元技能",
    "Orb": "法球",
    "Brand": "烙印",
    "Trap": "陷阱",
    "Mine": "地雷",
    "Flask": "藥劑",
    "Two Handed Sword": "雙手劍",
    "One Handed Sword": "單手劍",
    "Two Handed Mace": "雙手錘",
    "One Handed Mace": "單手錘",
    "Two Handed Axe": "雙手斧",
    "One Handed Axe": "單手斧",
    "Two Handed Weapon": "雙手武器",
    "One Handed Weapon": "單手武器",
    "Unarmed": "空手",
    "Equipment": "裝備欄",
    "Skills": "技能",
    # Round-3 UI (character bar, defensive, recovery, rune/support tooltips)
    "Back to search": "返回搜尋",
    "Favorite": "收藏",
    "Unfavorite": "取消收藏",
    "< Previous": "< 上一頁",
    "Next >": "下一頁 >",
    "Fire taken as": "火焰轉傷",
    "Cold taken as": "冰冷轉傷",
    "Lightning taken as": "閃電轉傷",
    "Chaos taken as": "混沌轉傷",
    "Life leech + on hit (overleech)": "生命偷取與擊回（溢出）",
    "Socket-bound": "插槽綁定",
    "Cost Multiplier": "消耗倍率",
    "Support Gem Requirements": "輔助寶石需求",
    "Source": "來源",
    "Martial Weapon": "軍用武器",
    "Martial Weapons": "軍用武器",
    "Wand or Staff": "法杖或長杖",
    "Weapon or Armour": "武器或護甲",
    "Uncut Support Gem": "未切割輔助寶石",
    "Uncut Skill Gem": "未切割技能寶石",
    "Uncut Spirit Gem": "未切割精魂寶石",
    "Prolonged Duration": "持續時間延長",
    "Life Leech": "生命偷取",
    "No Crit": "無暴擊",
    "Projectiles": "投射物",
    "Pit Fighter": "角鬥士",
    "Choice of Power": "力量之選",
    "Sword": "劍",
    "Mace": "錘",
    "Axe": "斧",
    "Dagger": "匕首",
    "Claw": "爪",
    "Flail": "連枷",
    "Spear": "長矛",
    "Bow": "弓",
    "Quiver": "箭袋",
    "Wand": "法杖",
    "Staff": "長杖",
    "Sceptre": "短杖",
    "Focus": "法器",
    "Shield": "盾牌",
    "Advertisements": "廣告",
    # Final live Edge polish
    "Abundance": "豐饒",
    "(trigger)": "(觸發)",
    "Loading passive tree...": "正在載入天賦樹...",
    "Categories": "分類",
    "Atlas": "輿圖",
    "Type": "類型",
    "Value Display": "價值顯示",
    "Adaptive": "自適應",
    "# Listed": "刊登數",
    "Reset all filters": "重置全部篩選",
    "Not enough data": "資料不足",
    "Socketless Boots": "無槽鞋子",
    "Targe": "圓盾",
    "proj / c": "投射物 / 施放",
    "Privacy Settings": "隱私設定",
    "Select 1 free Weapon Mastery for each Weapon Set": "為每組武器套組選擇 1 個免費武器專精",
    # Round-4 (12-page random Edge audit + 3 new screenshots)
    "Evade chance": "閃避機率",
    "Deflect chance": "偏轉機率",
    "Companion redirect": "夥伴分擔傷害",
    "Recharge delay": "充能延遲",
    "Missing": "缺少",
    "Other": "其他",
    "Point Blank": "零點射擊",
    "Talisman": "魔符",
    "Timeless Jewel": "永恆珠寶",
    "Decrepifying Arm": "衰老之臂",
    "Surefooted Leg": "穩步之腿",
    "Restraint": "克制",
    "All Flames of Chayula that you manifest are Purple": "所有你產生的夏烏拉之炎為紫炎",
    "Adapt to the highest Elemental Damage Type of each Hit you take": "根據承受的每一擊中適應最高的元素傷害種類",
    # Round-5 (deep 18-page + 69 live tooltip sweep)
    "(granted)": "(賦予)",
    "Core Drop Pool": "核心掉落池",
    "Base": "基礎",
    "BASE": "基礎",
    "TREE": "天賦",
    "SKILL": "技能",
    "Increased": "增加",
    "Override": "覆蓋",
    "Over cap": "溢出上限",
    "Enemy": "敵人",
    "Hit size": "擊中傷害",
    "Effective armour": "有效護甲",
    "% of Armour applied": "護甲生效比例",
    "Cold Damage Reduction": "冰冷傷害減免",
    "Fire Damage Reduction": "火焰傷害減免",
    "Lightning Damage Reduction": "閃電傷害減免",
    "Chaos Damage Reduction": "混沌傷害減免",
    "Deferred life loss": "延遲生命損失",
    "Deferred over 4 seconds": "4 秒內延遲結算",
    "Life Loss Prevented": "避免的生命失去",
    "Physical flat vs projectiles": "投射物物理點傷",
    "Maximum Fire Resistance": "火焰抗性上限",
    "Maximum Cold Resistance": "冰冷抗性上限",
    "Maximum Lightning Resistance": "閃電抗性上限",
    "Maximum Chaos Resistance": "混沌抗性上限",
    "Explosion": "爆炸",
    "Anoints": "塗油",
    "Click the row for the full breakdown": "點擊該行查看完整明細",
    "Click for quest details": "點擊查看任務詳情",
    "Click on keystones or jewels to highlight their location on the tree. Click again to clear.": "點擊核心天賦或珠寶可在天賦樹上高亮其位置，再次點擊取消。",
    "View all characters for this account. May contain more recent versions of this character.": "查看該帳號下的全部角色（可能包含此角色更新的快照）。",
    "Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.": "放入天賦樹上已配置的珠寶插槽中。右鍵點擊可將其從插槽移除。",
    "Used automatically when condition is met. Can only hold charges while in belt. Refill at Wells or by killing monsters.": "滿足條件時自動觸發。僅在腰帶內才能保存充能。可在水井或擊殺怪物時補充。",
    "Dark Consequences": "黑暗業報",
    "Rupture the Flesh": "割裂血肉",
    "Motoric Implants": "機動鑲嵌物",
    "Sprinters Leg": "疾跑之腿",
    "Shroud": "暗影斗篷",
    "Equipment has no Attribute Requirements": "裝備無能力值需求",
    "Cannot be Stunned": "無法被暈眩",
    "Grants Immunity to Freeze": "免疫冰凍",
    "Caster Modifiers": "法術詞綴",
    "Life Modifiers": "生命詞綴",
    "Mana Modifiers": "魔力詞綴",
    "Attack Modifiers": "攻擊詞綴",
    "Defence Modifiers": "防禦詞綴",
    "Defense Modifiers": "防禦詞綴",
    "Elemental Modifiers": "元素詞綴",
    "Physical Modifiers": "物理詞綴",
    "Fire Modifiers": "火焰詞綴",
    "Cold Modifiers": "冰冷詞綴",
    "Lightning Modifiers": "閃電詞綴",
    "Chaos Modifiers": "混沌詞綴",
    "Speed Modifiers": "速度詞綴",
    "Critical Modifiers": "暴擊詞綴",
    "Attribute Modifiers": "能力值詞綴",
    "Resistance Modifiers": "抗性詞綴",
    "Multiple Projectiles can hit the same target": "多個投射物可擊中同一目標",
    "Copies parent gem level": "與主技能寶石同級",
    "Stats scale to parent gem level": "屬性隨主技能寶石等級成長",
    "Instant": "瞬發",
    "Twice Corrupted": "雙重汙染",
    "Remnant": "殘骸",
    "Sustained": "持續",
    "Chaining": "連鎖",
    "Movement": "移動",
    "Endurance Charges": "耐力球",
    "Frenzy Charges": "狂怒球",
    "Power Charges": "暴擊球",
    "Modifiers": "詞綴",
    "Enemy accuracy": "敵人命中",
    "Effective mitigation": "有效減傷",
    "Deflect effect": "偏折效果",
    "Faster Start of Recharge": "開始充能速度加快",
    "Life Leech + Gain on Hit": "生命偷取 + 擊中回復",
    "Gain on hit": "擊中回復",
    "Hits": "擊中",
    "Damage over time": "持續傷害",
    "DAMAGE OVER TIME": "持續傷害",
    "QUEST": "任務",
    "Arrow": "箭矢",
    "Impact": "衝擊",
    "Gas Cloud": "毒氣雲",
    "Icy Blast": "冰冷爆破",
    "Fire-Infused": "火焰灌注",
    "Cold-Infused": "冰冷灌注",
    "Shards": "碎片",
    "Bolt": "雷矢",
    "Fiery Explosion": "烈焰爆炸",
    "Arcing Bolt": "弧光雷矢",
    "Icy Wave": "冰冷波",
    "Sand Disk": "沙盤",
    "Collision": "碰撞",
    "Improved Bolt": "強化雷矢",
    "Corrupted Cry": "汙染戰吼",
    "Virulent Burst": "劇毒爆發",
    "Serpent": "巨蛇",
    "Gale Force": "狂風之力",
    "Charged Bolts": "充能雷矢",
    "Wall": "火牆",
    "Combust": "引燃",
    "Eruption": "噴發",
    "Charged Blades": "充能飛刃",
    "Fissures": "裂縫",
    "Shockwave": "衝擊波",
    "Volcanic Steps": "火山踏步",
    "Aftershock": "餘震",
    "Implosion": "內爆",
    "Mirage": "幻影",
    "Crystal": "水晶",
    "Swing": "揮擊",
    "Shade Explosion": "暗影爆炸",
    "Summon Demon Magus": "召喚惡魔法師",
    "Living Lightning": "活化閃電",
    "Living Bolt (<<support_context_attack>>)": "活化雷矢 (攻擊)",
    "Living Bolt (<<support_context_spell>>)": "活化雷矢 (法術)",
    "Voltaic Fulmination": "雷霆轟擊",
    "Mastery": "專精",
    "Breachlord": "裂痕領主",
    "Retreat": "撤退",
    "Brutality": "殘暴",
    "Execute": "斬殺",
    "Defy": "抗衡",
    "Zenith": "巔峰",
    "Seal": "印記",
    "Durability": "耐久",
    "Vanguard": "先鋒",
    "Steadfast": "堅定",
    "Retaliate": "反擊",
    "Pursuit": "追擊",
    "Refraction": "折射",
    "Direstrike": "致命打擊",
    "Overabundance": "過剩",
    "Strike quickly with your Maces, alternating between them.": "用你的錘類武器快速打擊，並在兩者之間交替。",
    "Strike quickly with your Daggers, alternating between them. When Ambushing, dash to your target to Strike.": "用你的匕首快速打擊，並在兩者之間交替。伏擊時衝向目標進行打擊。",
    "Supported Skills Consume Parried Debuff on Hit to grant a Frenzy Charge": "被輔助技能擊中時，消耗受招架減益狀態並產生 1 顆狂怒球",
    "Supported Skills Impale on Hit": "被輔助技能擊中時施加穿刺",
    "Improves 1 Bolt per Power of enemies from": "你所消耗冰凍的敵人每有一強度，強化 1 發弩箭",
    "When Ambushing, both weapons Hit separately with 30%": "伏擊時，兩把武器分別擊中並具有 30%",
    "Abundant Remnants": "豐沛殘骸",
    "Harmonic Remnants": "諧振殘骸",
    "Boosted Strike": "強化打擊",
    "Death Eater": "噬魂者",
    "Long Fuse": "長引信",
    "Short Fuse": "短引信",
    "Grants Cooldown": "賦予冷卻",
    "Armour Demolisher": "護甲粉碎",
    "Zerphi's Legacy": "澤菲的遺產",
    "Uhtred of Kalguur": "卡古爾的烏特雷德",
}


def fetch_text(url: str, retries: int = 3, timeout: int = 30) -> str:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode("utf-8", "replace")
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            if attempt + 1 < retries:
                time.sleep(1.0 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch {url}: {last_err}")


def fetch_json(url: str, retries: int = 3, timeout: int = 30):
    return json.loads(fetch_text(url, retries=retries, timeout=timeout))


def strip_poe_markup(text: str) -> str:
    if not text or "[" not in text:
        return text
    s = BRACKET_PIPE_RE.sub(r"\1", text)
    s = BRACKET_SIMPLE_RE.sub(r"\1", s)
    return s


def normalize_ws(text: str) -> str:
    if not text:
        return ""
    s = CRLF_RE.sub("\n", text)
    s = NBSP_RE.sub(" ", s)
    s = strip_poe_markup(s)
    lines = [SPACES_RE.sub(" ", line).strip() for line in s.split("\n")]
    return "\n".join(lines).strip()


def clean_html_text(raw: str) -> str:
    if not raw:
        return ""
    s = BR_RE.sub("\n", raw)
    s = TAG_RE.sub("", s)
    s = html_mod.unescape(s)
    return normalize_ws(s)


def to_template(text: str) -> tuple[str, int]:
    cleaned = normalize_ws(text)
    count = 0

    def _rep(_m: re.Match[str]) -> str:
        nonlocal count
        count += 1
        return "#"

    tpl = RANGE_OR_NUM_RE.sub(_rep, cleaned)
    return tpl, count


def add_exact(store: dict[str, tuple[int, str]], en: str, zh: str, prio: int) -> None:
    en = normalize_ws(en)
    zh = normalize_ws(zh)
    if not en or not zh or en == zh:
        return
    if not CJK_RE.search(zh):
        return
    if CJK_RE.search(en):
        return
    if re.search(r"\[[^\[\]]*\|\]", zh):
        return
    if len(en) <= 1:
        return
    prev = store.get(en)
    if prev is None or prio < prev[0]:
        store[en] = (prio, zh)


EN_COUNT_OMIT_RE = re.compile(r"\s*(?:(?<!\w)(?:#|1))\s+times?\b", re.IGNORECASE)
EN_COUNT_UNSAFE_RE = re.compile(
    r"(?:[+-]|at least|up to|per|every|for)\s*(?:#|1)\s+times?\b",
    re.IGNORECASE,
)
EN_DANGLING_TAIL_RE = re.compile(r"(?:[+-]|\b(?:at least|up to|per|every))\s*(?:$|[,.;:!?])", re.IGNORECASE)
ZH_COUNT_OMIT_RE = re.compile(r"\s*(?:#|1)\s*次")


def emit_count_omitted_variant(
    exact_store: dict[str, tuple[int, str]],
    en_tpl: str,
    zh_tpl: str,
    exact_prio: int = 30,
) -> None:
    """Emit exact variant when poe.ninja omits `1 times` / `# times` (e.g. 'Impales on Hit')."""
    if not EN_COUNT_OMIT_RE.search(en_tpl) or not ZH_COUNT_OMIT_RE.search(zh_tpl):
        return
    if EN_COUNT_UNSAFE_RE.search(en_tpl):
        return
    if re.search(r"[A-Za-z]{4,}", zh_tpl):
        return
    en_stripped = re.sub(r"\s+", " ", EN_COUNT_OMIT_RE.sub("", en_tpl)).strip()
    en_stripped = re.sub(r"\s+([,.;:!?])", r"\1", en_stripped)
    zh_stripped = re.sub(r"[ \t]+", " ", ZH_COUNT_OMIT_RE.sub("", zh_tpl)).strip()
    zh_stripped = re.sub(r"\s+([，。；：！？])", r"\1", zh_stripped)
    if EN_DANGLING_TAIL_RE.search(en_stripped):
        return
    if (
        en_stripped
        and zh_stripped
        and "#" not in en_stripped
        and "#" not in zh_stripped
        and en_stripped != en_tpl
        and len(en_stripped.split()) >= 3
        and CJK_RE.search(zh_stripped)
    ):
        add_exact(exact_store, en_stripped, zh_stripped, exact_prio)


def add_mod_or_exact(
    exact_store: dict[str, tuple[int, str]],
    mod_store: dict[str, str],
    en_raw: str,
    zh_raw: str,
    exact_prio: int = 30,
) -> None:
    en = normalize_ws(en_raw)
    zh = normalize_ws(zh_raw)
    if not en or not zh or en == zh:
        return
    if not CJK_RE.search(zh) or CJK_RE.search(en):
        return
    if re.search(r"\[[^\[\]]*\|\]", zh):
        return

    en_tpl, en_n = to_template(en)
    zh_tpl, zh_n = to_template(zh)
    if en_n > 0:
        if en_n == zh_n and "#" in en_tpl and "#" in zh_tpl:
            mod_store.setdefault(en_tpl, zh_tpl)
            emit_count_omitted_variant(exact_store, en_tpl, zh_tpl, exact_prio)
    else:
        add_exact(exact_store, en, zh, exact_prio)


def add_aligned_text(
    exact_store: dict[str, tuple[int, str]],
    mod_store: dict[str, str],
    en_text: str,
    zh_text: str,
    exact_prio: int = 30,
) -> None:
    en_clean = normalize_ws(en_text)
    zh_clean = normalize_ws(zh_text)
    if not en_clean or not zh_clean:
        return
    en_lines = [ln for ln in en_clean.split("\n") if ln.strip()]
    zh_lines = [ln for ln in zh_clean.split("\n") if ln.strip()]
    if len(en_lines) > 1 and len(en_lines) == len(zh_lines):
        for el, zl in zip(en_lines, zh_lines):
            add_mod_or_exact(exact_store, mod_store, el, zl, exact_prio)
    add_mod_or_exact(exact_store, mod_store, en_clean, zh_clean, exact_prio)
    if "\n" in en_clean:
        # Handle Poe2DB <br/> soft-wraps inside a sentence that poe.ninja renders as one line
        en_joined = re.sub(r"\s*\n\s*", " ", en_clean).strip()
        zh_joined = re.sub(r"\s*\n\s*", " ", zh_clean).strip()
        if en_joined and zh_joined:
            add_mod_or_exact(exact_store, mod_store, en_joined, zh_joined, exact_prio)


def sync_autocomplete(exact_cn: dict, exact_tw: dict) -> dict[str, int]:
    print("[1/5] Fetching poe2db header & autocompletecb JSONs...")
    home = fetch_text("https://poe2db.tw/us/")
    m = re.search(r"https://cdn\.poe2db\.tw/js/poedb_header\.[A-Za-z0-9]+\.js", home)
    if not m:
        raise RuntimeError("Could not find poedb_header JS URL on poe2db.tw/us/")
    header_js = fetch_text(m.group(0))

    files: dict[str, str] = {}
    for lang in ("us", "cn", "tw"):
        key = f"autocompletecb_{lang}.json"
        fm = re.search(rf"'{re.escape(key)}'\s*:\s*'([^']+)'", header_js)
        if not fm:
            raise RuntimeError(f"Could not find hashed filename for {key}")
        files[lang] = fm.group(1)

    us_data = fetch_json(f"https://cdn.poe2db.tw/json/{files['us']}")
    cn_data = fetch_json(f"https://cdn.poe2db.tw/json/{files['cn']}")
    tw_data = fetch_json(f"https://cdn.poe2db.tw/json/{files['tw']}")

    def build_slug_map(items: list[dict]) -> dict[str, list[dict]]:
        out: dict[str, list[dict]] = {}
        for it in items:
            slug = str(it.get("value", "")).strip()
            label = normalize_ws(str(it.get("label", "")))
            desc = str(it.get("desc", "")).strip()
            if not slug or not label or desc == "Wiki":
                continue
            out.setdefault(slug, []).append({"label": label, "desc": desc})
        return out

    cn_map = build_slug_map(cn_data)
    tw_map = build_slug_map(tw_data)

    added_cn = 0
    added_tw = 0
    for it in us_data:
        slug = str(it.get("value", "")).strip()
        en_label = normalize_ws(str(it.get("label", "")))
        desc = str(it.get("desc", "")).strip()
        if not slug or not en_label or desc == "Wiki":
            continue
        # Strip leading/trailing wiki-style noise on patch notes or empty labels
        if re.match(r"^\d+\.\d+(\.\d+)?[a-z]?\s+Patch Notes", en_label):
            continue
        prio = AUTOCOMPLETE_PRIORITY.get(desc, 80)

        cn_hits = cn_map.get(slug)
        if cn_hits:
            add_exact(exact_cn, en_label, cn_hits[0]["label"], prio)
            added_cn += 1
        tw_hits = tw_map.get(slug)
        if tw_hits:
            add_exact(exact_tw, en_label, tw_hits[0]["label"], prio)
            added_tw += 1

    print(f"      autocompletecb matched: cn={added_cn}, tw={added_tw} (from {len(us_data)} us rows)")
    return {"usRows": len(us_data), "cnMatched": added_cn, "twMatched": added_tw}


def sync_passive_tree(
    exact_cn: dict, exact_tw: dict, mod_cn: dict, mod_tw: dict
) -> str:
    print("[2/5] Fetching passive skill tree JSONs...")
    tree_html = fetch_text("https://poe2db.tw/us/passive-skill-tree/")
    jm = re.search(
        r"https://cdn\.poe2db\.tw/js/passive-skill-tree-canvas\.[A-Za-z0-9]+\.js",
        tree_html,
    )
    ver = "1.0"
    if jm:
        js = fetch_text(jm.group(0))
        vm = re.search(r'poe2version\s*:\s*"([^"]+)"', js)
        if vm:
            ver = vm.group(1)

    us_tree = fetch_json(f"https://poe2db.tw/data/passive-skill-tree/{ver}/data_us.json")
    cn_tree = fetch_json(f"https://poe2db.tw/data/passive-skill-tree/{ver}/data_cn.json")
    tw_tree = fetch_json(f"https://poe2db.tw/data/passive-skill-tree/{ver}/data_tw.json")

    def align_tree(target: dict, ex_store: dict, m_store: dict) -> int:
        count = 0
        # Classes & Ascendancies (highest priority)
        us_classes = us_tree.get("classes", [])
        tg_classes = target.get("classes", [])
        for i in range(min(len(us_classes), len(tg_classes))):
            uc, tc = us_classes[i], tg_classes[i]
            if uc.get("name") and tc.get("name"):
                add_exact(ex_store, uc["name"], tc["name"], 0)
                count += 1
            ua_list = uc.get("ascendancies", [])
            ta_list = tc.get("ascendancies", [])
            for j in range(min(len(ua_list), len(ta_list))):
                ua, ta = ua_list[j], ta_list[j]
                if ua.get("name") and ta.get("name"):
                    add_exact(ex_store, ua["name"], ta["name"], 0)
                    count += 1
                if ua.get("id") and ta.get("name"):
                    add_exact(ex_store, ua["id"], ta["name"], 0)

        # Nodes & Stats
        us_nodes = us_tree.get("nodes", {})
        tg_nodes = target.get("nodes", {})
        for nid, un in us_nodes.items():
            tn = tg_nodes.get(nid)
            if not isinstance(un, dict) or not isinstance(tn, dict):
                continue
            un_name = un.get("name")
            tn_name = tn.get("name")
            if un_name and tn_name:
                add_exact(ex_store, un_name, tn_name, 18)
                count += 1
            un_stats = un.get("stats") or []
            tn_stats = tn.get("stats") or []
            if len(un_stats) == len(tn_stats):
                for us_s, tg_s in zip(un_stats, tn_stats):
                    add_aligned_text(ex_store, m_store, str(us_s), str(tg_s), exact_prio=28)
        return count

    c_cn = align_tree(cn_tree, exact_cn, mod_cn)
    c_tw = align_tree(tw_tree, exact_tw, mod_tw)
    print(f"      passive tree v{ver} aligned: cn={c_cn}, tw={c_tw}")
    return ver


def parse_mods_view(page_html: str) -> dict | None:
    m = re.search(r"new ModsView\((\{.*?\})\);\s*\}\);", page_html, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except json.JSONDecodeError:
        return None


def align_mods_list(
    us_list: list,
    tg_list: list,
    exact_store: dict,
    mod_store: dict,
) -> int:
    if not isinstance(us_list, list) or not isinstance(tg_list, list):
        return 0
    if not us_list or not tg_list:
        return 0

    pairs: list[tuple[dict, dict]] = []
    if len(us_list) == len(tg_list):
        for u, t in zip(us_list, tg_list):
            if not isinstance(u, dict) or not isinstance(t, dict):
                continue
            if u.get("ModGenerationTypeID") == t.get("ModGenerationTypeID") and u.get(
                "Level"
            ) == t.get("Level"):
                pairs.append((u, t))
    else:
        # Fallback keyed by (ModFamilyList, Level, ModGenerationTypeID, ordinal)
        def key_index(items: list) -> dict[tuple, dict]:
            seen: dict[tuple, int] = {}
            out: dict[tuple, dict] = {}
            for it in items:
                if not isinstance(it, dict):
                    continue
                fam = tuple(it.get("ModFamilyList") or ())
                base = (fam, str(it.get("Level", "")), str(it.get("ModGenerationTypeID", "")))
                ord_i = seen.get(base, 0)
                seen[base] = ord_i + 1
                out[(base, ord_i)] = it
            return out

        u_idx = key_index(us_list)
        t_idx = key_index(tg_list)
        for k, u in u_idx.items():
            if k in t_idx:
                pairs.append((u, t_idx[k]))

    count = 0
    for u, t in pairs:
        u_str = u.get("str")
        t_str = t.get("str")
        if not u_str or not t_str:
            continue
        en = clean_html_text(str(u_str))
        zh = clean_html_text(str(t_str))
        add_aligned_text(exact_store, mod_store, en, zh, exact_prio=32)
        count += 1
    return count


def fetch_mods_page_triple(slug: str) -> tuple[str, dict | None, dict | None, dict | None]:
    res = {}
    for lang in ("us", "cn", "tw"):
        try:
            page = fetch_text(f"https://poe2db.tw/{lang}/{slug}", retries=3, timeout=30)
            res[lang] = parse_mods_view(page)
        except Exception:  # noqa: BLE001
            res[lang] = None
    return slug, res["us"], res["cn"], res["tw"]


def sync_modifiers(
    exact_cn: dict, exact_tw: dict, mod_cn: dict, mod_tw: dict
) -> dict[str, int]:
    print("[3/5] Fetching ModifiersCalc list & ModsView pages...")
    mods_html = fetch_text("https://poe2db.tw/us/Modifiers")
    slugs = sorted(set(re.findall(r'href="/us/([^"#]+)#ModifiersCalc"', mods_html)))
    print(f"      found {len(slugs)} ModifiersCalc pages; downloading with 6 workers...")

    skip_keys = {"baseitem", "config", "gen", "opt"}
    ok_pages = 0
    pairs_cn = 0
    pairs_tw = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futures = [pool.submit(fetch_mods_page_triple, slug) for slug in slugs]
        for idx, fut in enumerate(concurrent.futures.as_completed(futures), 1):
            slug, us_mv, cn_mv, tw_mv = fut.result()
            if not us_mv:
                continue
            ok_pages += 1
            for k, u_val in us_mv.items():
                if k in skip_keys or not isinstance(u_val, list):
                    continue
                if cn_mv and isinstance(cn_mv.get(k), list):
                    pairs_cn += align_mods_list(u_val, cn_mv[k], exact_cn, mod_cn)
                if tw_mv and isinstance(tw_mv.get(k), list):
                    pairs_tw += align_mods_list(u_val, tw_mv[k], exact_tw, mod_tw)
            if idx % 15 == 0 or idx == len(slugs):
                print(
                    f"      progress {idx}/{len(slugs)} | ok={ok_pages} | "
                    f"mods(cn={len(mod_cn)}, tw={len(mod_tw)})"
                )
    return {"pagesTotal": len(slugs), "pagesOk": ok_pages, "pairsCn": pairs_cn, "pairsTw": pairs_tw}


UNIQUE_CARD_SPLIT_RE = re.compile(r'<div class="d-flex border-top rounded">')
UNIQUE_SLUG_RE = re.compile(r'class="UniqueItem"[^>]*href="/(?:us|cn|tw)/([^"]+)"')
UNIQUE_NAME_RE = re.compile(r'<span class="uniqueName">(.*?)</span>', re.S)
UNIQUE_TYPE_RE = re.compile(r'<span class="uniqueTypeLine">(.*?)</span>', re.S)
MOD_DIV_RE = re.compile(r'<div class="(?:implicitMod|explicitMod)"[^>]*>(.*?)</div>', re.S)


def parse_unique_cards(page_html: str) -> dict[str, dict]:
    cards: dict[str, dict] = {}
    parts = UNIQUE_CARD_SPLIT_RE.split(page_html)
    for part in parts[1:]:
        sm = UNIQUE_SLUG_RE.search(part)
        if not sm:
            continue
        slug = sm.group(1).strip()
        nm = UNIQUE_NAME_RE.search(part)
        tm = UNIQUE_TYPE_RE.search(part)
        mods = [clean_html_text(m) for m in MOD_DIV_RE.findall(part)]
        mods = [m for m in mods if m]
        cards[slug] = {
            "name": clean_html_text(nm.group(1)) if nm else "",
            "typeLine": clean_html_text(tm.group(1)) if tm else "",
            "mods": mods,
        }
    return cards


def sync_uniques(
    exact_cn: dict, exact_tw: dict, mod_cn: dict, mod_tw: dict
) -> dict[str, int]:
    print("[4/5] Fetching Unique_item pages...")
    us_cards = parse_unique_cards(fetch_text("https://poe2db.tw/us/Unique_item"))
    cn_cards = parse_unique_cards(fetch_text("https://poe2db.tw/cn/Unique_item"))
    tw_cards = parse_unique_cards(fetch_text("https://poe2db.tw/tw/Unique_item"))

    def align_uniques(tg_cards: dict, ex_store: dict, m_store: dict) -> int:
        matched = 0
        for slug, uc in us_cards.items():
            tc = tg_cards.get(slug)
            if not tc:
                continue
            matched += 1
            if uc["name"] and tc["name"]:
                add_exact(ex_store, uc["name"], tc["name"], 4)
            if uc["typeLine"] and tc["typeLine"]:
                add_exact(ex_store, uc["typeLine"], tc["typeLine"], 10)
            if len(uc["mods"]) == len(tc["mods"]):
                for em, zm in zip(uc["mods"], tc["mods"]):
                    add_aligned_text(ex_store, m_store, em, zm, exact_prio=29)
        return matched

    mc = align_uniques(cn_cards, exact_cn, mod_cn)
    mt = align_uniques(tw_cards, exact_tw, mod_tw)
    print(f"      uniques parsed={len(us_cards)}, matched cn={mc}, tw={mt}")
    return {"parsed": len(us_cards), "cnMatched": mc, "twMatched": mt}


AUG_ANCHOR_RE = re.compile(r'<a[^>]*href="([^"]+)"[^>]*>([^<]+)</a><div><div class="property">')


def parse_augment_cards(page_html: str) -> dict[str, dict]:
    cards: dict[str, dict] = {}
    matches = list(AUG_ANCHOR_RE.finditer(page_html))
    for i, m in enumerate(matches):
        slug = m.group(1).strip().split("/")[-1]
        name = clean_html_text(m.group(2))
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else min(len(page_html), start + 4000)
        chunk = page_html[start:end]
        mods = [clean_html_text(x) for x in MOD_DIV_RE.findall(chunk)]
        mods = [x for x in mods if x]
        if slug and slug not in cards:
            cards[slug] = {"name": name, "mods": mods}
    return cards


def sync_augments(
    exact_cn: dict, exact_tw: dict, mod_cn: dict, mod_tw: dict
) -> dict[str, int]:
    print("[5/5] Fetching Augment (Runes/Soul Cores/Socketables) pages...")
    try:
        us_cards = parse_augment_cards(fetch_text("https://poe2db.tw/us/Augment"))
        cn_cards = parse_augment_cards(fetch_text("https://poe2db.tw/cn/Augment"))
        tw_cards = parse_augment_cards(fetch_text("https://poe2db.tw/tw/Augment"))
    except Exception as exc:  # noqa: BLE001
        print(f"      Augment skipped: {exc}")
        return {"parsed": 0, "cnMatched": 0, "twMatched": 0}

    def align_aug(tg_cards: dict, ex_store: dict, m_store: dict) -> int:
        matched = 0
        for slug, uc in us_cards.items():
            tc = tg_cards.get(slug)
            if not tc:
                continue
            matched += 1
            if uc["name"] and tc["name"]:
                add_exact(ex_store, uc["name"], tc["name"], 7)
            if len(uc["mods"]) == len(tc["mods"]):
                for em, zm in zip(uc["mods"], tc["mods"]):
                    add_aligned_text(ex_store, m_store, em, zm, exact_prio=29)
        return matched

    mc = align_aug(cn_cards, exact_cn, mod_cn)
    mt = align_aug(tw_cards, exact_tw, mod_tw)
    print(f"      augments parsed={len(us_cards)}, matched cn={mc}, tw={mt}")
    return {"parsed": len(us_cards), "cnMatched": mc, "twMatched": mt}


def write_dict(
    path: Path,
    lang: str,
    tree_ver: str,
    ui: dict[str, str],
    exact_store: dict[str, tuple[int, str]],
    mod_store: dict[str, str],
) -> None:
    exact_out = {k: v[1] for k, v in sorted(exact_store.items())}
    mods_out = dict(sorted(mod_store.items()))
    payload = {
        "meta": {
            "lang": lang,
            "source": "poe2db.tw",
            "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "poe2TreeVersion": tree_ver,
            "counts": {
                "ui": len(ui),
                "exact": len(exact_out),
                "mods": len(mods_out),
            },
        },
        "ui": dict(sorted(ui.items())),
        "exact": exact_out,
        "mods": mods_out,
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    size_mb = path.stat().st_size / (1024 * 1024)
    print(
        f"      wrote {path.name}: {size_mb:.2f} MB "
        f"(ui={len(ui)}, exact={len(exact_out)}, mods={len(mods_out)})"
    )


CARD_SPLIT_RE = re.compile(r'<div class="d-flex border-top')
PASSIVE_CARD_ANCHOR_RE = re.compile(
    r'<a class="PassiveSkills"[^>]*href="(?:/(?:us|cn|tw)/)?([^"]+)"[^>]*>([^<]+)</a>'
)
LI_RE = re.compile(r"<li[^>]*>(.*?)</li>", re.S)
KEYWORD_CARD_RE = re.compile(
    r'<a[^>]*href="(?:/(?:us|cn|tw)/)?([^"]+)"[^>]*class="strong fontinSmallCaps"[^>]*>(.*?)</a>\s*<div class="fontinRegular">(.*?)</div>',
    re.S,
)
GEM_CARD_ANCHOR_RE = re.compile(
    r'<a class="gem_[^"]+"[^>]*href="(?:/(?:us|cn|tw)/)?([^"]+)"[^>]*>([^<]+)</a>'
)
GEM_TIER_DESC_RE = re.compile(
    r"<div>(?:Tier|等阶|等階|階層):[^<]*</div>(.*?)</div>", re.S
)


def parse_passive_or_quest_cards(page_html: str) -> dict[str, dict]:
    cards: dict[str, dict] = {}
    for part in CARD_SPLIT_RE.split(page_html)[1:]:
        am = PASSIVE_CARD_ANCHOR_RE.search(part)
        if not am:
            continue
        slug = am.group(1).strip().split("/")[-1]
        name = clean_html_text(am.group(2))
        mods = [clean_html_text(m) for m in MOD_DIV_RE.findall(part)]
        mods = [m for m in mods if m]
        lis = [clean_html_text(x) for x in LI_RE.findall(part)]
        lis = [x for x in lis if x]
        if slug:
            # Keep card with more info if duplicated
            prev = cards.get(slug)
            if prev is None or (len(mods) + len(lis)) > (len(prev["mods"]) + len(prev["lis"])):
                cards[slug] = {"name": name, "mods": mods, "lis": lis}
    return cards


def sync_passive_card_page(
    slug_name: str,
    name_prio: int,
    exact_cn: dict,
    exact_tw: dict,
    mod_cn: dict,
    mod_tw: dict,
) -> dict[str, int]:
    print(f"      fetching /{slug_name}...")
    us_cards = parse_passive_or_quest_cards(fetch_text(f"https://poe2db.tw/us/{slug_name}"))
    cn_cards = parse_passive_or_quest_cards(fetch_text(f"https://poe2db.tw/cn/{slug_name}"))
    tw_cards = parse_passive_or_quest_cards(fetch_text(f"https://poe2db.tw/tw/{slug_name}"))

    def align(tg_cards: dict, ex_store: dict, m_store: dict) -> int:
        matched = 0
        for slug, uc in us_cards.items():
            tc = tg_cards.get(slug)
            if not tc:
                continue
            matched += 1
            if uc["name"] and tc["name"]:
                add_exact(ex_store, uc["name"], tc["name"], name_prio)
            if len(uc["mods"]) == len(tc["mods"]):
                for em, zm in zip(uc["mods"], tc["mods"]):
                    add_aligned_text(ex_store, m_store, em, zm, exact_prio=24)
            if len(uc["lis"]) == len(tc["lis"]):
                for el, zl in zip(uc["lis"], tc["lis"]):
                    add_aligned_text(ex_store, m_store, el, zl, exact_prio=25)
        return matched

    mc = align(cn_cards, exact_cn, mod_cn)
    mt = align(tw_cards, exact_tw, mod_tw)
    print(f"      /{slug_name}: parsed={len(us_cards)}, matched cn={mc}, tw={mt}")
    return {"parsed": len(us_cards), "cn": mc, "tw": mt}


def parse_keyword_cards(page_html: str) -> dict[str, dict]:
    cards: dict[str, dict] = {}
    for part in CARD_SPLIT_RE.split(page_html)[1:]:
        km = KEYWORD_CARD_RE.search(part)
        if not km:
            continue
        slug = km.group(1).strip().split("/")[-1]
        title = clean_html_text(km.group(2))
        desc = clean_html_text(km.group(3))
        if slug and slug not in cards:
            cards[slug] = {"title": title, "desc": desc}
    return cards


def sync_keywords(
    exact_cn: dict, exact_tw: dict, mod_cn: dict, mod_tw: dict
) -> dict[str, int]:
    print("[7/8] Fetching Keywords tooltip definitions...")
    us_cards = parse_keyword_cards(fetch_text("https://poe2db.tw/us/Keywords"))
    cn_cards = parse_keyword_cards(fetch_text("https://poe2db.tw/cn/Keywords"))
    tw_cards = parse_keyword_cards(fetch_text("https://poe2db.tw/tw/Keywords"))

    def align(tg_cards: dict, ex_store: dict, m_store: dict) -> int:
        matched = 0
        for slug, uc in us_cards.items():
            tc = tg_cards.get(slug)
            if not tc:
                continue
            matched += 1
            if uc["title"] and tc["title"]:
                add_exact(ex_store, uc["title"], tc["title"], 22)
            ud, td = uc["desc"], tc["desc"]
            if not ud or not td:
                continue
            # Full multi-paragraph description
            add_mod_or_exact(ex_store, m_store, ud, td, exact_prio=35)
            # Also split by paragraphs (\n\n+)
            u_paras = [p.strip() for p in re.split(r"\n\s*\n+", ud) if p.strip()]
            t_paras = [p.strip() for p in re.split(r"\n\s*\n+", td) if p.strip()]
            if len(u_paras) > 1 and len(u_paras) == len(t_paras):
                for up, tp in zip(u_paras, t_paras):
                    add_mod_or_exact(ex_store, m_store, up, tp, exact_prio=34)
        return matched

    mc = align(cn_cards, exact_cn, mod_cn)
    mt = align(tw_cards, exact_tw, mod_tw)
    print(f"      /Keywords: parsed={len(us_cards)}, matched cn={mc}, tw={mt}")
    return {"parsed": len(us_cards), "cn": mc, "tw": mt}


def parse_gem_desc_cards(page_html: str) -> dict[str, dict]:
    cards: dict[str, dict] = {}
    for part in CARD_SPLIT_RE.split(page_html)[1:]:
        am = GEM_CARD_ANCHOR_RE.search(part)
        if not am:
            continue
        slug = am.group(1).strip().split("/")[-1]
        name = clean_html_text(am.group(2))
        dm = GEM_TIER_DESC_RE.search(part)
        desc = clean_html_text(dm.group(1)) if dm else ""
        if slug and slug not in cards:
            cards[slug] = {"name": name, "desc": desc}
    return cards


def sync_gem_descriptions(
    exact_cn: dict, exact_tw: dict, mod_cn: dict, mod_tw: dict
) -> None:
    print("[8/8] Fetching Skill_Gems & Support_Gems descriptions...")
    for path, prio in (("Skill_Gems", 1), ("Support_Gems", 2)):
        try:
            us_cards = parse_gem_desc_cards(fetch_text(f"https://poe2db.tw/us/{path}"))
            cn_cards = parse_gem_desc_cards(fetch_text(f"https://poe2db.tw/cn/{path}"))
            tw_cards = parse_gem_desc_cards(fetch_text(f"https://poe2db.tw/tw/{path}"))
        except Exception as exc:  # noqa: BLE001
            print(f"      /{path} skipped: {exc}")
            continue

        def align(tg_cards: dict, ex_store: dict, m_store: dict) -> int:
            matched = 0
            for slug, uc in us_cards.items():
                tc = tg_cards.get(slug)
                if not tc:
                    continue
                matched += 1
                if uc["name"] and tc["name"]:
                    add_exact(ex_store, uc["name"], tc["name"], prio)
                if uc["desc"] and tc["desc"]:
                    add_aligned_text(ex_store, m_store, uc["desc"], tc["desc"], exact_prio=36)
            return matched

        mc = align(cn_cards, exact_cn, mod_cn)
        mt = align(tw_cards, exact_tw, mod_tw)
        print(f"      /{path}: parsed={len(us_cards)}, matched cn={mc}, tw={mt}")


def fetch_head(url: str, max_bytes: int = 49152, retries: int = 2, timeout: int = 20) -> str:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read(max_bytes).decode("utf-8", "ignore")
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            if attempt + 1 < retries:
                time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch head of {url}: {last_err}")


GEM_POPUP_MOD_RE = re.compile(
    r'class="(?:secDescrText|implicitMod|explicitMod)[^"]*"[^>]*>(.*?)</div>', re.S
)
DEBUG_STAT_RE = re.compile(r"\[[+-]?\d+\]\s*$")
LEVEL_TABLE_RE = re.compile(r"\d{8,}|(?:\d+%){4,}")
HOVER_HREF_RE_1 = re.compile(
    r'data-hover="(https://cdn\.poe2db\.tw/cache2/[a-z]+/Poe_Data_GemEffects_hover/[^"]+)"[^>]*href="/?[a-z]{0,2}/?([^"]+)"'
)
HOVER_HREF_RE_2 = re.compile(
    r'href="/?[a-z]{0,2}/?([^"]+)"[^>]*data-hover="(https://cdn\.poe2db\.tw/cache2/[a-z]+/Poe_Data_GemEffects_hover/[^"]+)"'
)
GEM_LIST_SLUG_RE = re.compile(r'class="gem(?:_[^"]+|item)"[^>]*href="(?:/(?:us|cn|tw)/)?([^"]+)"')
TITLE_CN_RE = re.compile(r"<title>(.*?)\s*-\s*流亡2编年史", re.S)
IMPLICIT_MOD_RE = re.compile(r'<div class="implicitMod"[^>]*>(.*?)</div>', re.S)


def extract_gem_mods_from_html(chunk: str) -> list[str]:
    out = []
    for raw in GEM_POPUP_MOD_RE.findall(chunk):
        txt = clean_html_text(raw)
        if not txt or DEBUG_STAT_RE.search(txt) or LEVEL_TABLE_RE.search(txt):
            continue
        out.append(txt)
    return out


def extract_hover_map(page_html: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for url, slug in HOVER_HREF_RE_1.findall(page_html):
        s = slug.strip().split("/")[-1].split("?")[0]
        if s and s not in out:
            out[s] = url
    for slug, url in HOVER_HREF_RE_2.findall(page_html):
        s = slug.strip().split("/")[-1].split("?")[0]
        if s and s not in out:
            out[s] = url
    return out


def sync_gem_tooltips(
    exact_cn: dict, exact_tw: dict, mod_cn: dict, mod_tw: dict
) -> None:
    print("[9/10] Fetching full Gem tooltip descriptions & stat lines...")
    gem_slugs: set[str] = set()
    hover_maps: dict[str, dict[str, str]] = {"us": {}, "cn": {}, "tw": {}}

    for path in ("Skill_Gems", "Spirit_Gems", "Lineage_Supports", "Support_Gems"):
        for lang in ("us", "cn", "tw"):
            try:
                page = fetch_text(f"https://poe2db.tw/{lang}/{path}")
            except Exception:  # noqa: BLE001
                continue
            hm = extract_hover_map(page)
            for s, u in hm.items():
                hover_maps[lang].setdefault(s, u)
            if lang == "us" and path != "Support_Gems":
                for s in GEM_LIST_SLUG_RE.findall(page):
                    slug = s.strip().split("/")[-1].split("?")[0]
                    if slug:
                        gem_slugs.add(slug)

    # Include support gems that have CDN hover caches across languages
    for s in hover_maps["us"]:
        if s in hover_maps["cn"] or s in hover_maps["tw"]:
            gem_slugs.add(s)

    print(f"      collected {len(gem_slugs)} gem slugs (CDN hover us={len(hover_maps['us'])}, cn={len(hover_maps['cn'])}, tw={len(hover_maps['tw'])})")

    def fetch_one_gem(slug: str) -> tuple[str, list[str], list[str], list[str]]:
        res: dict[str, list[str]] = {"us": [], "cn": [], "tw": []}
        for lang in ("us", "cn", "tw"):
            h_url = hover_maps[lang].get(slug)
            try:
                if h_url:
                    html_txt = fetch_text(h_url, retries=2, timeout=20)
                else:
                    html_txt = fetch_head(f"https://poe2db.tw/{lang}/{slug}", max_bytes=65536)
                res[lang] = extract_gem_mods_from_html(html_txt)
            except Exception:  # noqa: BLE001
                res[lang] = []
        return slug, res["us"], res["cn"], res["tw"]

    aligned_cn = 0
    aligned_tw = 0
    slug_list = sorted(gem_slugs)
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        futures = [pool.submit(fetch_one_gem, s) for s in slug_list]
        for idx, fut in enumerate(concurrent.futures.as_completed(futures), 1):
            _slug, us_m, cn_m, tw_m = fut.result()
            if us_m and cn_m and len(us_m) == len(cn_m):
                for u, c in zip(us_m, cn_m):
                    add_aligned_text(exact_cn, mod_cn, u, c, exact_prio=28)
                aligned_cn += 1
            if us_m and tw_m and len(us_m) == len(tw_m):
                for u, t in zip(us_m, tw_m):
                    add_aligned_text(exact_tw, mod_tw, u, t, exact_prio=28)
                aligned_tw += 1
            if idx % 150 == 0 or idx == len(slug_list):
                print(
                    f"      gem tooltips {idx}/{len(slug_list)} | "
                    f"aligned cn={aligned_cn}, tw={aligned_tw} | "
                    f"mods(cn={len(mod_cn)}, tw={len(mod_tw)})"
                )


def passive_name_to_slug(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9]+", "_", name.replace("'", "")).strip("_")


def sync_missing_cn_small_passives(
    tree_ver: str, exact_cn: dict, mod_cn: dict
) -> None:
    print("[10/10] Fetching missing Simplified Chinese small passive nodes...")
    try:
        us_tree = fetch_json(f"https://poe2db.tw/data/passive-skill-tree/{tree_ver}/data_us.json")
    except Exception as exc:  # noqa: BLE001
        print(f"      skipped: {exc}")
        return

    missing: dict[str, list[str]] = {}
    for node in (us_tree.get("nodes") or {}).values():
        if not isinstance(node, dict):
            continue
        name = normalize_ws(str(node.get("name", "")))
        if not name or name in exact_cn or name in UI_ZH_CN or CJK_RE.search(name):
            continue
        stats = [normalize_ws(str(s)) for s in (node.get("stats") or []) if s]
        if name not in missing or (not missing[name] and stats):
            missing[name] = stats

    print(f"      found {len(missing)} missing CN passive node names; fetching 32KB heads with 10 workers...")
    if not missing:
        return

    def fetch_one(item: tuple[str, list[str]]) -> tuple[str, str, list[str], list[str]]:
        name, us_stats = item
        slug = passive_name_to_slug(name)
        if not slug:
            return name, "", us_stats, []
        try:
            head = fetch_head(f"https://poe2db.tw/cn/{slug}", max_bytes=32768)
        except Exception:  # noqa: BLE001
            return name, "", us_stats, []
        tm = TITLE_CN_RE.search(head)
        cn_title = clean_html_text(tm.group(1)) if tm else ""
        cn_mods = [clean_html_text(x) for x in IMPLICIT_MOD_RE.findall(head)]
        cn_mods = [x for x in cn_mods if x]
        return name, cn_title, us_stats, cn_mods

    added_names = 0
    added_stats = 0
    items = list(missing.items())
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        futures = [pool.submit(fetch_one, it) for it in items]
        for idx, fut in enumerate(concurrent.futures.as_completed(futures), 1):
            en_name, cn_title, us_stats, cn_mods = fut.result()
            if cn_title and CJK_RE.search(cn_title) and cn_title != en_name:
                add_exact(exact_cn, en_name, cn_title, 18)
                added_names += 1
            if us_stats and cn_mods:
                # Some passive pages repeat the node's own implicitMod block; take the first len(us_stats) if exact match
                if len(cn_mods) == len(us_stats):
                    for us_s, cn_s in zip(us_stats, cn_mods):
                        add_aligned_text(exact_cn, mod_cn, us_s, cn_s, exact_prio=28)
                    added_stats += 1
                elif len(us_stats) == 1 and len(cn_mods) >= 1 and CJK_RE.search(cn_mods[0]):
                    add_aligned_text(exact_cn, mod_cn, us_stats[0], cn_mods[0], exact_prio=28)
                    added_stats += 1
            if idx % 200 == 0 or idx == len(items):
                print(
                    f"      small passives {idx}/{len(items)} | "
                    f"names+={added_names}, stats+={added_stats}"
                )


EXTRA_MODS_CN: dict[str, str] = {
    "#% chance to Echo": "有 #% 的几率产生回响",
    "#% more damage per previous Strike": "之前每打击过一次，造成的伤害总增 #%",
    "#% more Damage with Hits for each Earthen Pillar": "每有一根大地之柱，击中伤害总增 #%",
    "#% increased Skill Speed while total Affinity at least #": "技能速度提高 #%，当总亲和达到至少 # 点时",
    "#% increased Verisium Infusion duration": "维金灌注持续时间提高 #%",
    "#% increased Reservation Efficiency": "保留效能提高 #%",
    "Consumes Parried on Hit to grant # Frenzy Charges": "击中时消耗被招架，获得 # 个狂怒球",
    "Skills have +# metre to base radius": "技能基础范围 +# 米",
    "Spells consume # Energy per # seconds of base cast time when Triggered": "法术被触发时消耗 # 点能量（每 # 秒基础施法时间）",
    "Recover #% of maximum Life over four seconds when Supported Skills Cull an Enemy": "被辅助技能终结敌人时在四秒内恢复生命上限的 #%",
    "Supported Skills have #% increased Cast Speed for each different Spell you've Cast in the last eight seconds": "过去八秒内每施放一个不同的法术，被辅助技能的施法速度提高 #%",
    "Supported Skills Consume Parried Debuff on Hit to grant # Frenzy Charges": "被辅助技能击中时消耗被招架减益状态，以获得 # 个狂怒球",
}

EXTRA_MODS_TW: dict[str, str] = {
    "#% chance to Echo": "有 #% 的機率產生迴響",
    "#% more damage per previous Strike": "先前每有一次打擊，便造成 #% 更多傷害",
    "#% more Damage with Hits for each Earthen Pillar": "每有一根大地之柱，擊中傷害更多 #%",
    "#% increased Skill Speed while total Affinity at least #": "技能速度提高 #%，當總親和達到至少 # 點時",
    "#% increased Verisium Infusion duration": "維里西姆灌注持續時間提高 #%",
    "#% increased Reservation Efficiency": "保留效能提高 #%",
    "Consumes Parried on Hit to grant # Frenzy Charges": "擊中時消耗受招架，獲得 # 顆狂怒球",
    "Skills have +# metre to base radius": "技能基礎範圍 +# 公尺",
    "Spells consume # Energy per # seconds of base cast time when Triggered": "法術被觸發時消耗 # 點能量（每 # 秒基礎施放時間）",
    "Recover #% of maximum Life over four seconds when Supported Skills Cull an Enemy": "當被輔助的技能撲殺一名敵人時在四秒內回復 #% 最大生命",
    "Supported Skills have #% increased Cast Speed for each different Spell you've Cast in the last eight seconds": "你過去八秒內每施放 1 種不同的法術，被輔助的技能增加 #% 施法速度",
    "Supported Skills Consume Parried Debuff on Hit to grant # Frenzy Charges": "被輔助技能擊中時，消耗受招架減益狀態並產生 # 顆狂怒球",
}


def main() -> int:
    t0 = time.time()
    exact_cn: dict[str, tuple[int, str]] = {}
    exact_tw: dict[str, tuple[int, str]] = {}
    mod_cn: dict[str, str] = {}
    mod_tw: dict[str, str] = {}

    sync_autocomplete(exact_cn, exact_tw)
    tree_ver = sync_passive_tree(exact_cn, exact_tw, mod_cn, mod_tw)
    sync_modifiers(exact_cn, exact_tw, mod_cn, mod_tw)
    sync_uniques(exact_cn, exact_tw, mod_cn, mod_tw)
    sync_augments(exact_cn, exact_tw, mod_cn, mod_tw)

    print("[6/8] Fetching Keystone, Ascendancy_class, Notable, Quest card pages...")
    for page_slug, prio in (
        ("Keystone", 12),
        ("Ascendancy_class", 12),
        ("Notable", 16),
        ("Quest", 16),
    ):
        sync_passive_card_page(page_slug, prio, exact_cn, exact_tw, mod_cn, mod_tw)

    sync_keywords(exact_cn, exact_tw, mod_cn, mod_tw)
    sync_gem_descriptions(exact_cn, exact_tw, mod_cn, mod_tw)
    sync_gem_tooltips(exact_cn, exact_tw, mod_cn, mod_tw)
    sync_missing_cn_small_passives(tree_ver, exact_cn, mod_cn)

    for k, v in EXTRA_MODS_CN.items():
        mod_cn[k] = v
    for k, v in EXTRA_MODS_TW.items():
        mod_tw[k] = v

    # Also ensure UI entries don't conflict with exact; UI already wins at runtime
    print("Writing output JSON files...")
    write_dict(DATA_DIR / "dict_zh_cn.json", "zh-CN", tree_ver, UI_ZH_CN, exact_cn, mod_cn)
    write_dict(DATA_DIR / "dict_zh_tw.json", "zh-TW", tree_ver, UI_ZH_TW, exact_tw, mod_tw)
    print(f"Done in {time.time() - t0:.1f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
