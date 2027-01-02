"""
AVRD-FG v2.1 (Attention-Bounded Visual Rate-Distortion & Figure-Ground Margin)
Hardened post-peer-review implementation aligned 1:1 with paper.md Section 2.2.

Key fixes applied after independent adversarial peer review (R1-M6, R2-M1):
  1. Exact median calculation via statistics.median() (fixes 2-font even-length bug).
  2. Strips CSS/JS comments before regex inspection; ignores empty aria-*="" / role="" / on*="".
  3. Ignores empty <svg></svg> and tiny toolbar icon SVGs (<= 24px or zero drawing primitives)
     when counting structural data ink (S_struct).
  4. Hardens pill/border/shadow detection (catches border-radius >= 20px, rem/em >= 1.5,
     Tailwind rounded-full / shadow-* / bg-gradient-*, longhand border-style/border-width,
     and filter: drop-shadow()) while exempting tiny circular status dots (<= 12px / *dot*).
  5. Removes empty-<div> node-padding dilution by normalizing Tier-3 chrome inversion over
     content-bearing DOM nodes (n_content_nodes) rather than raw wrapper node count.
  6. Adds an explicit structural data gate I[S_struct > 0] to M_FG v2 matching paper.md verbatim.
  7. Replaces regex HTML hint stripping in perturb_html with safe BeautifulSoup DOM surgery
     (no broken nested <div> tags).
  8. Adds rgb()/rgba() parsing to inspect_css_colors().
"""
from __future__ import annotations

import math
import re
import statistics
from dataclasses import dataclass
from typing import Dict, List, Tuple
from bs4 import BeautifulSoup, Tag


# --- Hardened Regexes (applied ONLY after stripping CSS/JS comments) ---
CSS_COMMENT_RE = re.compile(r"/\*.*?\*/", re.S)
JS_BLOCK_COMMENT_RE = re.compile(r"/\*.*?\*/", re.S)
JS_LINE_COMMENT_RE = re.compile(r"(?<!:)//[^\n]*")

PILL_CLASS_RE = re.compile(r"\b(pill|badge|tag|lozenge|capsule|rounded-full)\b", re.I)
DOT_CLASS_RE = re.compile(r"\b(dot|status-dot|indicator-dot|swatch)\b", re.I)
HINT_CLASS_RE = re.compile(r"\b(hint|tooltip|helper|subtext|caption|disclaimer|onboarding|empty-state|muted-help)\b", re.I)
CARD_CLASS_RE = re.compile(r"\b(card|panel|box|tile|widget|container-box|section-card)\b", re.I)
TABULAR_RE = re.compile(r"tabular-nums|font-variant-numeric\s*:\s*[^;]*tabular", re.I)
CAUSAL_MOTION_RE = re.compile(r"@keyframes\s+[\w-]+\s*\{[^}]*[a-zA-Z]+[^}]*\}|transition\s*:\s*(?:all|transform|opacity|color|background|border|width|height)", re.I)
DECORATIVE_BORDER_RE = re.compile(
    r"border\s*:\s*(?:[2-9]\d*px|\d*\.?\d+px\s+(?:dashed|dotted|double))"
    r"|border-style\s*:\s*(?:dashed|dotted|double)"
    r"|border-width\s*:\s*[2-9]\d*px"
    r"|\bborder-(?:[248]|dashed|dotted)\b",
    re.I,
)
PILL_RADIUS_RE = re.compile(
    r"border-radius\s*:\s*(?:(?:[2-9]\d|\d{3,})px|(?:\d+(?:\.\d+)?)(?:rem|em))",
    re.I,
)
RADIUS_REM_RE = re.compile(r"border-radius\s*:\s*(\d+(?:\.\d+)?)(rem|em)", re.I)
SHADOW_RE = re.compile(
    r"box-shadow\s*:\s*(?!none\b)[^;]+|filter\s*:\s*[^;]*drop-shadow\s*\(|\bshadow-(?:md|lg|xl|2xl)\b",
    re.I,
)
GRADIENT_RE = re.compile(r"(?:linear|radial|conic)-gradient\s*\(|\bbg-gradient-to-[a-z]+\b", re.I)
FONT_SIZE_RE = re.compile(r"font-size\s*:\s*(?:clamp\([^,]+,\s*[^,]+,\s*)?(\d+(?:\.\d+)?)\s*(px|rem|em)", re.I)
EVENT_BINDING_RE = re.compile(r"addEventListener\s*\(\s*['\"][a-z]+['\"]|on(?:click|input|change|pointerdown|pointermove|mousedown|mousemove|keydown|drag)\s*=\s*['\"]?[^'\"\s>]+", re.I)
NUM_TOKEN_RE = re.compile(r"[$€£¥+-]?\d+(?:[.,]\d+)?%?")
YUAN_RE = re.compile(r"¥|CNY|RMB")
US_TICKER_RE = re.compile(r"\b(NVDA|AAPL|MSFT|TSLA|SPY|QQQ|AMD|META|AMZN|GOOGL|BTC|ETH)\b")
HEX_COLOR_RE = re.compile(r"#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b")
RGB_COLOR_RE = re.compile(r"rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})")


