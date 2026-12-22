#!/usr/bin/env python3
"""
Generate exact-dimension Microsoft Edge Add-ons (and Chrome Web Store) visual assets
using headless Microsoft Edge against self-contained PoE2 obsidian-and-gold HTML cards.

Outputs to dist/edge-store-assets/:
  - store_logo_300x300.png       (300x300, Edge required)
  - promo_small_440x280.png      (440x280, Edge optional / Chrome required)
  - screenshot_1_ninja_1280x800.png
  - screenshot_2_trade_1280x800.png
  - screenshot_3_bilingual_1280x800.png
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
OUT_DIR = ROOT / "dist" / "edge-store-assets"
EDGE_BIN = "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"

FONT_STACK = (
    '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", '
    '"Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'
)


def render_html(html: str, out_png: Path, width: int, height: int) -> None:
    with tempfile.NamedTemporaryFile(suffix=".html", mode="w", encoding="utf-8", delete=False) as tf:
        tf.write(html)
        tmp_html = Path(tf.name)
    try:
        # Use slightly taller/exact viewport with hide-scrollbars and force scale 1
        cmd = [
            EDGE_BIN,
            "--headless=new",
            "--disable-gpu",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
            "--no-first-run",
            "--disable-extensions",
            f"--window-size={width},{height}",
            f"--screenshot={out_png}",
            tmp_html.as_uri(),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=40)
        if res.returncode != 0 or not out_png.exists():
            raise RuntimeError(f"Edge screenshot failed for {out_png.name}: {res.stderr.strip()}")
        # Verify exact pixel size; if OS window chrome or DPR shifted it, crop/resize cleanly with sips
        w, h = get_png_size(out_png)
        if (w, h) != (width, height):
            subprocess.run(["sips", "-z", str(height), str(width), str(out_png)], check=True, capture_output=True)
            w, h = get_png_size(out_png)
        print(f"  OK {out_png.name}: {w}x{h} ({out_png.stat().st_size:,} bytes)")
    finally:
        tmp_html.unlink(missing_ok=True)


def get_png_size(png: Path) -> tuple[int, int]:
    res = subprocess.run(
        ["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(png)],
        capture_output=True,
        text=True,
        check=True,
    )
    w = h = 0
    for line in res.stdout.splitlines():
        if "pixelWidth:" in line:
            w = int(line.split(":")[-1].strip())
        elif "pixelHeight:" in line:
            h = int(line.split(":")[-1].strip())
    return w, h


def build_logo_300() -> str:
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:300px;height:300px;overflow:hidden;background:#0e1016;font-family:{FONT_STACK}}}
.canvas{{
  width:300px;height:300px;display:flex;align-items:center;justify-content:center;
  background:
    radial-gradient(circle at 50% 38%, rgba(240,210,139,.26), transparent 62%),
    linear-gradient(155deg, #1b1f2a 0%, #0d0f15 58%, #16130e 100%);
  position:relative;
}}
.ring-outer{{
  width:244px;height:244px;border-radius:52px;
  border:3px solid rgba(200,168,107,.55);
  box-shadow:0 0 40px rgba(200,168,107,.22), inset 0 1px 0 rgba(255,236,184,.35);
  display:flex;align-items:center;justify-content:center;
  background:linear-gradient(160deg, rgba(31,35,48,.92), rgba(14,16,22,.96));
}}
.orb{{
  width:176px;height:176px;border-radius:38px;
  background:radial-gradient(circle at 32% 26%, #fae4a8 0%, #d5ae63 38%, #8f6a29 76%, #493413 100%);
  border:3px solid #f0d28b;
  box-shadow:0 12px 30px rgba(0,0,0,.55), inset 0 2px 6px rgba(255,250,230,.55);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
}}
.glyph{{
  font-size:88px;font-weight:900;color:#17120a;line-height:1;
  text-shadow:0 2px 0 rgba(255,235,180,.45);
}}
.tag{{
  font-size:18px;font-weight:800;letter-spacing:2px;color:#2b1f0d;
  text-transform:uppercase;margin-top:-4px;
}}
</style></head>
<body><div class="canvas"><div class="ring-outer"><div class="orb">
  <div class="glyph">译</div>
  <div class="tag">POE2</div>
</div></div></div></body></html>"""


