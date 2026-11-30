"""Draws the README's animated SVGs, a light and a dark copy each: python3 docs/media/visuals/make_visuals.py
The numbers are the ones published on /how (web/src/copy/how-tests.ts) and by bench/search-eval; change them there first.
Animations are CSS inside each SVG, which GitHub plays in a README image."""
import sys
from pathlib import Path
from xml.sax.saxutils import escape as esc
OUT = Path(__file__).resolve().parent.parent
SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
THEMES = {
    'dark': dict(BG='#000000', CARD='#0b0b0f', LINE='rgba(255,255,255,0.12)', TX='#ffffff', TX2='rgba(255,255,255,0.72)', MUTE='rgba(255,255,255,0.45)',
                 BLUE='#3987e5', BLUE2='#1f4f99', ORANGE='#d95926', RED='#e66767', GRAY='rgba(255,255,255,0.22)', GREEN='#81c995', ACCENT='#8ab4f8',
                 GLOW='#2a4a9a', GLOWOP='0.55', GLOWEND='#000000', DOT='rgba(255,255,255,0.07)', TRACK='rgba(255,255,255,.06)', FAST='rgba(255,255,255,.35)', AIBG='#3987e5', MESH='#8ab4f8'),
    'light': dict(BG='#ffffff', CARD='#ffffff', LINE='#d0d7de', TX='#1f2328', TX2='#4b535d', MUTE='#6e7781',
                  BLUE='#2a78d6', BLUE2='#a9c8f0', ORANGE='#eb6834', RED='#e34948', GRAY='#9aa4ae', GREEN='#1a7f37', ACCENT='#2a78d6',
                  GLOW='#dbe8fd', GLOWOP='0.85', GLOWEND='#ffffff', DOT='rgba(31,35,40,0.07)', TRACK='#eef1f4', FAST='#9aa4ae', AIBG='#2a78d6', MESH='#2a78d6'),
}
def use(theme):
    globals().update(THEMES[theme])
use('dark')

def frame(w, h, inner, style=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="{SANS}">'
            f'<defs><radialGradient id="glow" cx="35%" cy="40%" r="70%"><stop offset="0" stop-color="{GLOW}" stop-opacity="{GLOWOP}"/><stop offset="1" stop-color="{GLOWEND}" stop-opacity="0"/></radialGradient>'
            f'<pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="{DOT}"/></pattern></defs>'
            f'<style>{style}</style>'
            f'<rect width="{w}" height="{h}" rx="20" fill="{BG}"/><rect width="{w}" height="{h}" rx="20" fill="url(#glow)"/><rect width="{w}" height="{h}" rx="20" fill="url(#dots)"/>'
            f'<rect x="0.5" y="0.5" width="{w-1}" height="{h-1}" rx="20" fill="none" stroke="{LINE}"/>{inner}</svg>')

def label(x, y, t, size=11, fill=None, anchor='start', mono=True, weight=400):
    fill = fill or MUTE
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}" font-family="{MONO if mono else SANS}" letter-spacing="{0.08 if mono else 0}em">{esc(t)}</text>'

