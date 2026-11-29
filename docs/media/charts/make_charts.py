"""Draws the README charts as static SVGs, a light and a dark copy each: python3 docs/media/charts/make_charts.py
The numbers are the ones published on /how (web/src/copy/how-tests.ts) and in bench/search-eval; change them there first."""
from pathlib import Path
from xml.sax.saxutils import escape as esc

OUT = Path(__file__).resolve().parent.parent
FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
THEMES = {
    'light': dict(card='#f8f5ef', border='#e7e1d6', text='#0b0b0b', text2='#52514e', muted='#7a7873', grid='#e3ded4', s1='#2a78d6', s2='#eb6834'),
    'dark': dict(card='#1a1a19', border='#2e2d2b', text='#f0efec', text2='#c3c2b7', muted='#9a988f', grid='#33322f', s1='#3987e5', s2='#d95926'),
}
W, H = 900, 470
PL, PR, PT, PB = 92, 150, 120, 118   # plot box insets

def card(t, title, sub, foot, body):
    lines = ''.join(f'<text x="44" y="{H - 52 + i * 20}" font-size="13" fill="{t["muted"]}">{esc(f)}</text>' for i, f in enumerate(foot))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{esc(title)}" font-family="{FONT}">'
            f'<rect x="0.5" y="0.5" width="{W - 1}" height="{H - 1}" rx="18" fill="{t["card"]}" stroke="{t["border"]}"/>'
            f'<text x="44" y="56" font-size="24" font-weight="700" fill="{t["text"]}">{esc(title)}</text>'
            f'<text x="44" y="82" font-size="14" fill="{t["text2"]}">{esc(sub)}</text>'
            f'{body}{lines}</svg>')

def axes_y(t, ymax, step, fmt=str, label=''):
    x0, x1 = PL, W - PR
    y0, y1 = H - PB, PT
    out = ''
    v = 0
    while v <= ymax + 1e-9:
        y = y0 - (y0 - y1) * v / ymax
        out += f'<line x1="{x0}" y1="{y:.1f}" x2="{x1}" y2="{y:.1f}" stroke="{t["grid"]}" stroke-width="1"/>'
        out += f'<text x="{x0 - 12}" y="{y + 4:.1f}" font-size="12" text-anchor="end" fill="{t["muted"]}">{fmt(v)}</text>'
        v += step
    if label:
        out += f'<text x="{x0 - 52}" y="{(y0 + y1) / 2:.1f}" font-size="12" fill="{t["muted"]}" text-anchor="middle" transform="rotate(-90 {x0 - 52} {(y0 + y1) / 2:.1f})">{esc(label)}</text>'
    return out

def live_rounds(t):
    right = [5, 20, 23, 20, 24, 25, 22, 25, 23, 24]
    missed = [14, 6, 2, 1, 1, 0, 1, 1, 0, 1]
    n, ymax = len(right), 27
    x0, x1, y0, y1 = PL, W - PR, H - PB, PT
    X = lambda i: x0 + (x1 - x0) * i / (n - 1)
    Y = lambda v: y0 - (y0 - y1) * v / ymax
    body = axes_y(t, ymax, 9, label='answerable questions (of 27)')
    for i in range(n):
        body += f'<text x="{X(i):.1f}" y="{y0 + 20}" font-size="12" text-anchor="middle" fill="{t["muted"]}">{i + 1}</text>'
    body += f'<text x="{(x0 + x1) / 2}" y="{y0 + 42}" font-size="12" text-anchor="middle" fill="{t["muted"]}">round (Nov 21 to Nov 23, 2026)</text>'
    bar = 23
    body += f'<line x1="{x0}" y1="{Y(bar):.1f}" x2="{x1}" y2="{Y(bar):.1f}" stroke="{t["muted"]}" stroke-width="1.5" stroke-dasharray="5 5"/>'
    body += f'<text x="{x0 + 8}" y="{Y(bar) - 8:.1f}" font-size="12" fill="{t["text2"]}">the bar, set before round 1: 23 right</text>'
    for data, col, name in ((right, t['s1'], 'right'), (missed, t['s2'], 'missed')):
        pts = ' '.join(f'{X(i):.1f},{Y(v):.1f}' for i, v in enumerate(data))
        body += f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'
        for i, v in enumerate(data):
            body += f'<circle cx="{X(i):.1f}" cy="{Y(v):.1f}" r="4" fill="{col}" stroke="{t["card"]}" stroke-width="2"/>'
        body += f'<text x="{X(n - 1) + 12:.1f}" y="{Y(data[-1]) + 4:.1f}" font-size="13" font-weight="600" fill="{t["text"]}">{data[-1]} {name}</text>'
    body += f'<text x="{X(0) + 10:.1f}" y="{Y(right[0]) + 4:.1f}" font-size="12" fill="{t["text2"]}">5 right</text>'
    # legend
    body += f'<g font-size="12" fill="{t["text2"]}"><circle cx="{W - 300}" cy="104" r="5" fill="{t["s1"]}"/><text x="{W - 290}" y="108">answered right</text>'
    body += f'<circle cx="{W - 180}" cy="104" r="5" fill="{t["s2"]}"/><text x="{W - 170}" y="108">missed</text></g>'
    return card(t, 'From 5 to 24 right answers in three days',
                'Live rounds on one real Gmail mailbox, asked through the relay. Counts only: the mail itself stays private.',
                ['Two blind sets, written before any result was seen, scored 11 of 12 each in round 10.',
                 'Wrong answers, made-up answers and declines per round: sieve.manideep.info/how#tests'], body)