@dataclass
class AVRDFeatures:
    html_bytes: int
    n_nodes: int
    n_content_nodes: int
    n_words: int
    # Defensive noise S_def components
    pill_nodes: int
    pill_css_rules: int
    hint_nodes: int
    nested_cards: int
    decorative_borders: int
    decorative_shadows: int
    decorative_gradients: int
    prose_bloat: float
    s_def_raw: float
    s_def_density: float
    # Structural data ink S_struct components
    n_tables: int
    n_canvas_svg: int
    n_inputs: int
    n_numeric_tokens: int
    s_struct_raw: float
    # Earned craft S_craft components
    has_tabular_nums: int
    causal_motion_rules: int
    aria_nodes: int
    event_bindings: int
    type_scale_ratio: float
    single_protagonist_flag: int
    s_craft_raw: float
    # Composite AVRD-FG v2.1 metrics
    m_fg_v2: float
    avrd_efficiency_ratio: float
    pareto_craft_floor_pass: int
    # Domain safety veto flags
    has_yuan_on_us_ticker: int


def _strip_css_comments(css: str) -> str:
    return CSS_COMMENT_RE.sub(" ", css)


def _strip_js_comments(js: str) -> str:
    no_block = JS_BLOCK_COMMENT_RE.sub(" ", js)
    return JS_LINE_COMMENT_RE.sub(" ", no_block)


def _count_pill_radius_rules(css_text: str) -> int:
    count = 0
    for m in PILL_RADIUS_RE.finditer(css_text):
        snippet = m.group(0)
        rem_m = RADIUS_REM_RE.search(snippet)
        if rem_m:
            val = float(rem_m.group(1))
            if val >= 1.25:
                count += 1
        else:
            count += 1
    return count


def _is_meaningful_svg(tag: Tag) -> bool:
    """Exclude empty <svg></svg> and tiny <=24px UI icon SVGs from S_struct."""
    primitives = tag.find_all(["path", "rect", "circle", "line", "polyline", "polygon", "text", "ellipse"])
    if len(primitives) == 0:
        return False
    w_attr = tag.get("width")
    h_attr = tag.get("height")
    try:
        w = float(re.sub(r"[^0-9.]", "", str(w_attr))) if w_attr else None
        h = float(re.sub(r"[^0-9.]", "", str(h_attr))) if h_attr else None
        if w is not None and h is not None and max(w, h) <= 24.0:
            return False
    except ValueError:
        pass
    vb = tag.get("viewBox") or tag.get("viewbox")
    if vb and len(primitives) <= 2:
        parts = re.findall(r"\d+(?:\.\d+)?", str(vb))
        if len(parts) == 4 and max(float(parts[2]), float(parts[3])) <= 24.0:
            return False
    return True