def build_promo_440x280() -> str:
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:440px;height:280px;overflow:hidden;background:#0d0f15;font-family:{FONT_STACK};color:#f3ead6}}
.card{{
  width:440px;height:280px;padding:28px 30px;display:flex;flex-direction:column;justify-content:space-between;
  background:
    radial-gradient(circle at 86% 24%, rgba(240,210,139,.22), transparent 52%),
    radial-gradient(circle at 12% 92%, rgba(168,125,52,.18), transparent 48%),
    linear-gradient(145deg, #161923 0%, #0d0f15 60%, #14120d 100%);
  border:1px solid rgba(200,168,107,.35);
}}
.top{{display:flex;align-items:center;gap:14px}}
.orb{{
  width:56px;height:56px;border-radius:14px;flex-shrink:0;
  background:radial-gradient(circle at 32% 28%, #fae4a8, #c8a86b 55%, #5c4318);
  border:2px solid #f0d28b;box-shadow:0 6px 18px rgba(200,168,107,.28);
  display:grid;place-items:center;font-size:28px;font-weight:900;color:#17120a;
}}
.title{{font-size:26px;font-weight:800;letter-spacing:.4px;color:#f7eed9;line-height:1.15}}
.sub{{font-size:12.5px;color:#c8a86b;margin-top:4px;font-weight:500}}
.desc{{font-size:14px;color:#c9cfd9;line-height:1.55;margin-top:6px}}
.pills{{display:flex;gap:8px;flex-wrap:wrap}}
.pill{{
  padding:5px 11px;border-radius:999px;font-size:11.5px;font-weight:600;
  background:rgba(200,168,107,.14);border:1px solid rgba(200,168,107,.4);color:#f0d28b;
}}
.foot{{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#7e879b;border-top:1px solid #262b38;padding-top:10px}}
</style></head>
<body><div class="card">
  <div>
    <div class="top">
      <div class="orb">译</div>
      <div>
        <div class="title">PoE2 汉化工具箱</div>
        <div class="sub">poe.ninja/poe2 · 国际服官方市集</div>
      </div>
    </div>
    <p class="desc">专为《流放之路 2》打造的简繁双语浏览器扩展：动态词缀还原、技能宝石提示汉化、实时汇率与查询收藏夹。</p>
  </div>
  <div class="pills">
    <span class="pill">简体 / 繁體一键切换</span>
    <span class="pill">技能宝石 Tooltip</span>
    <span class="pill">市集助手侧栏</span>
  </div>
  <div class="foot"><span>纯本地词库 · 零隐私采集</span><span>Edge / Chrome MV3</span></div>
</div></body></html>"""


def build_screenshot_1_ninja() -> str:
    popup_css = (EXT_DIR / "popup" / "popup.css").read_text(encoding="utf-8")
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:1280px;height:800px;overflow:hidden;background:#0b0d12;color:#f3ead6;font-family:{FONT_STACK}}}
.stage{{
  width:1280px;height:800px;padding:42px 52px;position:relative;display:flex;flex-direction:column;gap:28px;
  background:
    radial-gradient(ellipse 70% 55% at 20% 0%, rgba(200,168,107,.16), transparent 65%),
    radial-gradient(ellipse 55% 45% at 88% 82%, rgba(88,125,176,.14), transparent 60%),
    linear-gradient(155deg, #131620 0%, #0b0d12 58%, #100e0b 100%);
}}
.hero{{display:flex;justify-content:space-between;align-items:flex-end}}
.kicker{{
  display:inline-flex;align-items:center;gap:8px;padding:4px 12px;border-radius:999px;
  background:rgba(200,168,107,.14);border:1px solid rgba(200,168,107,.42);
  color:#f0d28b;font-size:12px;font-weight:600;margin-bottom:10px;
}}
.hero h1{{font-size:34px;font-weight:800;letter-spacing:.3px;color:#f8f0dc}}
.hero p{{font-size:15px;color:#9ea6b8;margin-top:6px}}
.badge-row{{display:flex;gap:10px}}
.badge{{
  padding:8px 14px;border-radius:10px;background:#161923;border:1px solid #272c3a;
  font-size:12.5px;color:#d6d9e2;font-weight:500;
}}
.badge b{{color:#f0d28b}}
.grid{{display:grid;grid-template-columns:1.15fr .72fr .55fr;gap:24px;align-items:start;flex:1}}
.browser{{
  background:#11141c;border:1px solid #292f40;border-radius:14px;overflow:hidden;
  box-shadow:0 20px 55px rgba(0,0,0,.55);
}}
.chrome-bar{{
  height:36px;background:#181c26;border-bottom:1px solid #272c3a;display:flex;align-items:center;gap:8px;padding:0 14px;
}}
.dot{{width:10px;height:10px;border-radius:50%;background:#3a4154}}
.url{{
  margin-left:10px;padding:4px 12px;border-radius:6px;background:#0e1017;border:1px solid #252a38;
  color:#8f97aa;font-size:11.5px;flex:1;
}}
.ninja-body{{padding:18px 20px;display:flex;flex-direction:column;gap:14px}}
.nav-bar{{display:flex;gap:18px;font-size:13px;color:#9ea6b8;border-bottom:1px solid #232836;padding-bottom:10px}}
.nav-bar .on{{color:#f0d28b;font-weight:700;border-bottom:2px solid #c8a86b;padding-bottom:8px;margin-bottom:-11px}}
.char-card{{
  display:flex;justify-content:space-between;align-items:center;padding:12px 14px;
  border-radius:10px;background:#171b26;border:1px solid #272d3e;
}}
.char-card strong{{font-size:16px;color:#f3ead6}}
.char-card small{{display:block;color:#8f97aa;font-size:12px;margin-top:2px}}
.stat-grid{{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}}
.stat{{padding:10px 12px;border-radius:8px;background:#161a24;border:1px solid #252b3b}}
.stat span{{font-size:11px;color:#8b93a6;display:block}}
.stat b{{font-size:17px;color:#f3ead6;font-variant-numeric:tabular-nums}}
.skill-list{{display:flex;flex-direction:column;gap:8px}}
.skill-row{{
  display:flex;justify-content:space-between;align-items:center;padding:9px 12px;
  border-radius:8px;background:#161a24;border:1px solid #252b3b;font-size:13px;
}}
.skill-row.active{{border-color:#4b9a9c;background:#132126}}
.skill-row .meta{{font-size:11px;color:#8c95a8;margin-top:2px}}
.dps{{font-weight:700;color:#f0d28b;font-variant-numeric:tabular-nums}}
.tooltip-card{{
  background:#0f131a;border:1.5px solid #4d9a9e;border-radius:12px;overflow:hidden;
  box-shadow:0 22px 60px rgba(0,0,0,.68);
}}
.tt-head{{
  padding:11px 16px;text-align:center;font-size:18px;font-weight:700;color:#47d1c6;
  background:linear-gradient(180deg, rgba(48,118,122,.35), rgba(18,36,40,.45));
  border-bottom:1px solid #2c5b60;
}}
.tt-body{{padding:14px 16px;display:flex;flex-direction:column;gap:8px;text-align:center;font-size:12.5px;line-height:1.55}}
.tt-tags{{color:#b6becd;font-size:12px}}
.tt-kv{{color:#e6eaf2}}
.tt-kv span{{color:#8f98ab}}
.tt-req{{color:#9aa3b5;border-top:1px solid #222938;border-bottom:1px solid #222938;padding:7px 0}}
.tt-desc{{color:#8a94a8;font-size:11.5px;line-height:1.55}}
.tt-mode{{
  align-self:center;padding:2px 10px;border-radius:5px;border:1px solid #3c465a;background:#171c26;
  color:#d7dde8;font-size:11.5px;font-weight:600;margin-top:2px;
}}
.tt-mod{{color:#86a8ff;font-size:12px}}
.tt-foot{{color:#6f798c;font-size:11px;border-top:1px solid #222938;padding-top:7px;margin-top:2px}}
.popup-wrap{{
  border-radius:14px;overflow:hidden;border:1px solid #3a3f52;
  box-shadow:0 22px 55px rgba(0,0,0,.65);background:#111319;
}}
/* Scoped popup styles matching extension/popup/popup.css */
.popup-inner .panel{{padding:14px;display:flex;flex-direction:column;gap:12px;background:#111319}}
.popup-inner .header{{display:flex;align-items:center;gap:10px;padding-bottom:10px;border-bottom:1px solid #262b38}}
.popup-inner .logo-dot{{width:28px;height:28px;border-radius:7px;background:radial-gradient(circle at 35% 30%,#f0d28b,#b68a3e 65%,#5b4319);border:1px solid #dfc07a;box-shadow:0 0 12px rgba(200,168,107,.25);flex-shrink:0}}
.popup-inner h1{{font-size:14px;font-weight:600;color:#f3ead6}}
.popup-inner .subtitle{{font-size:11px;color:#8f96a8;margin-top:1px}}
.popup-inner .status-card{{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:#1b1f2a;border:1px solid #282e3d;font-size:12px;color:#c7cbd6}}
.popup-inner .status-indicator{{width:7px;height:7px;border-radius:50%;background:#4ade80;box-shadow:0 0 6px rgba(74,222,128,.6);flex-shrink:0}}
.popup-inner .section-title{{font-size:11px;color:#8f96a8;margin-bottom:6px}}
.popup-inner .lang-list{{display:flex;flex-direction:column;gap:6px}}
.popup-inner .lang-btn{{display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border-radius:8px;background:#1b1f2a;border:1px solid #282e3d;color:#e8e2d5}}
.popup-inner .lang-btn.selected{{border-color:#c8a86b;background:linear-gradient(135deg,rgba(200,168,107,.16),#1b1f2a)}}
.popup-inner .lang-label strong{{display:block;font-size:13px;color:#f3ead6}}
.popup-inner .lang-label small{{display:block;font-size:10.5px;color:#8f96a8}}
.popup-inner .check{{font-size:14px;color:#c8a86b}}
.popup-inner .meta-footer{{padding-top:8px;border-top:1px solid #262b38;display:flex;flex-direction:column;gap:4px;font-size:11px;color:#8f96a8}}
.popup-inner .meta-row{{display:flex;justify-content:space-between}}
.popup-inner .meta-row strong{{color:#c8a86b;font-weight:500}}
.caption{{margin-top:12px;text-align:center;font-size:12px;color:#8c95a8}}
</style></head>
<body><div class="stage">
  <div class="hero">
    <div>
      <div class="kicker">poe.ninja/poe2 完整汉化 · 词库源自 poe2db.tw</div>
      <h1>技能宝石、天赋树与动态词缀全覆盖</h1>
      <p>实时还原装备 / 技能 / 辅助宝石 Tooltip 数值，拒绝中英夹杂，支持零刷新一键切换简繁</p>
    </div>
    <div class="badge-row">
      <div class="badge">词条总量 <b>19,586+</b></div>
      <div class="badge">动态词缀 <b>6,391+</b></div>
    </div>
  </div>
  <div class="grid">
    <div class="browser">
      <div class="chrome-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><div class="url">https://poe.ninja/poe2/builds/conquerorsofwraeclast</div></div>
      <div class="ninja-body">
        <div class="nav-bar"><span>经济物价</span><span class="on">构筑</span><span>天赋树</span><span>主播</span></div>
      <div class="char-card">
        <div><strong>Shadow_On_Wall</strong><small>等级 99 刺客 · Conquerors of Wraeclast 赛季</small></div>
        <div style="display:flex;gap:6px;align-items:center">
          <span style="padding:3px 8px;border-radius:6px;background:#1c2530;border:1px solid #355060;color:#b8d7e8;font-size:11px">Search on Trade</span>
          <span style="padding:3px 8px;border-radius:6px;background:rgba(200,168,107,.2);border:1px solid #8c6f3b;color:#f3d896;font-size:11px;font-weight:700">国服市集</span>
        </div>
      </div>
        <div class="stat-grid">
          <div class="stat"><span>生命 / 能量护盾</span><b>1,694 / 3,912</b></div>
          <div class="stat"><span>有效生命池</span><b>22k</b></div>
          <div class="stat"><span>抗性</span><b>75 / 75 / 75 / 66</b></div>
        </div>
        <div class="skill-list">
          <div class="skill-row active"><div><b>虚空匕首</b><div class="meta">3.0次/秒 · 13% / 270% 暴击 · 100% 命中</div></div><span class="dps">738k</span></div>
          <div class="skill-row"><div><b>蝮蛇打击</b><div class="meta">5.5次/秒 · 11% / 230% 暴击 · 100% 命中</div></div><span class="dps">215k</span></div>
          <div class="skill-row"><div><b>灰烬之捷</b><div class="meta">100% 命中 · 1.5米 范围</div></div><span class="dps">持续 18k</span></div>
          <div class="skill-row"><div><b>幽影</b><div class="meta">辅助: 冷却恢复 II · 延长持续时间 II</div></div><span class="dps">增益</span></div>
        </div>
      </div>
    </div>
    <div class="tooltip-card">
      <div class="tt-head">虚空匕首</div>
      <div class="tt-body">
        <div class="tt-tags">攻击, 投射物, 物理, 混沌</div>
        <div class="tt-kv">等级: 19 · 品质: 20% · 消耗: 33 魔力</div>
        <div class="tt-kv">攻击速度: 基础的 75% · 攻击伤害: 77%</div>
        <div class="tt-req">需求: 等级 84, 80 敏捷, 80 智慧<br>需求: 匕首</div>
        <div class="tt-desc">向后翻跃并投掷扇形匕首，多把匕首可多次击中同一目标，造成伤害并施加穿刺。</div>
        <div class="tt-mode">标准模式</div>
        <div class="tt-mod">发射 15 个投射物</div>
        <div class="tt-mod">击中时穿刺</div>
        <div class="tt-mod">穿刺强度总增 100%</div>
        <div class="tt-mod">多个投射物可击中同一目标</div>
        <div class="tt-mode">潜行</div>
        <div class="tt-mod">攻击伤害: 292% · 施加的穿刺为灵体穿刺</div>
        <div class="tt-mod">无法击中，但视作击中目标并穿刺目标</div>
        <div class="tt-foot">可在技能面板中管理技能。</div>
      </div>
    </div>
    <div>
      <div class="popup-wrap popup-inner">
        <div class="panel">
          <div class="header"><div class="logo-dot"></div><div><h1>PoE2 汉化工具箱</h1><p class="subtitle">poe.ninja/poe2 · 国际服官方市集</p></div></div>
          <div class="status-card"><span class="status-indicator"></span><span>正在翻译：简体中文</span></div>
          <div>
            <div class="section-title">显示语言（双站同步）</div>
            <div class="lang-list">
              <div class="lang-btn selected"><span class="lang-label"><strong>简体中文</strong><small>国服术语 · poe2db.tw/cn</small></span><span class="check">✓</span></div>
              <div class="lang-btn"><span class="lang-label"><strong>繁體中文</strong><small>台服術語 · poe2db.tw/tw</small></span></div>
              <div class="lang-btn"><span class="lang-label"><strong>关闭翻译（原文）</strong><small>显示英文原版</small></span></div>
            </div>
          </div>
          <div class="meta-footer">
            <div class="meta-row"><span>Ninja 词库</span><strong>19,586（词缀 6,391）</strong></div>
            <div class="meta-row"><span>扩展体积</span><strong>纯本地离线词库</strong></div>
          </div>
        </div>
      </div>
      <p class="caption">双站同步语言切换 · 零刷新生效</p>
    </div>
  </div>
</div></body></html>"""


def build_screenshot_2_trade() -> str:
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:1280px;height:800px;overflow:hidden;background:#0b0d12;color:#f3ead6;font-family:{FONT_STACK}}}
.stage{{
  width:1280px;height:800px;padding:28px 46px 30px;display:flex;flex-direction:column;gap:18px;
  background:
    radial-gradient(ellipse 65% 50% at 80% 10%, rgba(200,168,107,.16), transparent 62%),
    linear-gradient(155deg, #131620 0%, #0b0d12 58%, #100e0b 100%);
}}
.hero{{display:flex;justify-content:space-between;align-items:flex-end}}
.kicker{{
  display:inline-flex;padding:4px 12px;border-radius:999px;
  background:rgba(200,168,107,.14);border:1px solid rgba(200,168,107,.42);
  color:#f0d28b;font-size:12px;font-weight:600;margin-bottom:8px;
}}
.hero h1{{font-size:31px;font-weight:800;color:#f8f0dc}}
.hero p{{font-size:14.5px;color:#9ea6b8;margin-top:5px}}
.frame{{
  flex:1;position:relative;border-radius:14px;overflow:hidden;border:1px solid #292f40;
  box-shadow:0 24px 60px rgba(0,0,0,.62);background:#0f1117;display:flex;min-height:0;
}}
.trade-main{{flex:1;display:flex;flex-direction:column;background:#101218;min-width:0;padding-right:356px}}
.chrome-bar{{
  height:36px;background:#181c26;border-bottom:1px solid #272c3a;display:flex;align-items:center;gap:8px;padding:0 14px;
  margin-right:-356px;
}}
.dot{{width:10px;height:10px;border-radius:50%;background:#3a4154}}
.url{{margin-left:10px;padding:4px 12px;border-radius:6px;background:#0e1017;border:1px solid #252a38;color:#8f97aa;font-size:11.5px;flex:1}}
.trade-body{{padding:18px 22px;display:flex;flex-direction:column;gap:14px}}
.filters{{
  display:grid;grid-template-columns:1.2fr 1fr 1fr auto;gap:10px;padding:12px;
  border-radius:10px;background:#161923;border:1px solid #262c3a;
}}
.fbox{{padding:8px 11px;border-radius:7px;background:#0f1219;border:1px solid #2a3142;font-size:12px;color:#d6dce8}}
.fbtn{{padding:8px 16px;border-radius:7px;background:rgba(200,168,107,.2);border:1px solid #c8a86b;color:#f0d28b;font-weight:700;font-size:12px}}
.res-title{{font-size:12px;color:#8f98ab;display:flex;justify-content:space-between}}
.item-card{{
  display:grid;grid-template-columns:1fr 130px;gap:14px;padding:14px 16px;
  border-radius:10px;background:#151822;border:1px solid #282e3d;
}}
.item-head{{color:#d4c06c;font-size:15px;font-weight:700;margin-bottom:4px}}
.item-base{{color:#9da6b8;font-size:12px;margin-bottom:8px}}
.mod{{font-size:12.5px;color:#93adff;line-height:1.6}}
.hl{{color:#f0d28b;font-weight:700}}
.price-col{{display:flex;flex-direction:column;justify-content:center;align-items:flex-end;gap:8px;border-left:1px solid #252b3a;padding-left:14px}}
.price{{font-size:17px;font-weight:800;color:#f0d28b}}
.whisper{{padding:6px 12px;border-radius:6px;background:#1d2230;border:1px solid #353e54;color:#d9dfeb;font-size:11.5px}}
/* Signature Floating Obsidian Glass Drawer */
.dw-shell{{
  position:absolute;top:48px;right:12px;bottom:12px;width:332px;
  border-radius:14px;overflow:hidden;border:1px solid rgba(200,168,107,.38);
  background:radial-gradient(ellipse 130% 200px at 50% -30px,rgba(200,168,107,.13),transparent 72%),rgba(14,17,24,.95);
  box-shadow:0 22px 54px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,255,255,.06);
  display:flex;flex-direction:column;
}}
.dw-head{{display:flex;align-items:center;justify-content:space-between;padding:9px 12px 8px;border-bottom:1px solid #252b3b;flex-shrink:0}}
.dw-brand{{display:flex;align-items:center;gap:9px}}
.dw-emb{{width:28px;height:28px;border-radius:8px;display:grid;place-items:center;background:radial-gradient(circle at 30% 26%,#fae4a8,#c49f59 62%,#594116);border:1px solid #efd08b;color:#141009;font-size:13px;font-weight:800}}
.dw-h1{{font-size:13px;font-weight:700;color:#f3ead6;line-height:1.15}}
.dw-b{{display:inline-block;margin-top:2px;padding:1px 7px;border-radius:999px;background:rgba(200,168,107,.14);border:1px solid rgba(200,168,107,.34);color:#f2d590;font-size:9.5px;font-weight:600}}
.dw-x{{color:#8a93a6;font-size:18px;padding:0 5px}}
.dw-tabs{{display:flex;gap:4px;padding:5px 12px 0;border-bottom:1px solid #252b3b;flex-shrink:0}}
.dw-t{{flex:1;text-align:center;padding:4px 0 6px;font-size:12px;color:#8a93a6;font-weight:600;border-bottom:2px solid transparent}}
.dw-t.on{{color:#f2d590;border-bottom-color:#c8a86b}}
.dw-body{{flex:1;padding:8px 11px;display:flex;flex-direction:column;gap:7px;overflow:hidden}}
.dw-c{{padding:8px 10px;border-radius:10px;background:#161a24;border:1px solid #252b3b}}
.dw-ct{{font-size:10.5px;font-weight:700;color:#c8a86b;margin-bottom:5px;display:flex;justify-content:space-between}}
.dw-ct small{{color:#636c80;font-weight:500}}
.dw-s3{{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:2px;border-radius:8px;background:#10131b;border:1px solid #252b3b}}
.dw-si{{text-align:center;padding:4px 0;border-radius:6px;font-size:11.5px;color:#8a93a6}}
.dw-si.on{{color:#f2d590;background:linear-gradient(180deg,rgba(200,168,107,.22),rgba(200,168,107,.1));border:1px solid rgba(200,168,107,.55);font-weight:700}}
.dw-inp{{padding:5px 8px;border-radius:7px;background:#10131b;border:1px solid #252b3b;color:#f3ead6;font-size:11px;margin-bottom:6px}}
.dw-btn{{text-align:center;padding:5px 0;border-radius:8px;border:1px solid #745e36;background:linear-gradient(180deg,rgba(200,168,107,.22),rgba(162,128,66,.13));color:#f2d590;font-size:11.5px;font-weight:600}}
.dw-kpis{{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:6px}}
.dw-k{{padding:6px 4px;border-radius:8px;background:#10131b;border:1px solid #252b3b;text-align:center}}
.dw-k span{{display:block;font-size:9.5px;color:#8a93a6}}
.dw-k b{{display:block;font-size:14.5px;color:#f2d590;margin:1px 0;font-variant-numeric:tabular-nums}}
.dw-k small{{font-size:9px;color:#636c80}}
.dw-sw{{display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#c9cfd9}}
.dw-pill{{width:30px;height:16px;border-radius:999px;background:rgba(200,168,107,.28);border:1px solid #c8a86b;position:relative}}
.dw-pill::after{{content:"";position:absolute;top:2px;right:2px;width:10px;height:10px;border-radius:50%;background:#f2d590}}
.dw-ql{{margin-top:5px;padding:4px 8px;border-radius:6px;background:#10131b;border:1px solid #252b3b;color:#c9cfd9;font-size:10.5px}}
.dw-foot{{display:flex;justify-content:space-between;align-items:center;padding:7px 12px;border-top:1px solid #252b3b;font-size:10.5px;color:#636c80;flex-shrink:0;background:rgba(14,17,24,.95)}}
.dw-ver{{padding:1px 7px;border-radius:5px;background:#161a24;border:1px solid #252b3b;color:#8a93a6}}
</style></head>
<body><div class="stage">
  <div class="hero">
    <div>
      <div class="kicker">PoE2 国际服官方市集 · 全新悬浮毛玻璃双标签抽屉</div>
      <h1>100% 自研引擎 + 官方接口直连，不改动查询 ID</h1>
      <p>概览与汇率 / 查询收藏夹双标签 · 支持简体 / 繁體 / 原文三态切换与词缀香槟金高亮</p>
    </div>
  </div>
  <div class="frame">
    <div class="trade-main">
      <div class="chrome-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><div class="url">https://www.pathofexile.com/trade2/search/poe2/Conquerors</div></div>
      <div class="trade-body">
        <div class="filters">
          <div class="fbox">物品筛选：血岩项链 / 稀有</div>
          <div class="fbox">词缀：火焰抗性 +%</div>
          <div class="fbox">词缀：生命上限 +</div>
          <div class="fbtn">搜索</div>
        </div>
        <div class="res-title"><span>共匹配 1,248 件装备</span><span>已启用香槟金数值高亮</span></div>
        <div class="item-card">
          <div>
            <div class="item-head">Maelstrom Scarab</div>
            <div class="item-base">血岩项链 · 需求 等级 72</div>
            <div class="mod">火焰抗性 <span class="hl">+38%</span></div>
            <div class="mod">闪电抗性 <span class="hl">+32%</span></div>
            <div class="mod">生命上限 <span class="hl">+94</span></div>
            <div class="mod">精魂 <span class="hl">+42</span></div>
          </div>
          <div class="price-col"><div class="price">2 神圣石</div><div class="whisper">直接私聊</div></div>
        </div>
        <div class="item-card">
          <div>
            <div class="item-head">Dire Circle</div>
            <div class="item-base">金光戒指 · 物品等级 82</div>
            <div class="mod">冰霜抗性 <span class="hl">+35%</span></div>
            <div class="mod">攻击伤害提高 <span class="hl">24%</span></div>
            <div class="mod">物品稀有度提高 <span class="hl">18%</span></div>
            <div class="mod">魔力回复速率提高 <span class="hl">41%</span></div>
          </div>
          <div class="price-col"><div class="price">85 崇高石</div><div class="whisper">直接私聊</div></div>
        </div>
      </div>
    </div>
    <div class="dw-shell">
      <div class="dw-head">
        <div class="dw-brand"><div class="dw-emb">译</div><div><div class="dw-h1">PoE2 汉化工具箱</div><div class="dw-b">国际服市集</div></div></div>
        <span class="dw-x">×</span>
      </div>
      <div class="dw-tabs"><div class="dw-t on">概览与汇率</div><div class="dw-t">查询收藏夹</div></div>
      <div class="dw-body">
        <div class="dw-c">
          <div class="dw-ct">显示语言</div>
          <div class="dw-s3"><div class="dw-si on">简体</div><div class="dw-si">繁體</div><div class="dw-si">原文</div></div>
        </div>
        <div class="dw-c">
          <div class="dw-ct"><span>通货参考汇率</span><small>更新于 00:35</small></div>
          <div class="dw-inp">Conquerors of Wraeclast</div>
          <div class="dw-btn">刷新实时汇率</div>
          <div class="dw-kpis">
            <div class="dw-k"><span>神圣 → 混沌</span><b>198</b><small>C</small></div>
            <div class="dw-k"><span>崇高 → 混沌</span><b>4.6</b><small>C</small></div>
            <div class="dw-k"><span>神圣 → 崇高</span><b>43.0</b><small>E</small></div>
          </div>
        </div>
        <div class="dw-c">
          <div class="dw-ct">快捷设置</div>
          <div class="dw-sw"><span>词缀数值高亮</span><span class="dw-pill"></span></div>
          <div class="dw-ql">打开 poe.ninja/poe2 构筑榜 ↗</div>
          <div class="dw-ql">打开 poe.ninja/poe2 经济物价 ↗</div>
        </div>
      </div>
      <div class="dw-foot"><span>MIT 开源 · 纯本地词库</span><span class="dw-ver">v1.2.0</span></div>
    </div>
  </div>
</div></body></html>"""


def build_screenshot_3_bilingual() -> str:
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:1280px;height:800px;overflow:hidden;background:#0b0d12;color:#f3ead6;font-family:{FONT_STACK}}}
.stage{{
  width:1280px;height:800px;padding:46px 56px;display:flex;flex-direction:column;gap:30px;
  background:
    radial-gradient(circle at 22% 18%, rgba(200,168,107,.16), transparent 48%),
    radial-gradient(circle at 80% 78%, rgba(200,168,107,.12), transparent 50%),
    linear-gradient(155deg, #131620 0%, #0b0d12 58%, #100e0b 100%);
}}
.hero{{text-align:center}}
.kicker{{
  display:inline-flex;padding:4px 14px;border-radius:999px;
  background:rgba(200,168,107,.14);border:1px solid rgba(200,168,107,.42);
  color:#f0d28b;font-size:12px;font-weight:600;margin-bottom:12px;
}}
.hero h1{{font-size:38px;font-weight:800;color:#f8f0dc}}
.hero p{{font-size:16px;color:#9ea6b8;margin-top:8px}}
.cols{{display:grid;grid-template-columns:1fr 1fr;gap:26px}}
.lang-card{{
  padding:24px 26px;border-radius:14px;background:#161923;border:1px solid #2a3042;
  box-shadow:0 18px 46px rgba(0,0,0,.48);
}}
.lang-card.tw{{border-color:rgba(200,168,107,.48)}}
.lh{{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #262c3a}}
.lh h2{{font-size:22px;font-weight:700;color:#f6ecda}}
.lh span{{padding:3px 10px;border-radius:999px;background:rgba(200,168,107,.14);border:1px solid rgba(200,168,107,.35);color:#f0d28b;font-size:12px}}
table{{width:100%;border-collapse:collapse;font-size:14.5px}}
td{{padding:10px 6px;border-bottom:1px solid rgba(255,255,255,.06)}}
tr:last-child td{{border-bottom:0}}
td.en{{color:#8e97aa;width:48%}}
td.zh{{color:#f0d28b;font-weight:600;text-align:right}}
.features{{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}}
.feat{{padding:18px 20px;border-radius:12px;background:#13161f;border:1px solid #262c3a}}
.feat b{{display:block;font-size:15px;color:#f0d28b;margin-bottom:6px}}
.feat p{{font-size:13px;color:#9ea6b8;line-height:1.55}}
</style></head>
<body><div class="stage">
  <div class="hero">
    <div class="kicker">原生术语 · 双站共享同一语言设置</div>
    <h1>简体中文（国服）与繁體中文（台服）一键切换</h1>
    <p>词库直接对齐 poe2db.tw 与官方市集 API，不是机械字形转换</p>
  </div>
  <div class="cols">
    <div class="lang-card">
      <div class="lh"><h2>简体中文</h2><span>国服术语 · poe2db.tw/cn</span></div>
      <table>
        <tr><td class="en">Cold Resistance</td><td class="zh">冰霜抗性</td></tr>
        <tr><td class="en">Unique</td><td class="zh">暗金</td></tr>
        <tr><td class="en">Corrupted</td><td class="zh">已腐化</td></tr>
        <tr><td class="en">Invoker</td><td class="zh">祈求者</td></tr>
        <tr><td class="en">Impales on Hit</td><td class="zh">击中时穿刺</td></tr>
        <tr><td class="en">Armoured Shield</td><td class="zh">护甲盾牌</td></tr>
      </table>
    </div>
    <div class="lang-card tw">
      <div class="lh"><h2>繁體中文</h2><span>台服術語 · poe2db.tw/tw</span></div>
      <table>
        <tr><td class="en">Cold Resistance</td><td class="zh">冰冷抗性</td></tr>
        <tr><td class="en">Unique</td><td class="zh">傳奇</td></tr>
        <tr><td class="en">Corrupted</td><td class="zh">已汙染</td></tr>
        <tr><td class="en">Invoker</td><td class="zh">祈靈者</td></tr>
        <tr><td class="en">Impales on Hit</td><td class="zh">擊中時穿刺</td></tr>
        <tr><td class="en">Armoured Shield</td><td class="zh">護甲盾牌</td></tr>
      </table>
    </div>
  </div>
  <div class="features">
    <div class="feat"><b>纯本地离线词库</b><p>全部简繁字典随扩展本地打包加载，不依赖外部翻译服务，响应迅速且无延迟。</p></div>
    <div class="feat"><b>最小权限与零采集</b><p>仅申请 storage 与 activeTab 权限，不读取 Cookie、账号或交易私聊记录。</p></div>
    <div class="feat"><b>开源透明 · 持续同步</b><p>代码与隐私政策公开托管于 GitHub，随 PoE2 新赛季同步更新最新词条。</p></div>
  </div>
</div></body></html>"""


def main() -> int:
    if not Path(EDGE_BIN).exists():
        print(f"ERROR: Microsoft Edge not found at {EDGE_BIN}", file=sys.stderr)
        return 1
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Rendering Edge store assets -> {OUT_DIR}")
    render_html(build_logo_300(), OUT_DIR / "store_logo_300x300.png", 300, 300)
    render_html(build_promo_440x280(), OUT_DIR / "promo_small_440x280.png", 440, 280)
    render_html(build_screenshot_1_ninja(), OUT_DIR / "screenshot_1_ninja_1280x800.png", 1280, 800)
    render_html(build_screenshot_2_trade(), OUT_DIR / "screenshot_2_trade_1280x800.png", 1280, 800)
    render_html(build_screenshot_3_bilingual(), OUT_DIR / "screenshot_3_bilingual_1280x800.png", 1280, 800)
    return 0


if __name__ == "__main__":
    sys.exit(main())
