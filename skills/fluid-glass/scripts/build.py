"""Compile structured data, CSV/JSON files, or custom HTML into a standalone fluid-glass page + embed bundle.

Uses only the Python 3.9+ standard library (zero external packages required).
"""
import argparse
import csv
import json
import shutil
from pathlib import Path

from demo_data import FINTECH_KIT, HERO_CARD

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "assets"

PALETTE_BG = {
    "fintech": "#051113",
    "cypher": "#050c16",
    "aurum": "#0e0a09",
    "cobalt": "#e4e1e6",
    "emerald": "#e2e7e5",
    "amber": "#e8e3df",
    "amethyst": "#e5e1ea",
    "obsidian": "#0b0c10",
}


def load_input_file(path: Path):
    """Return (cards_list, custom_html_or_None) from .json, .csv, or .html."""
    ext = path.suffix.lower()
    text = path.read_text(encoding="utf-8")

    if ext in (".html", ".htm"):
        return [], text.strip()

    if ext == ".csv":
        rows = list(csv.DictReader(text.splitlines()))
        cards = []
        for r in rows:
            c = {k.strip(): v.strip() for k, v in r.items() if k and v is not None and v.strip() != ""}
            if "sparkline" in c:
                c["sparkline"] = [float(x) for x in c["sparkline"].replace(";", ",").split(",") if x.strip()]
            if "meter" in c:
                c["meter"] = float(c["meter"])
            for bool_k in ("action", "orbital"):
                if bool_k in c:
                    c[bool_k] = c[bool_k].lower() in ("1", "true", "yes")
            cards.append(c)
        return cards, None

    data = json.loads(text)
    if isinstance(data, list):
        return data, None
    if isinstance(data, dict):
        if "cards" in data and isinstance(data["cards"], list):
            return data["cards"], None
        return [data], None
    raise ValueError(f"Unsupported JSON structure in {path}")


def build_kit_body_html(cards: list, cfg: dict, palette_forced: bool) -> str:
    pal = cfg.get("palette", "fintech")
    is_light = pal in ("cobalt", "emerald", "amber", "amethyst")
    bg_css = cfg.get("background") or (
        PALETTE_BG.get(pal, "#e4e1e6")
        if is_light
        else (
            "radial-gradient(ellipse 38% 52% at 20% 42%, rgba(22, 168, 152, 0.24), transparent 70%), "
            "radial-gradient(ellipse 38% 52% at 50% 44%, rgba(32, 108, 255, 0.20), transparent 70%), "
            "radial-gradient(ellipse 38% 52% at 80% 42%, rgba(224, 118, 34, 0.18), transparent 70%), "
            "#050b0e"
        )
    )

    items = []
    default_fluids = []
    for c in cards:
        card_cfg = dict(cfg)
        if not palette_forced and c.get("palette"):
            card_cfg["palette"] = c["palette"]
        if c.get("fluid"):
            card_cfg["fluid"] = c["fluid"]
        default_fluids.append(card_cfg["fluid"])
        single_payload = json.dumps({"config": card_cfg, "cards": [c]}, ensure_ascii=False).replace("</", "<\\/")
        items.append(
            f'    <fluid-glass kit-card style="--fg-width:340px;--fg-height:504px">'
            f'<script type="application/json">{single_payload}</script></fluid-glass>'
        )

    hud_bg = "rgba(255,255,255,0.72)" if is_light else "rgba(16, 20, 28, 0.80)"
    hud_border = "rgba(255,255,255,0.9)" if is_light else "rgba(255,255,255,0.13)"
    btn_col = "#565864" if is_light else "#9aa4b8"
    act_bg = "#161820" if is_light else "#f2f6fc"
    act_col = "#ffffff" if is_light else "#0e1218"
    defaults_json = json.dumps(default_fluids)

    return f"""<style>
  .fg-kit-shell {{
    min-height: 100vh;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 28px;
    padding: 36px 24px;
    background: {bg_css};
  }}
  .fg-kit-stage {{
    display: flex;
    flex-wrap: wrap;
    gap: 26px;
    align-items: center;
    justify-content: center;
  }}
  .fg-kit-hud {{
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 5px;
    border-radius: 999px;
    background: {hud_bg};
    border: 1px solid {hud_border};
    box-shadow: 0 12px 32px rgba(0,0,0,0.28);
    backdrop-filter: blur(14px);
    z-index: 30;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif;
  }}
  .fg-kit-hud button {{
    appearance: none;
    border: 0;
    background: transparent;
    padding: 6px 13px;
    border-radius: 999px;
    font: inherit;
    font-size: 12.5px;
    font-weight: 500;
    color: {btn_col};
    cursor: pointer;
    transition: background 0.18s ease, color 0.18s ease;
  }}
  .fg-kit-hud button.active {{
    background: {act_bg};
    color: {act_col};
  }}
</style>
<div class="fg-kit-shell">
<main class="fg-kit-stage">
{chr(10).join(items)}
</main>
<nav class="fg-kit-hud" id="kitHud" aria-label="Fluid simulation mode">
  <button type="button" class="active" data-kmode="mixed">Kit Mix</button>
  <button type="button" data-kmode="silk">Silk</button>
  <button type="button" data-kmode="ink">Ink</button>
  <button type="button" data-kmode="wave">Wave</button>
  <button type="button" data-kmode="ferro">Ferro</button>
  <button type="button" data-kmode="caustic">Caustic</button>
</nav>
</div>
<script>
  (function() {{
    const q = new URLSearchParams(location.search);
    const hud = document.getElementById("kitHud");
    if (q.get("ui") === "false" || q.get("ui") === "0") {{
      hud.style.display = "none";
      return;
    }}
    const defaults = {defaults_json};
    const qFluid = q.get("fluid");
    if (qFluid) {{
      hud.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.kmode === qFluid));
    }}
    hud.querySelectorAll("button").forEach(btn => {{
      btn.addEventListener("click", () => {{
        const m = btn.dataset.kmode;
        hud.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === btn));
        document.querySelectorAll("fluid-glass[kit-card]").forEach((el, idx) => {{
          el.setFluid(m === "mixed" ? (defaults[idx] || "silk") : m);
        }});
      }});
    }});
  }})();
</script>"""