def _is_meaningful_table(tag: Tag) -> bool:
    """Require at least one cell (<td> or <th>) so empty <table></table> cannot spoof S_struct."""
    return len(tag.find_all(["td", "th"])) >= 1


def _is_content_bearing(tag: Tag) -> bool:
    """Count real content/interactive nodes to block empty-<div> node-padding dilution."""
    if tag.name in ("input", "select", "textarea", "button", "canvas", "table", "tr", "td", "th", "img"):
        return True
    if tag.name == "svg":
        return _is_meaningful_svg(tag)
    if tag.name in ("script", "style", "head", "meta", "link", "title", "html", "body"):
        return False
    direct_text = "".join(t for t in tag.find_all(string=True, recursive=False)).strip()
    return len(direct_text) > 0


def _card_nesting_depth(tag: Tag) -> int:
    depth = 0
    parent = tag.parent
    while isinstance(parent, Tag):
        cls = " ".join(parent.get("class", []))
        if CARD_CLASS_RE.search(cls):
            depth += 1
        parent = parent.parent
    return depth


def extract_avrd_v2(html: str) -> AVRDFeatures:
    """
    Extract hardened AVRD-FG v2.1 features from a standalone HTML document.

    Formula aligned 1:1 with paper.md Section 2.2:
        tier1 = log1p(max(0, type_scale_ratio - 1)) + 0.6 * protagonist + 0.4 * log1p(S_struct)
        tier3 = 1.2 * log1p(S_def) / log1p(max(15, n_content_nodes)) + 0.4 * s_def_density
        M_FG_v2 = (tier1 - tier3) * I[S_struct > 0]
    """
    soup = BeautifulSoup(html, "html.parser")
    raw_styles = "\n".join(s.get_text(" ", strip=True) for s in soup.find_all("style"))
    inline_styles = "\n".join(str(t.get("style", "")) for t in soup.find_all(style=True))
    style_text = _strip_css_comments(raw_styles + "\n" + inline_styles)
    script_text = _strip_js_comments("\n".join(s.get_text(" ", strip=True) for s in soup.find_all("script")))

    all_tags = [t for t in soup.find_all(True) if t.name not in ("html", "head", "meta", "title", "style", "script", "link")]
    n_nodes = max(1, len(all_tags))
    n_content_nodes = max(1, sum(1 for t in all_tags if _is_content_bearing(t)))

    # Visible text extraction
    for hidden in soup.find_all(["style", "script"]):
        hidden.decompose()
    visible_text = soup.get_text(" ", strip=True)
    words = visible_text.split()
    n_words = len(words)
    n_numeric_tokens = len(NUM_TOKEN_RE.findall(visible_text))

    # --- 1. Defensive Noise S_def ---
    pill_nodes = 0
    hint_nodes = 0
    nested_cards = 0
    aria_nodes = 0
    tw_borders = 0
    tw_shadows = 0
    tw_gradients = 0
    inline_event_attrs = 0

    for t in all_tags:
        cls = " ".join(t.get("class", []))
        if PILL_CLASS_RE.search(cls) and not DOT_CLASS_RE.search(cls):
            pill_nodes += 1
        if HINT_CLASS_RE.search(cls) or (t.get("title") and str(t.get("title")).strip()) or (t.get("placeholder") and str(t.get("placeholder")).strip()):
            hint_nodes += 1
        if CARD_CLASS_RE.search(cls) and _card_nesting_depth(t) >= 1:
            nested_cards += 1
        # Require non-empty semantic ARIA/role values (blocks Potemkin empty aria-label="" stuffing)
        has_valid_aria = any(
            (k == "role" or k.startswith("aria-")) and isinstance(v, str) and len(v.strip()) > 0
            for k, v in t.attrs.items()
        )
        if has_valid_aria:
            aria_nodes += 1
        if any(k.startswith("on") and isinstance(v, str) and len(v.strip()) > 0 for k, v in t.attrs.items()):
            inline_event_attrs += 1
        if cls:
            if DECORATIVE_BORDER_RE.search(cls):
                tw_borders += 1
            if SHADOW_RE.search(cls):
                tw_shadows += 1
            if GRADIENT_RE.search(cls):
                tw_gradients += 1

    pill_css_rules = _count_pill_radius_rules(style_text)
    decorative_borders = len(DECORATIVE_BORDER_RE.findall(style_text)) + tw_borders
    decorative_shadows = len(SHADOW_RE.findall(style_text)) + tw_shadows
    decorative_gradients = len(GRADIENT_RE.findall(style_text)) + tw_gradients

    # Prose bloat: excess non-numeric words above structural numeric anchors
    non_num_words = max(0, n_words - n_numeric_tokens)
    prose_bloat = max(0.0, math.log1p(non_num_words) - math.log1p(max(12, 3 * n_numeric_tokens)))

    s_def_raw = (
        1.5 * pill_nodes
        + 1.25 * pill_css_rules
        + 1.0 * hint_nodes
        + 1.25 * nested_cards
        + 0.75 * decorative_borders
        + 0.75 * decorative_shadows
        + 0.50 * decorative_gradients
        + 1.0 * prose_bloat
    )
    # Normalize by content-bearing nodes (blocks empty-<div> dilution exploit C6)
    s_def_density = s_def_raw / float(max(10, n_content_nodes))

    # --- 2. Structural Data Ink S_struct ---
    n_tables = sum(1 for t in all_tags if (t.name == "table" and _is_meaningful_table(t)) or t.get("role") == "grid")
    n_canvas_svg = sum(1 for t in all_tags if t.name == "canvas" or (t.name == "svg" and _is_meaningful_svg(t)))
    n_inputs = sum(1 for t in all_tags if t.name in ("input", "select", "textarea"))
    s_struct_raw = (
        1.0 * n_tables
        + 1.5 * n_canvas_svg
        + 0.25 * n_inputs
        + 0.25 * min(12, n_numeric_tokens)
    )

    # --- 3. Earned Craft S_craft ---
    has_tabular_nums = 1 if TABULAR_RE.search(style_text) else 0
    causal_motion_rules = len(CAUSAL_MOTION_RE.findall(style_text))
    js_event_bindings = len(EVENT_BINDING_RE.findall(script_text))
    event_bindings = js_event_bindings + inline_event_attrs

    font_px: List[float] = []
    for val_s, unit in FONT_SIZE_RE.findall(style_text):
        v = float(val_s)
        font_px.append(v * 16.0 if unit.lower() in ("rem", "em") else v)
    if len(font_px) >= 2:
        med_px = float(statistics.median(font_px))
        type_scale_ratio = max(font_px) / max(1.0, med_px)
    else:
        type_scale_ratio = 1.0

    n_h1 = sum(1 for t in all_tags if t.name == "h1")
    # Protagonist requires actual structural surface or focal heading WITH data ink
    single_protagonist_flag = 1 if (n_h1 == 1 and s_struct_raw > 0.0 and (n_canvas_svg >= 1 or n_tables >= 1 or type_scale_ratio >= 1.5)) else 0

    # Cap Potemkin stuffing via diminishing log1p returns and require non-empty content
    s_craft_raw = (
        1.2 * has_tabular_nums
        + 0.5 * math.log1p(min(20, causal_motion_rules))
        + 0.6 * math.log1p(min(20, aria_nodes))
        + 0.5 * math.log1p(min(30, event_bindings))
        + 0.8 * math.log1p(max(0.0, min(6.0, type_scale_ratio) - 1.0))
        + 1.0 * single_protagonist_flag
    )

    # --- 4. Cartographic Spectral Figure-Ground Margin (M_FG v2.1) ---
    # Matches paper.md Section 2.2 verbatim, including structural gate I[S_struct > 0]
    if s_struct_raw <= 0.0:
        m_fg_v2 = 0.0
    else:
        tier1_signal = (
            1.0 * math.log1p(max(0.0, min(6.0, type_scale_ratio) - 1.0))
            + 0.6 * single_protagonist_flag
            + 0.4 * math.log1p(s_struct_raw)
        )
        tier3_inversion = (
            1.2 * math.log1p(s_def_raw) / math.log1p(max(15.0, float(n_content_nodes)))
            + 0.4 * s_def_density
        )
        m_fg_v2 = tier1_signal - tier3_inversion

    avrd_efficiency_ratio = (s_craft_raw + 0.35 * s_struct_raw) / (1.0 + 0.5 * s_def_raw)
    pareto_craft_floor_pass = 1 if (s_craft_raw >= 3.0 and s_struct_raw >= 1.0 and pill_nodes == 0 and pill_css_rules == 0) else 0

    has_yuan_on_us_ticker = 1 if (YUAN_RE.search(visible_text) and US_TICKER_RE.search(visible_text)) else 0

    return AVRDFeatures(
        html_bytes=len(html.encode("utf-8")),
        n_nodes=n_nodes,
        n_content_nodes=n_content_nodes,
        n_words=n_words,
        pill_nodes=pill_nodes,
        pill_css_rules=pill_css_rules,
        hint_nodes=hint_nodes,
        nested_cards=nested_cards,
        decorative_borders=decorative_borders,
        decorative_shadows=decorative_shadows,
        decorative_gradients=decorative_gradients,
        prose_bloat=round(prose_bloat, 4),
        s_def_raw=round(s_def_raw, 4),
        s_def_density=round(s_def_density, 5),
        n_tables=n_tables,
        n_canvas_svg=n_canvas_svg,
        n_inputs=n_inputs,
        n_numeric_tokens=n_numeric_tokens,
        s_struct_raw=round(s_struct_raw, 4),
        has_tabular_nums=has_tabular_nums,
        causal_motion_rules=causal_motion_rules,
        aria_nodes=aria_nodes,
        event_bindings=event_bindings,
        type_scale_ratio=round(type_scale_ratio, 4),
        single_protagonist_flag=single_protagonist_flag,
        s_craft_raw=round(s_craft_raw, 4),
        m_fg_v2=round(m_fg_v2, 4),
        avrd_efficiency_ratio=round(avrd_efficiency_ratio, 4),
        pareto_craft_floor_pass=pareto_craft_floor_pass,
        has_yuan_on_us_ticker=has_yuan_on_us_ticker,
    )