# 1. The sieve explainer ------------------------------------------------------------------------------------------
def sieve():
    W, H = 900, 380
    mails = [('Kestrelmoor Bank', 'Your November statement is ready'), ('Parcelmoor Delivery', 'Delivery attempt failed'),
             ('Corvane Medical', 'Dr. Patel sent you a message'), ('Dana Whitfield', 'Re: Your security deposit'),
             ('Tensorfield Digest', 'This week in AI: 5 papers'), ('Crestmarrow', 'Black Friday: 40% off'),
             ('Albatrine Air', 'Your booking is confirmed'), ('Quorrel Labs', 'Holiday schedule')]
    T = 12  # seconds per cycle
    style = f'''
    .mail {{ animation: flow {T}s linear infinite; opacity: 0; }}
    @keyframes flow {{ 0% {{ transform: translateX(-30px); opacity: 0; }} 6% {{ opacity: 1; }} 50% {{ transform: translateX(150px); opacity: 1; }} 56% {{ transform: translateX(178px); opacity: 0; }} 100% {{ transform: translateX(178px); opacity: 0; }} }}
    .pick {{ animation: pick {T}s ease-in-out infinite; }}
    @keyframes pick {{ 0%,54% {{ opacity: 0; transform: translateX(-24px); }} 60%,94% {{ opacity: 1; transform: translateX(0); }} 100% {{ opacity: 0; }} }}
    .gate {{ animation: gate {T}s ease-in-out infinite; }}
    @keyframes gate {{ 0%,62% {{ opacity: .3; }} 66%,94% {{ opacity: 1; }} 100% {{ opacity: .3; }} }}
    .ok {{ animation: ok {T}s ease-in-out infinite; transform-origin: 652px 255px; }}
    @keyframes ok {{ 0%,66% {{ opacity: 0; transform: scale(.6); }} 70%,94% {{ opacity: 1; transform: scale(1); }} 100% {{ opacity: 0; }} }}
    .out {{ animation: out {T}s ease-in-out infinite; }}
    @keyframes out {{ 0%,72% {{ opacity: 0; transform: translateX(-30px); }} 80%,94% {{ opacity: 1; transform: translateX(0); }} 100% {{ opacity: 0; }} }}
    .mesh {{ animation: hum 2.4s ease-in-out infinite; }}
    @keyframes hum {{ 0%,100% {{ opacity: .55; }} 50% {{ opacity: 1; }} }}
    '''
    g = label(40, 50, 'YOUR INBOX · 2,020 ITEMS') + label(470, 50, 'ON THIS COMPUTER', anchor='middle') + label(860, 50, 'WHAT YOUR AI GETS', anchor='end')
    for i, (frm, subj) in enumerate(mails):
        y = 74 + i * 36
        delay = [-4.1, -1.3, -5.6, 0, -2.6, -6.4, -3.4, -0.6][i]
        hl = subj.startswith('Re: Your security')
        stroke = ACCENT if hl else LINE
        w = max(250, round(30 + 7.0 * len(frm) + 6.2 * (len(subj) + 2)))   # wide enough for the text in any system font
        g += (f'<g class="mail" style="animation-delay:{delay}s"><rect x="40" y="{y}" width="{w}" height="28" rx="8" fill="{CARD}" stroke="{stroke}"/>'
              f'<text x="52" y="{y+18}" font-size="11.5" fill="{TX}"><tspan font-weight="600">{esc(frm)}</tspan><tspan fill="{TX2}">  {esc(subj)}</tspan></text></g>')
    # mesh
    mesh = ''.join(f'<line x1="{440+i*8}" y1="70" x2="{440+i*8}" y2="330" stroke="{MESH}" stroke-opacity=".4"/>' for i in range(8))
    mesh += ''.join(f'<line x1="436" y1="{70+j*10}" x2="500" y2="{70+j*10}" stroke="{MESH}" stroke-opacity=".25"/>' for j in range(27))
    g += f'<g class="mesh">{mesh}</g>'
    g += f'<text x="470" y="352" font-size="12.5" font-weight="600" fill="{TX}" text-anchor="middle">Gemini Nano</text>' + \
         f'<text x="470" y="368" font-size="11" fill="{TX2}" text-anchor="middle">reads them all, keeps one line</text>'
    # the answer line
    g += (f'<g class="pick"><rect x="560" y="140" width="300" height="56" rx="12" fill="{CARD}" stroke="{ACCENT}"/>'
          f'<text x="576" y="163" font-size="12.5" fill="{TX}">Your deposit was $1,200,</text><text x="576" y="182" font-size="12.5" fill="{TX}">paid on March 3.</text></g>')
    g += (f'<g class="gate"><rect x="600" y="232" width="104" height="44" rx="22" fill="{CARD}" stroke="{LINE}"/>'
          f'<text x="652" y="259" font-size="12.5" font-weight="600" fill="{TX}" text-anchor="middle">You approve</text></g>')
    g += f'<g class="ok"><circle cx="716" cy="236" r="10" fill="{GREEN}"/><path d="M711 236 l4 4 l7 -8" stroke="#ffffff" stroke-width="2.2" fill="none"/></g>'
    g += (f'<g class="out"><rect x="680" y="296" width="180" height="52" rx="12" fill="{AIBG}"/>'
          f'<text x="770" y="318" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">Your AI</text>'
          f'<text x="770" y="336" font-size="11.5" fill="rgba(255,255,255,.9)" text-anchor="middle">gets 41 characters, nothing else</text></g>')
    return frame(W, H, g, style)