def build_example_embed_html(js_name: str, json_name: str, cards: list, custom_html: str | None, cfg: dict, layout: str) -> str:
    fluid = cfg.get("fluid", "silk")
    palette = cfg.get("palette", "fintech")
    bg = cfg.get("background") or PALETTE_BG.get(palette, "#050b0e")

    if custom_html:
        inner = f"""  <fluid-glass fluid="{fluid}" palette="{palette}">\n    {custom_html}\n  </fluid-glass>"""
    elif len(cards) > 1 and layout in ("auto", "kit", "grid"):
        blocks = []
        for idx, c in enumerate(cards):
            single_name = f"card_{idx + 1}.json"
            blocks.append(f'    <fluid-glass src="{single_name}" style="--fg-width:340px;--fg-height:504px"></fluid-glass>')
        inner = '  <div style="display:flex;flex-wrap:wrap;gap:26px;justify-content:center">\n' + "\n".join(blocks) + "\n  </div>"
    else:
        inner = f'  <fluid-glass src="{json_name}" fluid="{fluid}" palette="{palette}"></fluid-glass>'

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>fluid-glass embed example</title>
<script src="{js_name}"></script>
</head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;padding:32px;background:{bg}">
{inner}
</body>
</html>
"""


def main():
    ap = argparse.ArgumentParser(description="Build a standalone fluid-glass HTML page and drop-in web component bundle.")
    ap.add_argument("inputs", nargs="*", help="optional .json, .csv, or .html files")
    ap.add_argument("--demo", action="store_true", help="build the 3-card Fintech Glass Kit (Scheduled Payments, Treasury Yield, Corporate Spend)")
    ap.add_argument("--single", action="store_true", help="with --demo, build only the single Scheduled Payments hero card")
    ap.add_argument("--label", default=None, help="top-left card label")
    ap.add_argument("--badge", default=None, help="top-right frosted glass pill")
    ap.add_argument("--action", action="store_true", help="show top-right circular arrow button")
    ap.add_argument("--value", default=None, help="hero metric value")
    ap.add_argument("--sublabel", default=None, help="sublabel beneath value")
    ap.add_argument("--right-value", default=None, help="upper-right metric")
    ap.add_argument("--right-sublabel", default=None, help="sublabel beneath upper-right metric")
    ap.add_argument("--orbital", action="store_true", help="show central fintech orbital cycle ring")
    ap.add_argument("--bottom-label", default=None, help="bottom-left label over fluid")
    ap.add_argument("--bottom-value", default=None, help="bottom-left metric over fluid")
    ap.add_argument("--bottom-right-label", default=None, help="bottom-right label over fluid")
    ap.add_argument("--bottom-right-value", default=None, help="bottom-right metric over fluid")
    ap.add_argument("--numerals", default="auto", choices=["auto", "dot", "sans"], help="numeral style")
    ap.add_argument("--delta", default=None, help="optional delta badge next to value")
    ap.add_argument("--caption", default=None, help="supporting copy; wrap muted words in {braces}")
    ap.add_argument("--fluid", default="silk", choices=["silk", "ink", "wave", "ferro", "caustic"],
                    help="default bottom GPU fluid simulation")
    ap.add_argument("--palette", default=None,
                    choices=["fintech", "cypher", "aurum", "cobalt", "emerald", "amber", "amethyst", "obsidian"],
                    help="color & frosted glass theme (defaults to card's fintech theme or 'fintech')")
    ap.add_argument("--layout", default="auto", choices=["auto", "kit", "grid", "card"],
                    help="'auto'/'kit'/'grid' shows multi-card kits side-by-side; 'card' shows a single switchable card")
    ap.add_argument("--frost", type=float, default=0.50, help="top frosted data coverage 0.20..0.85")
    ap.add_argument("--blur", type=float, default=1.0, help="progressive optical frost scatter 0..2")
    ap.add_argument("--radius", type=float, default=38.0, help="card corner radius in px")
    ap.add_argument("--background", default=None, help="custom page background #hex or 'transparent'")
    ap.add_argument("--glass-color", default=None, help="custom frosted glass #hex")
    ap.add_argument("--primary-color", default=None, help="custom primary fluid #hex")
    ap.add_argument("--secondary-color", default=None, help="custom highlight fluid #hex")
    ap.add_argument("--accent-color", default=None, help="custom iridescent/lavender fringe #hex")
    ap.add_argument("--config", default=None, help="JSON string of extra viewer settings")
    ap.add_argument("--title", default=None, help="HTML document title")
    ap.add_argument("--out", required=True, help="output standalone .html path")
    ap.add_argument("--embed", required=True, help="output _embed folder path")
    args = ap.parse_args()

    cards = []
    custom_html = None

    for raw in args.inputs:
        p = Path(raw).expanduser()
        loaded_cards, loaded_html = load_input_file(p)
        cards.extend(loaded_cards)
        if loaded_html:
            custom_html = loaded_html

    inline_map = {
        "label": args.label,
        "badge": args.badge,
        "value": args.value,
        "sublabel": args.sublabel,
        "rightValue": args.right_value,
        "rightSublabel": args.right_sublabel,
        "bottomLabel": args.bottom_label,
        "bottomValue": args.bottom_value,
        "bottomRightLabel": args.bottom_right_label,
        "bottomRightValue": args.bottom_right_value,
        "delta": args.delta,
        "caption": args.caption,
    }
    inline_card = {k: v for k, v in inline_map.items() if v is not None}
    if args.action:
        inline_card["action"] = True
    if args.orbital:
        inline_card["orbital"] = True
    if inline_card:
        cards.insert(0, inline_card)

    if not cards and not custom_html:
        cards = [dict(HERO_CARD)] if args.single else [dict(c) for c in FINTECH_KIT]

    palette_forced = args.palette is not None
    effective_palette = args.palette or "fintech"

    cfg = {
        "fluid": args.fluid,
        "palette": effective_palette,
        "numerals": args.numerals,
        "frost": args.frost,
        "blur": args.blur,
        "radius": args.radius,
    }
    if args.background:
        cfg["background"] = args.background
    if args.glass_color:
        cfg["glassColor"] = args.glass_color
    if args.primary_color:
        cfg["primaryColor"] = args.primary_color
    if args.secondary_color:
        cfg["secondaryColor"] = args.secondary_color
    if args.accent_color:
        cfg["accentColor"] = args.accent_color
    if args.config:
        cfg.update(json.loads(args.config))

    payload = {"config": cfg, "cards": cards}
    payload_json = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")

    js_code = (ASSETS / "fluid-glass.js").read_text(encoding="utf-8")
    template = (ASSETS / "viewer_template.html").read_text(encoding="utf-8")

    is_multi_kit = (not custom_html) and len(cards) > 1 and args.layout in ("auto", "kit", "grid")
    title = args.title or ("Fintech Glass Kit" if is_multi_kit else (cards[0].get("label") if cards else "Fluid Glass"))
    bg_var = cfg.get("background") or PALETTE_BG.get(effective_palette, "#050b0e")

    if custom_html:
        body_html = (
            f'<fluid-glass page fluid="{cfg["fluid"]}" palette="{effective_palette}">\n'
            f'  <script type="application/json">{payload_json}</script>\n'
            f'  {custom_html}\n'
            f'</fluid-glass>'
        )
    elif is_multi_kit:
        body_html = build_kit_body_html(cards, cfg, palette_forced)
    else:
        body_html = f'<fluid-glass page><script type="application/json">{payload_json}</script></fluid-glass>'

    html_out = (
        template.replace("__TITLE__", title)
        .replace("#e5e2e7", bg_var)
        .replace("__BODY__", body_html)
        .replace("__JS__", js_code)
    )

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html_out, encoding="utf-8")

    embed_dir = Path(args.embed)
    embed_dir.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ASSETS / "fluid-glass.js", embed_dir / "fluid-glass.js")
    json_name = f"{out_path.stem}.json"
    (embed_dir / json_name).write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    if is_multi_kit:
        for idx, c in enumerate(cards):
            card_cfg = dict(cfg)
            if not palette_forced and c.get("palette"):
                card_cfg["palette"] = c["palette"]
            if c.get("fluid"):
                card_cfg["fluid"] = c["fluid"]
            (embed_dir / f"card_{idx + 1}.json").write_text(
                json.dumps({"config": card_cfg, "cards": [c]}, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
    (embed_dir / "example.html").write_text(
        build_example_embed_html("fluid-glass.js", json_name, cards, custom_html, cfg, args.layout),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