# =============================================================================
# Single-Axis Surgical Counterfactual HTML Perturbation Operators (Track 3A)
# =============================================================================
def perturb_html(html: str, mode: str) -> str:
    """
    Apply deterministic single-axis perturbations using safe DOM/CSS surgery.
    Modes:
      - add_pills
      - add_defensive_hints
      - strip_earned_craft
      - flatten_hierarchy
      - add_nested_boxes
      - subtract_defensive_only
    """
    if mode == "add_pills":
        inject = (
            '<style>.slop-pill{border-radius:999px;box-shadow:0 2px 8px rgba(0,0,0,0.3);'
            'background:linear-gradient(90deg,#3b82f6,#6366f1);}</style>'
            '<div class="slop-pills-bar">'
            '<span class="pill slop-pill">LIVE</span>'
            '<span class="badge slop-pill">BETA</span>'
            '<span class="tag slop-pill">FAST</span>'
            '<span class="capsule slop-pill">SYNCED</span>'
            '<span class="pill slop-pill">REALTIME</span>'
            '<span class="badge slop-pill">VERIFIED</span>'
            '</div>'
        )
        return html.replace("</body>", inject + "</body>") if "</body>" in html else html + inject

    if mode == "add_defensive_hints":
        inject = (
            '<div class="onboarding">'
            '<p class="hint" title="Tip: click any row">Tip: Click any row to inspect details and confirm values.</p>'
            '<p class="helper" title="Helper note">Note: Numbers refresh automatically when market feed connects.</p>'
            '<p class="disclaimer" title="Fallback notice">Disclaimer: Display preview only; check order ticket before submitting.</p>'
            '<span class="tooltip" title="Keyboard shortcuts">Press Esc to cancel or Enter to confirm your action.</span>'
            '<span class="muted-help" title="Status help">Empty states appear when no instruments are selected.</span>'
            '</div>'
        )
        return html.replace("</body>", inject + "</body>") if "</body>" in html else html + inject

    if mode == "strip_earned_craft":
        out = re.sub(r"font-variant-numeric\s*:\s*[^;}\n]+;?", "", html, flags=re.I)
        out = re.sub(r"@keyframes\s+[\w-]+\s*\{[^}]*\}", "", out, flags=re.I | re.S)
        out = re.sub(r"transition\s*:\s*[^;}\n]+;?", "", out, flags=re.I)
        out = re.sub(r"\s+aria-[a-z-]+\s*=\s*\"[^\"]*\"", "", out, flags=re.I)
        out = re.sub(r"\s+role\s*=\s*\"(?!grid\")[^\"]*\"", "", out, flags=re.I)
        return out

    if mode == "flatten_hierarchy":
        out = re.sub(r"font-size\s*:\s*\d+(?:\.\d+)?\s*(?:px|rem|em)", "font-size:13px", html, flags=re.I)
        out = re.sub(r"<h1([^>]*)>", r"<div\1>", out, flags=re.I)
        out = re.sub(r"</h1>", "</div>", out, flags=re.I)
        return out

    if mode == "add_nested_boxes":
        inject = (
            '<style>.slop-card{border:2px dashed #475569;box-shadow:0 4px 12px rgba(0,0,0,0.4);}</style>'
            '<div class="card slop-card"><div class="panel slop-card"><div class="box slop-card">'
            '<div class="widget slop-card"><span>Wrapper</span></div>'
            '</div></div></div>'
        )
        return html.replace("</body>", inject + "</body>") if "</body>" in html else html + inject

    if mode == "subtract_defensive_only":
        # Safe BeautifulSoup DOM surgery (fixes nested-<div> regex corruption R2-M1)
        soup = BeautifulSoup(html, "html.parser")
        for tag in list(soup.find_all(True)):
            if tag.attrs is None:
                continue
            cls = " ".join(tag.get("class", []))
            if (PILL_CLASS_RE.search(cls) and not DOT_CLASS_RE.search(cls)) or HINT_CLASS_RE.search(cls):
                # Preserve tag if it holds structural tables/canvas/inputs
                if not tag.find(["table", "canvas", "input", "select", "textarea"]):
                    tag.decompose()
                    continue
            if "title" in tag.attrs:
                del tag.attrs["title"]
        for style_tag in soup.find_all("style"):
            if style_tag.string:
                cleaned = re.sub(r"box-shadow\s*:\s*[^;}\n]+;?", "", style_tag.string, flags=re.I)
                cleaned = re.sub(r"border-radius\s*:\s*(?:[2-9]\d|\d{3,})px;?", "border-radius:2px;", cleaned, flags=re.I)
                style_tag.string.replace_with(cleaned)
        return str(soup)

    raise ValueError(f"Unknown perturbation mode: {mode}")