# 2. Live rounds scoreboard ---------------------------------------------------------------------------------------
def rounds():
    R = [(5,4,14),(20,1,6),(23,2,2),(20,0,1),(24,1,1),(25,1,0),(22,3,1),(25,0,1),(23,1,0),(24,1,1)]
    made = {9: 2}
    W, H = 900, 520
    sq, gap, x0, y0, rowh = 14, 4, 150, 112, 34
    style = '.sq { opacity: 0; animation: pop .25s ease-out forwards; } @keyframes pop { from { opacity: 0; transform: scale(.4); } to { opacity: 1; transform: scale(1); } } .tally { opacity: 0; animation: fade .4s ease-out forwards; } @keyframes fade { to { opacity: 1; } }'
    g = f'<text x="40" y="52" font-size="22" font-weight="700" fill="{TX}">Every square is one question about a real mailbox.</text>'
    g += f'<text x="40" y="78" font-size="13.5" fill="{TX2}">27 answerable questions a round, asked through the relay. Watch the misses disappear.</text>'
    for r, (right, wrong, missed) in enumerate(R):
        other = 27 - right - wrong - missed
        y = y0 + r * rowh
        t0 = r * 0.55
        g += label(40, y + 11, f'ROUND {r+1}', size=10.5)
        cells = [BLUE]*right + [RED]*wrong + [ORANGE]*missed + ['other']*other
        for i, c in enumerate(cells):
            x = x0 + i * (sq + gap)
            d = t0 + i * 0.012
            if c == 'other':
                g += f'<rect class="sq" style="animation-delay:{d:.2f}s;transform-origin:{x+sq/2}px {y+sq/2}px" x="{x+0.5}" y="{y+0.5}" width="{sq-1}" height="{sq-1}" rx="3" fill="none" stroke="{GRAY}"/>'
            elif c == RED:
                g += (f'<g class="sq" style="animation-delay:{d:.2f}s;transform-origin:{x+sq/2}px {y+sq/2}px"><rect x="{x}" y="{y}" width="{sq}" height="{sq}" rx="3" fill="{c}"/>'
                      f'<path d="M{x+4} {y+4} L{x+sq-4} {y+sq-4} M{x+sq-4} {y+4} L{x+4} {y+sq-4}" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g>')
            else:
                g += f'<rect class="sq" style="animation-delay:{d:.2f}s;transform-origin:{x+sq/2}px {y+sq/2}px" x="{x}" y="{y}" width="{sq}" height="{sq}" rx="3" fill="{c}"/>'
        tx = x0 + 27 * (sq + gap) + 18
        g += f'<g class="tally" style="animation-delay:{t0+0.4:.2f}s"><text x="{tx}" y="{y+12}" font-size="14" font-weight="700" fill="{TX}">{right}</text><text x="{tx+24}" y="{y+12}" font-size="12" fill="{MUTE}">/ 27 right</text>'
        if r + 1 in made:
            g += f'<text x="{tx+100}" y="{y+12}" font-size="11.5" fill="{RED}">+ {made[r+1]} made up, both fixed</text>'
        g += '</g>'
    ly = y0 + 10 * rowh + 22
    g += f'<rect x="150" y="{ly-10}" width="12" height="12" rx="3" fill="{BLUE}"/><text x="168" y="{ly}" font-size="12" fill="{TX2}">right</text>'
    g += f'<rect x="220" y="{ly-10}" width="12" height="12" rx="3" fill="{ORANGE}"/><text x="238" y="{ly}" font-size="12" fill="{TX2}">missed</text>'
    g += f'<rect x="300" y="{ly-10}" width="12" height="12" rx="3" fill="{RED}"/><path d="M303 {ly-7} L309 {ly-1} M309 {ly-7} L303 {ly-1}" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><text x="318" y="{ly}" font-size="12" fill="{TX2}">wrong</text>'
    g += f'<rect x="372.5" y="{ly-9.5}" width="11" height="11" rx="3" fill="none" stroke="{GRAY}"/><text x="390" y="{ly}" font-size="12" fill="{TX2}">declined or error</text>'
    g += label(860, ly, 'NOV 21 TO NOV 23, 2026', anchor='end', size=10.5)
    return frame(W, H, g, style)