def search(t):
    rows = [('Meaning and keywords', 66, 90), ('+ the reranker', 74, 91), ('+ search words from Gemini Nano', 81, 93), ('Both, as Sieve runs', 75, 96)]
    x0, x1 = 300, W - 110
    top, rowh = 124, 57
    X = lambda v: x0 + (x1 - x0) * v / 100
    body = ''
    for v in (0, 25, 50, 75, 100):
        body += f'<line x1="{X(v):.1f}" y1="{top - 10}" x2="{X(v):.1f}" y2="{top + rowh * len(rows)}" stroke="{t["grid"]}"/>'
        body += f'<text x="{X(v):.1f}" y="{top + rowh * len(rows) + 18}" font-size="12" text-anchor="middle" fill="{t["muted"]}">{v}</text>'
    body += f'<text x="{(x0 + x1) / 2}" y="{top + rowh * len(rows) + 38}" font-size="12" text-anchor="middle" fill="{t["muted"]}">questions out of 100</text>'
    for i, (name, first, five) in enumerate(rows):
        y = top + i * rowh
        weight = '700' if i == len(rows) - 1 else '400'
        body += f'<text x="{x0 - 16}" y="{y + 24}" font-size="13" font-weight="{weight}" text-anchor="end" fill="{t["text"]}">{esc(name)}</text>'
        for j, (v, col) in enumerate(((five, t['s1']), (first, t['s2']))):
            yy = y + j * 20
            body += f'<rect x="{x0}" y="{yy}" width="{X(v) - x0:.1f}" height="16" rx="4" fill="{col}"/>'
            body += f'<text x="{X(v) + 8:.1f}" y="{yy + 13}" font-size="12" fill="{t["text"]}">{v}</text>'
    body += f'<g font-size="12" fill="{t["text2"]}"><rect x="{W - 330}" y="97" width="12" height="12" rx="3" fill="{t["s1"]}"/><text x="{W - 312}" y="108">right item in the best five</text>'
    body += f'<rect x="{W - 150}" y="97" width="12" height="12" rx="3" fill="{t["s2"]}"/><text x="{W - 132}" y="108">right item first</text></g>'
    return card(t, "The right email reaches Gemini Nano's shortlist 96 times in 100",
                '68 questions, each with one right item hidden among 2,020 (46 samples and 1,974 unrelated public emails).',
                ['Sieve hands Nano the best five. Tuned on these same questions, so new questions score lower.',
                 'Run it yourself: npm run eval:search (bench/search-eval).'], body)

def prompt_speed(t):
    pts = [(3500, 2.5), (6000, 4), (9000, 23)]
    x0, x1, y0, y1 = PL, W - PR, H - PB, PT
    X = lambda c: x0 + (x1 - x0) * (c - 2000) / 8000
    Y = lambda s: y0 - (y0 - y1) * s / 25
    body = axes_y(t, 25, 5, label='seconds for one prompt')
    for c in (2000, 4000, 6000, 8000, 10000):
        body += f'<text x="{X(c):.1f}" y="{y0 + 20}" font-size="12" text-anchor="middle" fill="{t["muted"]}">{c:,}</text>'
    body += f'<text x="{(x0 + x1) / 2}" y="{y0 + 42}" font-size="12" text-anchor="middle" fill="{t["muted"]}">characters in the prompt</text>'
    body += f'<line x1="{X(6000):.1f}" y1="{y1 - 6}" x2="{X(6000):.1f}" y2="{y0}" stroke="{t["muted"]}" stroke-width="1.5" stroke-dasharray="5 5"/>'
    body += f'<text x="{X(6000) - 8:.1f}" y="{y1 + 8}" font-size="12" text-anchor="end" fill="{t["text2"]}">Sieve keeps its prompt about here</text>'
    line = ' '.join(f'{X(c):.1f},{Y(s):.1f}' for c, s in pts)
    body += f'<polyline points="{line}" fill="none" stroke="{t["s1"]}" stroke-width="2.5" stroke-linejoin="round"/>'
    for c, s in pts:
        body += f'<circle cx="{X(c):.1f}" cy="{Y(s):.1f}" r="5" fill="{t["s1"]}" stroke="{t["card"]}" stroke-width="2"/>'
        dy = 22 if c == 6000 else -10
        body += f'<text x="{X(c) + 10:.1f}" y="{Y(s) + dy:.1f}" font-size="13" font-weight="600" fill="{t["text"]}">{s:g} s</text>'
    return card(t, 'Past 6,000 characters, Gemini Nano slows down fast',
                'One prompt to Gemini Nano in Chrome on a MacBook (M2, 16 GB), built by the app\'s own code. Nov 21, 2026.',
                ['Also measured: Nano picks the right one of five lookalike items 19 times in 20, and 16 in 20 with seven.',
                 'So Sieve reads the best five, newest first for "the latest" questions.'], body)

for name, fn in (('chart-live-rounds', live_rounds), ('chart-search', search), ('chart-prompt-speed', prompt_speed)):
    for theme, t in THEMES.items():
        (OUT / f'{name}{"-dark" if theme == "dark" else ""}.svg').write_text(fn(t))
print('wrote', sorted(p.name for p in OUT.glob('chart-*.svg')))