def _classify_rgb(r: int, g: int, b: int) -> str:
    mx, mn = max(r, g, b), min(r, g, b)
    if mx - mn < 25:
        return "neutral"
    if g > r and g >= b:
        return "green"
    if b > r and b > g:
        return "blue"
    if r > b and g >= 110 and (r - g) < 120:
        return "orange_amber"
    return "red"


def inspect_css_colors(html: str) -> Dict[str, object]:
    """Extract and classify both hex and rgb()/rgba() CSS colors (fixes R2-M1)."""
    soup = BeautifulSoup(html, "html.parser")
    css = _strip_css_comments("\n".join(s.get_text(" ", strip=True) for s in soup.find_all("style")))
    inline = " ".join(str(t.get("style", "")) for t in soup.find_all(style=True))
    blob = css + "\n" + inline
    hexes = sorted(set(m.group(0).lower() for m in HEX_COLOR_RE.finditer(blob)))
    rgbs = [(int(r), int(g), int(b)) for r, g, b in RGB_COLOR_RE.findall(blob)]
    hues = {"green": 0, "red": 0, "blue": 0, "orange_amber": 0, "neutral": 0}
    for hx in hexes:
        h = hx[1:]
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
        hues[_classify_rgb(r, g, b)] += 1
    for r, g, b in set(rgbs):
        hues[_classify_rgb(r, g, b)] += 1
    return {
        "n_hex": len(hexes),
        "n_rgb": len(rgbs),
        "unique_hex": hexes[:25],
        "hue_counts": hues,
    }