# 3. Shortlist: one square per benchmark question -----------------------------------------------------------------
def shortlist():
    W, H = 900, 360
    style = '.c { opacity: 0; animation: rise .3s ease-out forwards; } @keyframes rise { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } } .big { opacity: 0; animation: rise .6s ease-out 1.6s forwards; }'
    g = f'<text x="40" y="52" font-size="22" font-weight="700" fill="{TX}">The right email makes Gemini Nano\'s shortlist</text>'
    g += f'<text x="40" y="78" font-size="13.5" fill="{TX2}">68 test questions. For each, one right item is hidden among 2,020. Gemini Nano only reads the top five.</text>'
    x0, y0, s_, gp, cols = 40, 112, 24, 6, 17
    for i in range(68):
        r, c = divmod(i, cols)
        x, y = x0 + c * (s_ + gp), y0 + r * (s_ + gp)
        d = i * 0.02
        if i < 51:
            g += f'<rect class="c" style="animation-delay:{d:.2f}s" x="{x}" y="{y}" width="{s_}" height="{s_}" rx="6" fill="{ACCENT}"/>'
        elif i < 65:
            g += f'<rect class="c" style="animation-delay:{d:.2f}s" x="{x}" y="{y}" width="{s_}" height="{s_}" rx="6" fill="{BLUE2}"/>'
        else:
            g += f'<rect class="c" style="animation-delay:{d:.2f}s" x="{x+0.5}" y="{y+0.5}" width="{s_-1}" height="{s_-1}" rx="6" fill="none" stroke="{MUTE}" stroke-dasharray="3 3"/>'
    bx = 600
    g += f'<g class="big"><text x="{bx}" y="178" font-size="72" font-weight="700" fill="{TX}" letter-spacing="-2">65</text><text x="{bx+92}" y="178" font-size="22" fill="{TX2}">of 68</text>'
    g += f'<text x="{bx}" y="206" font-size="13.5" fill="{TX2}">had the right item in the five Nano reads.</text></g>'
    ly = 268
    g += f'<rect x="40" y="{ly-11}" width="14" height="14" rx="4" fill="{ACCENT}"/><text x="62" y="{ly}" font-size="12.5" fill="{TX2}">51 ranked first</text>'
    g += f'<rect x="170" y="{ly-11}" width="14" height="14" rx="4" fill="{BLUE2}"/><text x="192" y="{ly}" font-size="12.5" fill="{TX2}">14 more in the top five</text>'
    g += f'<rect x="350.5" y="{ly-10.5}" width="13" height="13" rx="4" fill="none" stroke="{MUTE}" stroke-dasharray="3 3"/><text x="372" y="{ly}" font-size="12.5" fill="{TX2}">3 missed</text>'
    g += f'<text x="40" y="314" font-size="12.5" fill="{MUTE}">Hybrid search (meaning plus keywords), a small reranker and other search words suggested by Gemini Nano.</text>'
    g += f'<text x="40" y="332" font-size="12.5" fill="{MUTE}">Tuned on these questions, so new ones score lower. Run it yourself: npm run eval:search</text>'
    return frame(W, H, g, style)

# 4. Speed race ---------------------------------------------------------------------------------------------------
def race():
    W, H = 900, 330
    rows = [('3,500 characters', 2.5, False), ('6,000 characters', 4.0, True), ('9,000 characters', 23.0, False)]
    LOOP = 26
    style = ''
    g = f'<text x="40" y="52" font-size="22" font-weight="700" fill="{TX}">Feel the latency: one Gemini Nano prompt, in real time</text>'
    g += f'<text x="40" y="78" font-size="13.5" fill="{TX2}">Measured in Chrome on a MacBook (M2, 16 GB). Past 6,000 characters, it slows down fast, so Sieve stays there.</text>'
    x0, bw = 210, 560
    for i, (name, sec, ours) in enumerate(rows):
        y = 118 + i * 62
        frac = sec / LOOP
        style += f'.b{i} {{ animation: grow{i} {LOOP}s linear infinite; transform-origin: {x0}px 0; }} @keyframes grow{i} {{ 0% {{ transform: scaleX(0); }} {frac*100:.1f}% {{ transform: scaleX(1); }} 100% {{ transform: scaleX(1); }} }}'
        style += f'.t{i} {{ opacity: 0; animation: done{i} {LOOP}s linear infinite; }} @keyframes done{i} {{ 0%, {frac*100-0.1:.1f}% {{ opacity: 0; }} {frac*100:.1f}%, 100% {{ opacity: 1; }} }}'
        g += f'<text x="40" y="{y+22}" font-size="14" font-weight="{700 if ours else 400}" fill="{TX}">{name}</text>'
        if ours:
            g += label(40, y + 40, "SIEVE'S PROMPT", size=10, fill=ACCENT)
        g += f'<rect x="{x0}" y="{y+8}" width="{bw}" height="20" rx="10" fill="{TRACK}"/>'
        width = bw * min(1, sec / 23)
        g += f'<rect class="b{i}" x="{x0}" y="{y+8}" width="{width:.1f}" height="20" rx="10" fill="{ACCENT if ours else (ORANGE if sec > 10 else FAST)}"/>'
        g += f'<text class="t{i}" x="{x0 + width + 12:.1f}" y="{y+23}" font-size="14" font-weight="700" fill="{TX}">{sec:g} s</text>'
    g += label(40, 312, 'THE BARS FILL AT THE MEASURED SPEED AND START AGAIN EVERY 26 SECONDS', size=10)
    return frame(W, H, g, style)

for theme in ('light',):  # the README is light everywhere, also for dark-mode readers
    use(theme)
    for name, fn in (('sieve-flow', sieve), ('live-rounds', rounds), ('shortlist', shortlist), ('prompt-speed', race)):
        (OUT / f'{name}{"" if theme == "light" else "-dark"}.svg').write_text(fn())
print('ok')