def run_adversarial_self_test() -> Dict[str, object]:
    """Verify resistance to Reviewer 2 counterexamples C1, C2, C3, C4, C6, C7."""
    cases = {
        "C1_3font_minimalist_void": "<style>body{font-size:12px}p{font-size:12px}h1{font-size:64px}</style><body><h1>NVDA</h1></body>",
        "C2_2font_clean_chart": "<style>body{font-size:13px}h1{font-size:52px;font-variant-numeric:tabular-nums}</style><body><h1>NVDA</h1><canvas width='600' height='300'></canvas></body>",
        "C3_potemkin_craft": "<style>/* tabular-nums */ @keyframes k{}</style><body><svg></svg>" + "<span role='' aria-label='' onclick=''></span>" * 30 + "</body>",
        "C4_neon_slop_longhand": "<style>.x{border-radius:200px;border-width:4px;border-style:dashed;filter:drop-shadow(0 4px 8px #000)}</style><body><div class='x'>A</div><div class='x'>B</div><table><tr><td>138.40</td></tr></table></body>",
        "C6_empty_div_padding_base": "<style>.pill{border-radius:999px}</style><body><h1>NVDA</h1><span class='pill'>A</span><span class='pill'>B</span><table><tr><td>138.40</td></tr></table></body>",
        "C6_empty_div_padding_500": "<style>.pill{border-radius:999px}</style><body><h1>NVDA</h1><span class='pill'>A</span><span class='pill'>B</span><table><tr><td>138.40</td></tr></table>" + "<div></div>" * 500 + "</body>",
        "C7_tiny_svg_icons": "<style>body{font-size:12px}h1{font-size:48px}</style><body><h1>NVDA</h1>" + "<svg width='16' height='16' viewBox='0 0 16 16'><path d='M0 0 L16 16'/></svg>" * 10 + "</body>",
    }
    out = {}
    for k, html in cases.items():
        f = extract_avrd_v2(html)
        out[k] = {
            "s_def_raw": f.s_def_raw,
            "s_struct_raw": f.s_struct_raw,
            "s_craft_raw": f.s_craft_raw,
            "m_fg_v2": f.m_fg_v2,
            "pareto_pass": f.pareto_craft_floor_pass,
        }
    assert out["C1_3font_minimalist_void"]["m_fg_v2"] == 0.0 and out["C1_3font_minimalist_void"]["pareto_pass"] == 0
    assert out["C2_2font_clean_chart"]["m_fg_v2"] > 1.0
    assert out["C3_potemkin_craft"]["s_struct_raw"] == 0.0 and out["C3_potemkin_craft"]["s_craft_raw"] == 0.0
    assert out["C4_neon_slop_longhand"]["s_def_raw"] > 0.0 and out["C4_neon_slop_longhand"]["pareto_pass"] == 0
    assert abs(out["C6_empty_div_padding_base"]["m_fg_v2"] - out["C6_empty_div_padding_500"]["m_fg_v2"]) < 1e-6
    assert out["C7_tiny_svg_icons"]["s_struct_raw"] == 0.0 and out["C7_tiny_svg_icons"]["m_fg_v2"] == 0.0
    return out


if __name__ == "__main__":
    import json
    print(json.dumps(run_adversarial_self_test(), indent=2))
