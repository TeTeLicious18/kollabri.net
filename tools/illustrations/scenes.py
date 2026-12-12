"""Generates every SVG in img/illustrations/ (an animated <name>.svg and a motion-free <name>-static.svg per page).

Run from the repository root:  python tools/illustrations/scenes.py [name ...]
Shared building blocks (panels, avatars, brand tiles, icons) live in kbart.py; each page's scene is one function below.
Pure Python 3, no dependencies. Edit the generator and re-run it instead of hand-editing the SVGs.
"""
import math
import os
import sys

from kbart import *

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "img", "illustrations"))


def tint(rgb, a_fill=".22", a_stroke=".62"):
    return "rgba(%s,%s)" % (rgb, a_fill), "rgba(%s,%s)" % (rgb, a_stroke)


BLUE_T = tint("91,157,255", ".22", ".62")
PURP_T = tint("155,92,246", ".22", ".62")
PERIWINKLE_T = tint("139,158,255", ".2", ".58")
GREEN_T = tint("52,211,153", ".2", ".6")


def chip_t(x, y, w, t, h=18, dotc=None, line=True, lc=LILAC):
    out = pill(x, y, w, h, t[0], t[1])
    if dotc:
        out += circ(x + h / 2.0 + 1, y + h / 2.0, 3, dotc)
    if line:
        out += ln(x + h + 3, y + h / 2.0 - 2, max(w - h - 12, 10), 4, .6, lc)
    return out


# ---------------------------------------------------------------- brands
def brands():
    sc = Scene("brands", 520, 420, "Brand workspace: searching creators, a campaign brief and analytics")
    A = sc.add
    A(glow(170, 250, 190, "rB", .95), glow(380, 150, 170, "rP", .85, delay=-1.4), glow(440, 340, 110, "rPeri", .5, delay=-2.6))
    sc.defs.append('<clipPath id="gridClip"><rect x="22" y="86" width="328" height="158" rx="12"/></clipPath>')

    d = [panel(0, 0, 372, 262, 22)]
    d.append(circ(22, 22, 4.2, PERIWINKLE, op=.85) + circ(38, 22, 4.2, AMBER, op=.85) + circ(54, 22, 4.2, GREEN, op=.85))
    d.append(pill(78, 9, 254, 26, "rgba(255,255,255,.06)", "rgba(196,181,253,.28)"))
    d.append(icon("search", 88, 13, 18, ICE))
    d.append(ln(114, 19, 96, 6, .42))
    d.append('<rect class="blink" x="218" y="15" width="1.8" height="14" rx=".9" fill="%s"/>' % ICE)
    d.append(icon("sliders", 342, 11, 22, LILAC, 1.7))
    d.append(chip_t(22, 50, 72, BLUE_T, 20, BLUE, True, ICE))
    d.append(chip_t(102, 50, 80, PURP_T, 20, PURPLE, True, LILAC))
    d.append(chip_t(190, 50, 64, PERIWINKLE_T, 20, PERIWINKLE, True, PERIWINKLE_LIGHT))
    k = 0
    for ry, yy in enumerate([86, 170]):
        for cx_, xx in enumerate([22, 134, 246]):
            sel = ry == 0 and cx_ == 1
            t = []
            if sel:
                t.append('<rect class="pulse nb" x="%d" y="%d" width="104" height="74" rx="14" fill="rgba(155,92,246,.4)" filter="url(#fGl)"/>' % (xx, yy))
                t.append(rrect(xx, yy, 104, 74, 14, "rgba(155,92,246,.24)", "url(#gAccent)", 1.6))
            else:
                t.append(rrect(xx, yy, 104, 74, 14, "rgba(255,255,255,.045)", "rgba(196,181,253,.18)", 1))
            t.append(avatar(sc, xx + 28, yy + 27, 18, PAIRS[k % len(PAIRS)], k))
            t.append(ln(xx + 54, yy + 17, 38, 6, .55) + ln(xx + 54, yy + 29, 26, 5, .25))
            t.append(pill(xx + 12, yy + 52, 80, 14, "rgba(255,255,255,.06)"))
            t.append(icon("heart", xx + 16, yy + 53, 12, PERIWINKLE, 2.2) + ln(xx + 32, yy + 57, 44, 4, .38))
            if sel:
                t.append(circ(xx + 28, yy + 27, 22, "none", PERIWINKLE, 1.6, cls="ping nb"))
                t.append(check_badge(xx + 96, yy + 8, 9))
            d.append("".join(t))
            k += 1
    d.append('<g clip-path="url(#gridClip)"><rect class="sweep" x="0" y="80" width="70" height="170" fill="url(#gSweep)"/></g>')
    A(fl("fl", group(66, 84, "".join(d))))

    b = [panel(0, 0, 140, 98, 16, hi=True)]
    b.append(rrect(12, 12, 30, 30, 9, "url(#gBrand)") + icon("doc", 17, 17, 20, WHITE, 1.9))
    b.append(ln(50, 16, 62, 7, .6, WHITE) + ln(50, 30, 42, 5, .28))
    b.append(ln(12, 54, 116, 5, .25) + ln(12, 66, 92, 5, .2) + pill(12, 78, 60, 12, "url(#gBrand)"))
    A(fl("fl2", group(352, 30, "".join(b)), -1.2))

    a = [panel(0, 0, 156, 96, 16), ln(14, 14, 50, 6, .4), icon("trend", 124, 9, 20, GREEN, 2.2)]
    gbar = sc.grad(BLUE, PURPLE_D, 0, 1)
    for i, h in enumerate([20, 32, 26, 44, 38, 56]):
        a.append('<rect class="grow nbb" style="animation-delay:%ss" x="%d" y="%d" width="14" height="%d" rx="4" fill="url(#%s)"/>' % (f(-i * .5), 14 + i * 23, 84 - h, h, gbar))
    A(fl("fls", group(18, 298, "".join(a)), -.6))

    A(fl("fl2", circ(468, 350, 32, "none", BLUE, 1.4, cls="ping nb") + badge(sc, 468, 350, 30, "store", "gBrand"), -2))
    A(spark(48, 108, 1.2, LILAC), spark(486, 226, .9, ICE, 1.2), spark(324, 62, .8, "#fff", 2.1), spark(122, 392, .9, PERIWINKLE_LIGHT, .6),
      dot(30, 244, 2.2, BLUE, .6, .4), dot(502, 302, 2, PERIWINKLE, .6, 1.5))
    return sc


# -------------------------------------------------------------- creators
def creators():
    sc = Scene("creators", 520, 420, "Creator studio: a profile card with completion ring, platforms and audience")
    A = sc.add
    A(glow(260, 220, 200, "rPeri", .9), glow(120, 120, 140, "rP", .8, delay=-1.6), glow(420, 330, 120, "rB", .4, delay=-2.8))
    sc.defs.append('<clipPath id="banner"><path d="M0 104V26a26 26 0 0 1 26-26h208a26 26 0 0 1 26 26v78z"/></clipPath>')

    c = [panel(0, 0, 260, 316, 26, hi=True)]
    c.append('<g clip-path="url(#banner)"><rect width="260" height="104" fill="url(#gCreator)"/>'
             '<circle cx="214" cy="14" r="64" fill="rgba(255,255,255,.14)"/><circle cx="30" cy="96" r="52" fill="rgba(255,255,255,.1)"/>'
             '<path d="M0 80c40-22 78 10 130-8s92-20 130 4v28H0z" fill="rgba(19,15,31,.2)"/></g>')
    c.append(spark(58, 30, 1.3, "#fff") + spark(206, 52, 1, "#fff", 1.2) + dot(112, 20, 2, "#fff", .8, .6))
    c.append(circ(130, 104, 54, "#1a1433"))
    c.append(avatar(sc, 130, 104, 46, PAIRS[0], 2))
    c.append(circ(130, 104, 52, "none", "rgba(255,255,255,.12)", 4))
    c.append('<circle class="ringfill" cx="130" cy="104" r="52" fill="none" stroke="url(#gAccent)" stroke-width="4" stroke-linecap="round" stroke-dasharray="326.7" stroke-dashoffset="120" transform="rotate(-90 130 104)"/>')
    c.append(check_badge(168, 142, 11))
    c.append(ln(80, 172, 100, 10, .75, "#ede9fe") + ln(100, 190, 60, 6, .3))
    c.append(chip_t(40, 208, 54, PERIWINKLE_T, 16, PERIWINKLE, True, PERIWINKLE_LIGHT))
    c.append(chip_t(102, 208, 60, PURP_T, 16, PURPLE, True, LILAC))
    c.append(chip_t(170, 208, 50, BLUE_T, 16, BLUE, True, ICE))
    for i, (ic, col) in enumerate([("heart", PERIWINKLE), ("trend", GREEN), ("users", ICE)]):
        x = 20 + i * 76
        c.append(rrect(x, 238, 68, 42, 12, "rgba(255,255,255,.05)", "rgba(196,181,253,.2)"))
        c.append(icon(ic, x + 8, 246, 16, col, 2.1) + ln(x + 30, 250, 28, 6, .55, "#ede9fe") + ln(x + 10, 268, 46, 4, .22))
    c.append(pill(20, 292, 220, 8, "rgba(255,255,255,.08)"))
    c.append('<rect class="typew nbl" x="20" y="292" width="170" height="8" rx="4" fill="url(#gAccent)"/>')
    A(fl("fl", group(130, 52, "".join(c))))

    for ic, g, x, y, cls, dl in [("play", "gCreator", 44, 116, "fl", -.5), ("camera", "gBrand", 18, 192, "fl2", -2), ("music", "gCreator", 56, 266, "fls", -1)]:
        t = rrect(0, 0, 50, 50, 15, "url(#%s)" % g) + rrect(3, 3, 44, 44, 12, "none", "rgba(255,255,255,.28)", 1.2) + icon(ic, 12, 12, 26, WHITE, 1.9)
        A(fl(cls, group(x, y, t), dl))

    A(fl("fl2", circ(438, 100, 30, "none", PERIWINKLE, 1.4, cls="ping nb") + badge(sc, 438, 100, 28, "heart", "gCreator"), -.8))
    fp = panel(0, 0, 104, 36, 18) + circ(20, 18, 11, "rgba(91,157,255,.25)", "rgba(91,157,255,.6)") + icon("user", 13, 11, 14, ICE, 2.2)
    fp += circ(30, 28, 5, GREEN) + icon("plus", 27.4, 25.4, 5.2, "#0b3d2c", 3) + ln(40, 11, 48, 6, .55) + ln(40, 22, 30, 4, .25)
    A(fl("fls", group(404, 176, fp), -1.7))
    ch = [panel(0, 0, 100, 78, 16), icon("trend", 10, 9, 18, GREEN, 2.2), ln(34, 14, 40, 5, .35)]
    gb = sc.grad(PERIWINKLE, PURPLE, 0, 1)
    for i, h in enumerate([14, 22, 18, 32, 40]):
        ch.append('<rect class="grow nbb" style="animation-delay:%ss" x="%d" y="%d" width="11" height="%d" rx="3.5" fill="url(#%s)"/>' % (f(-i * .55), 12 + i * 16, 68 - h, h, gb))
    A(fl("fl2", group(404, 262, "".join(ch)), -3.4))
    A(spark(100, 70, 1.1, PERIWINKLE_LIGHT), spark(490, 330, .9, LILAC, 1.1), spark(30, 360, .8, "#fff", 2), dot(486, 28, 2.2, PERIWINKLE, .7, .5), dot(26, 40, 2, BLUE, .6, 1.8))
    return sc


# -------------------------------------------------------------- discover
def discover():
    sc = Scene("discover", 520, 420, "Creator discovery: a magnifier scanning a network of creators")
    A = sc.add
    A(glow(220, 215, 210, "rB", .9), glow(390, 150, 150, "rP", .8, delay=-1.5), glow(120, 340, 110, "rPeri", .45, delay=-2.5))
    LX, LY, LR = 266, 208, 104
    sc.defs.append('<clipPath id="lensClip"><circle cx="%d" cy="%d" r="%d"/></clipPath>' % (LX, LY, LR - 3))
    nodes = [(92, 118, 24, 0), (196, 70, 20, 1), (318, 96, 26, 2), (432, 150, 22, 3), (104, 262, 22, 4), (236, 338, 26, 5),
             (398, 300, 28, 6), (280, 216, 34, 0), (176, 192, 21, 2), (370, 208, 21, 1)]
    edges = [(0, 1), (1, 2), (2, 3), (0, 8), (8, 7), (7, 2), (7, 9), (9, 3), (7, 5), (5, 6), (9, 6), (4, 8), (4, 5), (1, 8)]

    def constellation(bright):
        o = []
        for a, b in edges:
            xa, ya = nodes[a][:2]
            xb, yb = nodes[b][:2]
            o.append('<path d="M%d %dL%d %d" stroke="rgba(196,181,253,%s)" stroke-width="%s" stroke-linecap="round" fill="none"/>'
                     % (xa, ya, xb, yb, ".6" if bright else ".2", "1.7" if bright else "1.2"))
        for i, (x, y, r, p) in enumerate(nodes):
            o.append(avatar(sc, x, y, r, PAIRS[p], i, 1 if bright else .5))
        if bright:
            o.append(circ(280, 216, 42, "none", PERIWINKLE, 1.6, cls="ping nb"))
            o.append(check_badge(303, 191, 10))
        return "".join(o)

    A('<g class="drift">%s</g>' % constellation(False))
    A('<g clip-path="url(#lensClip)"><circle cx="%d" cy="%d" r="%d" fill="rgba(91,157,255,.1)"/><g class="drift">%s</g></g>' % (LX, LY, LR, constellation(True)))
    A(circ(LX, LY, LR, "rgba(255,255,255,.03)", "url(#gAccent)", 7))
    a0, a1 = math.radians(212), math.radians(258)
    R2 = 92
    A('<path d="M%s %sA%d %d 0 0 1 %s %s" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="3" stroke-linecap="round"/>'
      % (f(LX + R2 * math.cos(a0)), f(LY + R2 * math.sin(a0)), R2, R2, f(LX + R2 * math.cos(a1)), f(LY + R2 * math.sin(a1))))
    A('<circle class="spin" style="transform-origin:%dpx %dpx" cx="%d" cy="%d" r="%d" fill="none" stroke="rgba(196,181,253,.32)" stroke-width="1.4" stroke-dasharray="3 9"/>' % (LX, LY, LX, LY, LR - 14))
    hx, hy = LX + LR * math.cos(math.radians(45)), LY + LR * math.sin(math.radians(45))
    A('<path d="M%s %sL420 362" stroke="#120d26" stroke-width="23" stroke-linecap="round"/>' % (f(hx), f(hy)))
    A('<path d="M%s %sL420 362" stroke="url(#gAccent)" stroke-width="15" stroke-linecap="round"/>' % (f(hx), f(hy)))
    A('<path d="M%s %sL408 350" stroke="rgba(255,255,255,.3)" stroke-width="3" stroke-linecap="round"/>' % (f(hx + 14), f(hy + 14)))

    fc = panel(0, 0, 182, 40, 20) + icon("filter", 12, 9, 22, BLUE, 2)
    fc += pill(44, 12, 36, 16, BLUE_T[0], BLUE_T[1]) + pill(86, 12, 44, 16, PURP_T[0], PURP_T[1]) + pill(136, 12, 36, 16, PERIWINKLE_T[0], PERIWINKLE_T[1])
    A(fl("fl", group(24, 22, fc)))
    rc = panel(0, 0, 168, 58, 16) + check_badge(30, 29, 15) + ln(54, 17, 78, 8, .6, "#ede9fe") + ln(54, 32, 54, 6, .28)
    rc += pill(54, 44, 40, 5, "url(#gAccent)", op=.8)
    A(fl("fl2", group(22, 346, rc), -2.4))
    gc = '<circle cx="0" cy="0" r="30" fill="url(#gPanelHi)" stroke="url(#gStroke)" stroke-width="1.2"/>' + gauge(0, 0, 22, .86, sw=4.5) + icon("heart", -8, -8, 16, PERIWINKLE, 2.2)
    A(fl("fls", group(448, 62, gc), -1))
    A(spark(36, 300, 1.1, PERIWINKLE_LIGHT), spark(480, 250, .9, ICE, 1.3), spark(150, 30, .8, "#fff", 2.2), dot(24, 200, 2.2, BLUE, .6, .6), dot(500, 110, 2, PERIWINKLE, .6, 1.2))
    return sc


# ------------------------------------------------------ discover-brands
def discover_brands():
    sc = Scene("discover-brands", 520, 420, "Brand directory: a spotlight over a wall of brand tiles")
    A = sc.add
    A(glow(260, 250, 210, "rPeri", .75), glow(120, 120, 150, "rP", .75, delay=-1.5), glow(430, 330, 120, "rB", .45, delay=-2.5))
    A('<g class="swing" style="transform-origin:260px 34px"><path d="M248 40h24L452 396H68z" fill="url(#gSpot)" opacity=".8"/></g>')
    A(rrect(234, 20, 52, 20, 10, "url(#gPanelHi)", "url(#gStroke)", 1.2) + '<ellipse cx="260" cy="42" rx="17" ry="5" fill="%s" opacity=".95"/>' % PERIWINKLE_LIGHT)
    cols = [(BLUE, PURPLE_D, "ring"), (PERIWINKLE, "#fb923c", "bolt"), (GREEN, BLUE, "leaf"), (PURPLE, PERIWINKLE, "wave"), ("#22d3ee", BLUE_D, "cube"),
            (AMBER, "#ef4444", "drop"), ("#a78bfa", ICE, "ring"), (PERIWINKLE, PURPLE_D, "bolt"), ("#14b8a6", "#6366f1", "leaf")]
    s, gap, x0, y0 = 76, 16, 130, 110
    k = 0
    for r_ in range(3):
        for c_ in range(3):
            x, y = x0 + c_ * (s + gap), y0 + r_ * (s + gap)
            c1, c2, g = cols[k]
            if k == 4:
                inner = ('<rect class="pulse nb" x="%d" y="%d" width="%d" height="%d" rx="26" fill="rgba(139,158,255,.5)" filter="url(#fGl)"/>' % (x - 8, y - 8, s + 16, s + 16)
                         + '<g filter="url(#fSh)"><rect x="%d" y="%d" width="92" height="92" rx="26" fill="#1a1433"/></g>' % (x - 8, y - 8)
                         + brand_tile(sc, x - 8, y - 8, 92, c1, c2, g)
                         + circ(x + 78, y - 6, 14, AMBER) + icon("star", x + 69, y - 15, 18, "#7a4a00", 1.6, fill="#fff3c4"))
            else:
                inner = ('<g filter="url(#fSh)"><rect x="%d" y="%d" width="%d" height="%d" rx="21" fill="#1a1433"/></g>' % (x, y, s, s)
                         + brand_tile(sc, x, y, s, c1, c2, g))
            A(fl("fls", inner, -(k % 5) * .9))
            k += 1
    vc = panel(0, 0, 134, 40, 20) + icon("store", 12, 8, 24, ICE, 1.9) + check_badge(112, 20, 9) + ln(44, 12, 48, 7, .55) + ln(44, 24, 32, 5, .25)
    A(fl("fl", group(356, 40, vc), -.8))
    st = panel(0, 0, 104, 34, 17) + "".join(icon("star", 12 + i * 20, 7, 20, AMBER, 1.6, fill=AMBER) for i in range(3)) + ln(74, 16, 22, 4, .3)
    A(fl("fl2", group(14, 214, st), -2))
    lk = panel(0, 0, 108, 36, 18) + ln(14, 15, 50, 6, .45) + icon("arrow", 72, 8, 22, GREEN, 2.2)
    A(fl("fls", group(396, 338, lk), -1.5))
    A(spark(70, 100, 1.2, PERIWINKLE_LIGHT), spark(470, 190, .9, "#fff", 1), spark(60, 330, .9, LILAC, 2), dot(500, 130, 2.2, PERIWINKLE, .6, .4), dot(30, 160, 2, BLUE, .5, 1.6))
    return sc


# --------------------------------------------------------- post-campaign
def post_campaign():
    sc = Scene("post-campaign", 520, 420, "Campaign publisher: a brief form launching a campaign to the board")
    A = sc.add
    A(glow(190, 240, 190, "rB", .85), glow(400, 130, 150, "rP", .8, delay=-1.5), glow(430, 330, 120, "rPeri", .5, delay=-2.6))
    gw = sc.grad(BLUE, PERIWINKLE, 1, 0)
    c = [panel(0, 0, 262, 300, 22)]
    c.append(rrect(18, 16, 36, 36, 11, "url(#gBrand)") + icon("doc", 25, 23, 22, WHITE, 1.9))
    c.append(ln(64, 22, 110, 9, .65, "#fff") + ln(64, 38, 72, 6, .28))
    c.append(ln(18, 70, 60, 5, .32) + rrect(18, 80, 226, 28, 9, "rgba(255,255,255,.05)", "rgba(196,181,253,.28)"))
    c.append('<rect class="typew nbl" x="28" y="90" width="120" height="8" rx="4" fill="url(#%s)"/>' % gw)
    c.append(ln(18, 122, 76, 5, .32) + rrect(18, 132, 226, 28, 9, "rgba(255,255,255,.05)", "rgba(196,181,253,.28)"))
    c.append('<rect class="typew nbl" style="animation-delay:-2s" x="28" y="142" width="150" height="8" rx="4" fill="url(#%s)"/>' % gw)
    for i, (ic, col) in enumerate([("play", PERIWINKLE), ("camera", ICE), ("music", LILAC)]):
        x = 18 + i * 56
        c.append(rrect(x, 174, 48, 26, 13, "rgba(255,255,255,.06)", "rgba(196,181,253,.3)") + icon(ic, x + 15, 179, 18, col, 1.9))
    c.append(rrect(18, 212, 108, 30, 10, "rgba(255,255,255,.05)", "rgba(196,181,253,.25)") + icon("coin", 26, 217, 20, AMBER, 1.9) + ln(52, 224, 56, 6, .5, "#fde68a"))
    c.append(rrect(136, 212, 108, 30, 10, "rgba(255,255,255,.05)", "rgba(196,181,253,.25)") + icon("calendar", 144, 217, 20, ICE, 1.9) + ln(170, 224, 60, 6, .45, ICE))
    c.append(pill(18, 254, 226, 34, "url(#gAccent)") + icon("send", 80, 260, 22, WHITE, 2) + ln(110, 267, 60, 7, .9, "#fff"))
    A(fl("fls", group(58, 58, "".join(c))))

    A('<path class="flow" d="M312 326C340 322 354 300 366 270" pathLength="100" fill="none" stroke="%s" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="7 93"/>' % ICE)
    A('<path d="M312 326C340 322 354 300 366 270" fill="none" stroke="rgba(196,181,253,.28)" stroke-width="1.6" stroke-dasharray="2 7" stroke-linecap="round"/>')
    bd = [panel(0, 0, 144, 112, 18, hi=True), brand_tile(sc, 12, 12, 38, PERIWINKLE, "#fb923c", "leaf")]
    bd.append(ln(58, 18, 66, 8, .6, "#fff") + ln(58, 33, 44, 6, .28))
    bd.append(pill(12, 62, 54, 16, PERIWINKLE_T[0], PERIWINKLE_T[1]) + pill(72, 62, 46, 16, BLUE_T[0], BLUE_T[1]))
    bd.append(pill(12, 88, 74, 14, "url(#gBrand)") + check_badge(122, 92, 10))
    A(fl("fl2", group(352, 176, "".join(bd)), -1))
    A(group(300, 318, '<g class="plane"><g transform="translate(-18 -18)">' + icon("send", 0, 0, 36, "#ffffff", 1.8, fill="rgba(196,181,253,.9)") + "</g></g>"))
    A(fl("fl2", circ(430, 88, 34, "none", PERIWINKLE, 1.4, cls="ping nb") + circ(430, 88, 34, "none", PERIWINKLE, 1, cls="ping nb", style="animation-delay:-1.9s")
         + badge(sc, 430, 88, 32, "megaphone", "gCreator"), -.4))
    A(spark(40, 70, 1.1, PERIWINKLE_LIGHT), spark(486, 170, .9, ICE, 1), spark(350, 380, .9, LILAC, 2), dot(500, 260, 2.2, PERIWINKLE, .6, .4), dot(26, 380, 2, BLUE, .5, 1.6))
    return sc


# ------------------------------------------------------------- campaigns
def campaigns():
    sc = Scene("campaigns", 520, 420, "Campaign marketplace: a board of brand briefs with filters")
    A = sc.add
    A(glow(260, 230, 210, "rP", .85), glow(110, 330, 140, "rB", .5, delay=-1.7), glow(420, 120, 140, "rPeri", .55, delay=-2.7))
    fb = panel(0, 0, 330, 40, 20) + icon("sliders", 14, 9, 22, LILAC, 1.7) + chip_t(46, 12, 64, PURP_T, 16, PURPLE, True, LILAC)
    fb += chip_t(116, 12, 56, BLUE_T, 16, BLUE, True, ICE)
    fb += icon("play", 184, 10, 20, PERIWINKLE, 1.8) + icon("camera", 210, 10, 20, ICE, 1.8) + icon("music", 236, 10, 20, LILAC, 1.8) + ln(272, 17, 42, 6, .3)
    A(fl("fls", group(95, 20, fb)))

    def back(x, y, rot, c1, c2, kind, tcol):
        inner = panel(0, 0, 170, 200, 20) + brand_tile(sc, 14, 14, 36, c1, c2, kind) + ln(58, 20, 64, 8, .5) + ln(58, 34, 42, 6, .25)
        inner += chip_t(14, 66, 60, tcol, 16, c1, True, LILAC) + ln(14, 96, 140, 5, .2) + ln(14, 108, 110, 5, .16) + ln(14, 120, 126, 5, .14)
        return '<g transform="rotate(%s %s %s)" opacity=".92">%s</g>' % (rot, x + 85, y + 100, group(x, y, inner))
    A(back(46, 124, -9, BLUE, PURPLE_D, "ring", BLUE_T))
    A(back(304, 118, 9, PERIWINKLE, "#fb923c", "bolt", PERIWINKLE_T))

    c = [panel(0, 0, 220, 252, 22, hi=True, stroke="url(#gAccent)")]
    c.append(brand_tile(sc, 16, 16, 46, BLUE, PURPLE_D, "leaf") + ln(72, 22, 96, 9, .7, "#fff") + ln(72, 38, 62, 6, .3))
    c.append(chip_t(16, 76, 60, PURP_T, 18, PURPLE, True, LILAC))
    for i, (ic, col) in enumerate([("play", PERIWINKLE), ("camera", ICE), ("music", LILAC)]):
        c.append(circ(98 + i * 24, 85, 10, "rgba(255,255,255,.08)", "rgba(196,181,253,.3)") + icon(ic, 91 + i * 24, 78, 14, col, 2))
    c.append(ln(16, 112, 188, 6, .28) + ln(16, 126, 170, 6, .22) + ln(16, 140, 132, 6, .18))
    c.append('<path d="M16 160H204" stroke="rgba(196,181,253,.16)"/>')
    c.append(pill(16, 172, 96, 26, "url(#gBrand)") + icon("coin", 24, 175, 20, WHITE, 2) + ln(50, 182, 52, 6, .85, "#fff"))
    c.append(icon("clock", 124, 172, 24, AMBER, 1.9) + ln(154, 176, 44, 6, .45) + ln(154, 189, 30, 5, .22))
    c.append(pill(16, 210, 188, 30, "url(#gAccent)") + ln(70, 221, 52, 7, .9, "#fff") + '<g class="nudge">' + icon("arrow", 136, 215, 20, WHITE, 2.2) + "</g>")
    c.append(circ(204, 14, 6, GREEN) + circ(204, 14, 6, "none", GREEN, 1.4, cls="ping nb"))
    A(fl("fl", group(150, 94, "".join(c)), -.4))
    A(fl("fl2", circ(446, 96, 24, "none", PERIWINKLE, 1.4, cls="ping nb") + badge(sc, 446, 96, 22, "heart", "gCreator"), -1.2))
    ap = panel(0, 0, 124, 38, 19) + check_badge(21, 19, 11) + ln(40, 12, 66, 7, .55) + ln(40, 24, 44, 5, .25)
    A(fl("fls", group(50, 356, ap), -2.1))
    A(spark(72, 80, 1.1, PERIWINKLE_LIGHT), spark(470, 330, .9, ICE, 1.2), spark(420, 392, .8, "#fff", 2), dot(24, 270, 2.2, BLUE, .6, .6), dot(500, 220, 2, PERIWINKLE, .6, 1.4))
    return sc


# ------------------------------------------------------ campaign-detail
def campaign_detail():
    sc = Scene("campaign-detail", 520, 420, "Campaign brief: comparing offers and following the collaboration steps")
    A = sc.add
    A(glow(260, 210, 210, "rP", .8), glow(100, 90, 130, "rB", .55, delay=-1.5), glow(430, 330, 130, "rPeri", .5, delay=-2.5))
    h = panel(0, 0, 420, 92, 20) + brand_tile(sc, 16, 16, 60, BLUE, PURPLE_D, "leaf") + ln(92, 22, 150, 10, .7, "#fff") + ln(92, 40, 100, 6, .3) + ln(92, 54, 80, 6, .22)
    h += chip_t(92, 68, 54, PURP_T, 14, PURPLE, False) + chip_t(152, 68, 46, PERIWINKLE_T, 14, PERIWINKLE, False)
    h += icon("play", 296, 18, 24, PERIWINKLE, 1.9) + icon("camera", 326, 18, 24, ICE, 1.9) + icon("music", 356, 18, 24, LILAC, 1.9)
    h += pill(296, 54, 108, 24, "url(#gBrand)") + icon("coin", 303, 57, 18, WHITE, 2) + ln(326, 63, 62, 6, .85, "#fff")
    A(fl("fls", group(50, 30, h)))
    for i, (x, y, sel) in enumerate([(60, 160, False), (198, 142, True), (336, 160, False)]):
        o = []
        if sel:
            o.append('<rect class="pulse nb" x="0" y="0" width="124" height="150" rx="18" fill="rgba(155,92,246,.5)" filter="url(#fGl)"/>')
        o.append(panel(0, 0, 124, 150, 18, hi=sel, stroke="url(#gAccent)" if sel else "url(#gStroke)"))
        o.append(avatar(sc, 32, 34, 16, PAIRS[(i * 2) % 7], i * 2 + 2) + ln(56, 26, 50, 7, .55) + ln(56, 40, 32, 5, .25))
        o.append(pill(14, 62, [64, 86, 54][i], 20, "url(#gBrand)" if i != 1 else "url(#gAccent)") + icon("coin", 18, 63, 17, WHITE, 2))
        o.append(icon("clock", 14, 94, 16, AMBER, 2) + ln(36, 100, 52, 5, .35) + icon("loop", 14, 118, 16, ICE, 2) + ln(36, 124, 38, 5, .3))
        o.append(check_badge(106, 16, 11) if sel else circ(106, 16, 8, "none", "rgba(196,181,253,.4)", 1.4))
        A(fl("fls", group(x, y, "".join(o)), -i * 1.1))
    A(link("M100 368H436", "rgba(196,181,253,.22)", GREEN, 2, 0, "9 91", 2.6))
    for i, (ic, done) in enumerate([("calendar", True), ("loop", True), ("check", False), ("doc", False)]):
        x = 100 + i * 112
        if i == 2:
            n = circ(x, 368, 20, "none", GREEN, 1.4, cls="ping nb") + circ(x, 368, 18, "url(#gPanelHi)", GREEN, 1.8) + icon(ic, x - 10, 358, 20, GREEN, 2.4)
        elif done:
            n = circ(x, 368, 18, "url(#gBrand)") + circ(x, 368, 16.5, "none", "rgba(255,255,255,.3)", 1.2) + icon(ic, x - 10, 358, 20, WHITE, 2)
        else:
            n = circ(x, 368, 18, "url(#gPanel)", "rgba(196,181,253,.3)", 1.4) + icon(ic, x - 10, 358, 20, LILAC, 1.9)
        A(n)
    A(spark(36, 150, 1.1, ICE), spark(492, 150, .9, PERIWINKLE_LIGHT, 1.2), spark(300, 404, .8, "#fff", 2), dot(26, 330, 2.2, BLUE, .6, .4), dot(500, 300, 2, PERIWINKLE, .6, 1.4))
    return sc


# -------------------------------------------------------------- messages
def messages():
    sc = Scene("messages", 520, 420, "Unified partnership inbox: folders, threads and a live chat")
    A = sc.add
    A(glow(200, 250, 200, "rB", .8), glow(400, 160, 170, "rPeri", .65, delay=-1.5), glow(110, 90, 120, "rP", .6, delay=-2.5))
    w = [panel(0, 0, 440, 284, 22), '<path d="M148 16V268" stroke="rgba(196,181,253,.14)"/>']
    w.append(rrect(14, 14, 36, 30, 10, BLUE_T[0], BLUE_T[1]) + icon("inbox", 22, 19, 20, ICE, 1.9) + circ(46, 17, 5.5, PERIWINKLE) + circ(46, 17, 5.5, "none", PERIWINKLE, 1.2, cls="ping nb"))
    w.append(rrect(56, 14, 36, 30, 10, "url(#gCreator)") + icon("chat", 64, 19, 20, WHITE, 1.9))
    w.append(rrect(98, 14, 36, 30, 10, "rgba(255,255,255,.05)", "rgba(196,181,253,.2)") + icon("ban", 106, 19, 20, LILAC, 1.9))
    for i in range(3):
        y = 60 + i * 56
        active = i == 1
        w.append(rrect(8, y, 132, 48, 12, "rgba(155,92,246,.2)" if active else "rgba(255,255,255,.03)", "rgba(155,92,246,.55)" if active else "rgba(196,181,253,.1)"))
        w.append(avatar(sc, 28, y + 24, 14, PAIRS[(i + 1) % 7], i * 3 + 1) + ln(50, y + 14, 60, 6, .55) + ln(50, y + 27, 42, 5, .25))
        if i == 0:
            w.append(circ(126, y + 24, 5, PERIWINKLE, cls="pulse nb"))
    w.append(avatar(sc, 180, 31, 14, PAIRS[3], 6) + ln(202, 21, 76, 7, .6, "#ede9fe") + ln(202, 34, 46, 5, .25) + circ(418, 30, 4, GREEN, cls="pulse nb"))
    w.append('<path d="M160 58H424" stroke="rgba(196,181,253,.12)"/>')
    w.append(rrect(160, 72, 170, 46, 16, BLUE_T[0], BLUE_T[1]) + ln(173, 84, 140, 6, .55, ICE) + ln(173, 97, 98, 6, .42, ICE))
    w.append(rrect(236, 128, 188, 36, 16, "url(#gCreator)") + ln(250, 142, 120, 7, .9, "#fff") + icon("check", 394, 137, 16, WHITE, 2.4))
    w.append(rrect(160, 174, 112, 32, 16, BLUE_T[0], BLUE_T[1]) + ln(173, 186, 82, 6, .5, ICE))
    w.append(rrect(160, 216, 62, 26, 13, "rgba(255,255,255,.07)", "rgba(196,181,253,.22)"))
    for i in range(3):
        w.append('<circle class="blink" style="animation-delay:%ss" cx="%d" cy="229" r="3.2" fill="%s"/>' % (f(-i * .3), 176 + i * 13, LILAC))
    w.append(pill(160, 250, 226, 26, "rgba(255,255,255,.06)", "rgba(196,181,253,.25)") + icon("plus", 168, 253, 20, LILAC, 1.9) + ln(196, 260, 110, 6, .25))
    w.append(circ(406, 263, 15, "url(#gAccent)") + icon("send", 397, 254, 18, WHITE, 2))
    A(fl("fls", group(40, 66, "".join(w))))
    ts = panel(0, 0, 156, 48, 14, hi=True) + icon("bell", 12, 11, 26, AMBER, 1.9) + ln(48, 14, 74, 7, .6) + ln(48, 27, 50, 5, .28) + circ(142, 12, 5, PERIWINKLE)
    A('<g class="slide">%s</g>' % group(344, 16, ts))
    bl = panel(0, 0, 118, 38, 19) + icon("shield", 12, 8, 22, GREEN, 1.9) + ln(42, 12, 56, 6, .45) + ln(42, 23, 36, 4, .22)
    A(fl("fl2", group(24, 350, bl), -1.6))
    A(spark(24, 90, 1.1, ICE), spark(494, 250, .9, PERIWINKLE_LIGHT, 1.2), spark(300, 398, .8, "#fff", 2), dot(500, 120, 2.2, PERIWINKLE, .6, .4), dot(20, 320, 2, BLUE, .6, 1.4))
    return sc


# ----------------------------------------------------------------- login
def login():
    sc = Scene("login", 520, 420, "Unified account: one secure sign-in for brands and creators")
    A = sc.add
    CX, CY = 260, 208
    A(glow(CX, CY, 210, "rP", .95), glow(110, 330, 130, "rB", .5, delay=-1.6), glow(430, 100, 140, "rPeri", .55, delay=-2.6))
    A('<circle class="spin" style="transform-origin:%dpx %dpx" cx="%d" cy="%d" r="150" fill="none" stroke="rgba(196,181,253,.28)" stroke-width="1.4" stroke-dasharray="2 8"/>' % (CX, CY, CX, CY))
    A(circ(CX, CY, 122, "none", "rgba(196,181,253,.12)", 1))
    ang1, ang2 = math.radians(200), math.radians(20)
    p1 = (CX + 150 * math.cos(ang1), CY + 150 * math.sin(ang1))
    p2 = (CX + 150 * math.cos(ang2), CY + 150 * math.sin(ang2))
    orb = ('<g class="spinr" style="transform-origin:%spx %spx"><g filter="url(#fSh)"><rect x="%s" y="%s" width="46" height="46" rx="13" fill="#1a1433"/></g>%s</g>'
           % (f(p1[0]), f(p1[1]), f(p1[0] - 23), f(p1[1] - 23), brand_tile(sc, p1[0] - 23, p1[1] - 23, 46, BLUE, PURPLE_D, "ring")))
    orb += '<g class="spinr" style="transform-origin:%spx %spx">%s</g>' % (f(p2[0]), f(p2[1]), avatar(sc, p2[0], p2[1], 26, PAIRS[0], 2))
    A('<g class="spin" style="transform-origin:%dpx %dpx">%s</g>' % (CX, CY, orb))
    A('<g filter="url(#fSh)"><circle cx="%d" cy="%d" r="92" fill="url(#gPanelHi)"/></g>' % (CX, CY))
    A(circ(CX, CY, 91.4, "none", "url(#gStroke)", 1.4) + circ(CX, CY, 80, "none", "rgba(196,181,253,.2)", 1, extra='stroke-dasharray="3 7"'))
    A(circ(CX, CY, 92, "none", PURPLE, 1.4, cls="ping nb"))
    A(icon("shield", CX - 46, CY - 56, 92, "url(#gAccent)", 1.7, fill="rgba(155,92,246,.16)"))
    A(icon("lock", CX - 21, CY - 21, 42, WHITE, 2.1))
    A(check_badge(CX + 52, CY - 52, 13))
    pw = panel(0, 0, 144, 38, 19) + "".join(circ(20 + i * 15, 19, 3.6, LILAC, op=.85) for i in range(5)) + icon("eye", 108, 9, 22, ICE, 1.9)
    A(fl("fl2", group(40, 340, pw), -1.4))
    ky = panel(0, 0, 112, 38, 19) + icon("key", 12, 7, 24, AMBER, 1.9) + ln(46, 16, 52, 6, .4)
    A(fl("fls", group(380, 336, ky), -2.6))
    A(spark(60, 100, 1.2, ICE), spark(470, 290, .9, PERIWINKLE_LIGHT, 1), spark(250, 398, .8, "#fff", 2), dot(496, 170, 2.2, PERIWINKLE, .6, .6), dot(24, 230, 2, BLUE, .6, 1.5))
    return sc


# ------------------------------------------------------ creator-profile
def creator_profile():
    sc = Scene("creator-profile", 520, 420, "Creator showcase: a spotlighted portrait with platforms and reach")
    A = sc.add
    A(glow(260, 210, 210, "rPeri", .85), glow(100, 330, 130, "rP", .6, delay=-1.6), glow(430, 100, 130, "rB", .45, delay=-2.6))
    A('<path d="M238 16h44L430 372H90z" fill="url(#gSpot)" opacity=".62"/>')
    A('<ellipse cx="260" cy="372" rx="170" ry="26" fill="url(#gCreator)" opacity=".4"/><ellipse cx="260" cy="368" rx="128" ry="17" fill="#1a1433" stroke="rgba(139,158,255,.45)" stroke-width="1.2"/>')
    A(circ(260, 196, 124, "none", "rgba(139,158,255,.28)", 1.4, extra='stroke-dasharray="2 8"'))
    A(circ(260, 196, 96, "none", PERIWINKLE, 1.2, cls="ping nb") + circ(260, 196, 96, "none", PERIWINKLE, 1, cls="ping nb", style="animation-delay:-1.9s"))
    A(circ(260, 196, 86, "#1a1433") + avatar(sc, 260, 196, 78, PAIRS[0], 0))
    A(gauge(260, 196, 84, .78, "url(#gAccent)", 4.5))
    A(circ(326, 136, 19, AMBER) + circ(326, 136, 17, "none", "rgba(255,255,255,.55)", 1.2) + icon("star", 314, 124, 24, "#7a4a00", 1.6, fill="#fff3c4"))
    for ic, g, x, y, cls, dl in [("play", "gCreator", 66, 92, "fl", -.4), ("camera", "gBrand", 402, 84, "fl2", -2), ("music", "gBrand", 58, 258, "fls", -1), ("chat", "gCreator", 408, 250, "fl2", -3.2)]:
        t = rrect(0, 0, 54, 54, 16, "url(#%s)" % g) + rrect(3, 3, 48, 48, 13, "none", "rgba(255,255,255,.28)", 1.2) + icon(ic, 12, 12, 30, WHITE, 1.9)
        A(fl(cls, group(x, y, t), dl))
    fp = panel(0, 0, 184, 40, 20) + icon("users", 14, 8, 24, ICE, 1.9) + ln(46, 12, 58, 7, .6, "#ede9fe") + ln(46, 24, 38, 5, .25) + icon("trend", 140, 8, 24, GREEN, 2)
    A(fl("fls", group(168, 322, fp), -.8))
    A(spark(150, 60, 1.2, PERIWINKLE_LIGHT), spark(380, 200, .9, ICE, 1.2), spark(100, 190, .8, "#fff", 2), dot(486, 160, 2.2, PERIWINKLE, .6, .4), dot(30, 140, 2, BLUE, .6, 1.5))
    return sc


# --------------------------------------------------------- brand-profile
def brand_profile():
    sc = Scene("brand-profile", 520, 420, "Brand showcase: a featured brand connected to creators with a partnership snapshot")
    A = sc.add
    A(glow(260, 200, 210, "rB", .85), glow(110, 90, 130, "rP", .7, delay=-1.5), glow(430, 330, 130, "rPeri", .5, delay=-2.6))
    TX, TY = 260, 170
    avs = [(88, 138, 26, 0, 1), (432, 122, 28, 3, 2), (420, 262, 24, 5, 4)]
    for i, (x, y, r, p, idx) in enumerate(avs):
        A(link("M%d %dQ%d %d %d %d" % (TX, TY, (TX + x) / 2, (TY + y) / 2 - 36, x, y), "rgba(196,181,253,.28)", BLUE if i != 1 else PERIWINKLE, 1.6, -i * .9))
    for i, (x, y, r, p, idx) in enumerate(avs):
        A(fl("fls", avatar(sc, x, y, r, PAIRS[p], idx) + circ(x, y, r + 4, "none", "rgba(255,255,255,.14)", 1.2), -i * 1.2))
    pd = panel(0, 0, 220, 118, 22, hi=True) + ln(60, 62, 100, 10, .7, "#ede9fe") + ln(78, 80, 64, 6, .3)
    pd += chip_t(28, 94, 52, BLUE_T, 14, BLUE, False) + chip_t(86, 94, 52, PURP_T, 14, PURPLE, False) + chip_t(144, 94, 48, PERIWINKLE_T, 14, PERIWINKLE, False)
    A(fl("fls", group(150, 218, pd), -.6))
    A('<g class="fl" style="animation-delay:-.4s">'
      + '<rect class="pulse nb" x="%d" y="%d" width="132" height="132" rx="38" fill="rgba(91,157,255,.5)" filter="url(#fGl)"/>' % (TX - 66, TY - 80)
      + '<g filter="url(#fSh)"><rect x="%d" y="%d" width="124" height="124" rx="36" fill="#1a1433"/></g>' % (TX - 62, TY - 76)
      + brand_tile(sc, TX - 62, TY - 76, 124, BLUE, PURPLE_D, "cube") + check_badge(TX + 62, TY - 70, 14) + "</g>")
    sn = panel(0, 0, 144, 74, 18) + icon("coin", 14, 12, 24, AMBER, 1.9) + ln(46, 18, 70, 8, .55, "#fde68a") + ln(46, 32, 46, 5, .25) + ln(14, 54, 116, 6, .18)
    A(fl("fl2", group(24, 322, sn), -1.8))
    tr = panel(0, 0, 144, 74, 18) + icon("chart", 14, 12, 24, ICE, 1.9) + ln(46, 18, 60, 8, .55) + ln(46, 32, 42, 5, .25)
    for i, h in enumerate([12, 18, 26, 34]):
        tr += '<rect class="grow nbb" style="animation-delay:%ss" x="%d" y="%d" width="10" height="%d" rx="3" fill="url(#gBrand)"/>' % (f(-i * .5), 14 + i * 16, 64 - h, h)
    A(fl("fls", group(352, 322, tr), -.9))
    A(fl("fl", group(30, 30, panel(0, 0, 118, 34, 17) + icon("play", 10, 7, 20, PERIWINKLE, 1.8) + icon("camera", 38, 7, 20, ICE, 1.8) + icon("music", 66, 7, 20, LILAC, 1.8) + icon("tag", 92, 7, 20, AMBER, 1.8)), -2.2))
    A(spark(470, 60, 1.2, ICE), spark(40, 250, .9, PERIWINKLE_LIGHT, 1.2), spark(330, 400, .8, "#fff", 2), dot(500, 200, 2.2, BLUE, .6, .6), dot(24, 200, 2, PERIWINKLE, .6, 1.3))
    return sc


# ------------------------------------------------------------------ home
def home():
    sc = Scene("home-connect", 1000, 300, "Kollabri connects a brand brief with a creator profile")
    A = sc.add
    A(glow(200, 150, 220, "rB", .9), glow(800, 150, 220, "rPeri", .85, delay=-1.5), glow(500, 150, 190, "rP", .9, delay=-2.5))
    CX, CY = 500, 148
    # connections
    A(link("M330 104C392 52 446 84 474 128", "rgba(196,181,253,.3)", BLUE, 1.6, 0))
    A(link("M330 196C392 250 446 214 474 170", "rgba(196,181,253,.3)", BLUE, 1.6, -1.2))
    A(link("M670 104C608 52 554 84 526 128", "rgba(196,181,253,.3)", PERIWINKLE, 1.6, -.6))
    A(link("M670 196C608 250 554 214 526 170", "rgba(196,181,253,.3)", PERIWINKLE, 1.6, -1.8))
    # brand brief card
    b = [panel(0, 0, 270, 224, 24)]
    b.append(brand_tile(sc, 18, 18, 46, BLUE, PURPLE_D, "ring") + ln(76, 24, 110, 9, .7, "#fff") + ln(76, 40, 72, 6, .3))
    b.append(pill(196, 22, 58, 22, "url(#gBrand)") + icon("coin", 203, 24, 18, WHITE, 2) + ln(224, 31, 22, 5, .85, "#fff"))
    b.append('<path d="M18 80H252" stroke="rgba(196,181,253,.16)"/>')
    for i, (ic, col, wd) in enumerate([("play", PERIWINKLE, 120), ("camera", ICE, 96), ("music", LILAC, 108)]):
        y = 94 + i * 30
        b.append(circ(28, y + 9, 9, "rgba(52,211,153,.2)", GREEN, 1.4) + icon("check", 22.4, y + 3.4, 11.2, GREEN, 2.8))
        b.append(ln(48, y + 6, wd, 6, .38) + circ(234, y + 9, 11, "rgba(255,255,255,.07)", "rgba(196,181,253,.28)") + icon(ic, 227, y + 2, 14, col, 2))
    b.append(pill(18, 186, 150, 26, "url(#gBrand)") + icon("send", 28, 189, 20, WHITE, 2) + ln(56, 196, 80, 6, .85, "#fff"))
    b.append(avatar(sc, 206, 199, 13, PAIRS[1], 1) + avatar(sc, 228, 199, 13, PAIRS[2], 4))
    A(fl("fl", group(60, 38, "".join(b)), -.6))
    # creator profile card
    c = [panel(0, 0, 270, 224, 24)]
    c.append(circ(52, 52, 38, "none", "rgba(255,255,255,.12)", 3.5) + avatar(sc, 52, 52, 30, PAIRS[0], 2) + gauge(52, 52, 35, .8, sw=3.5) + check_badge(78, 78, 9))
    c.append(ln(100, 28, 100, 10, .75, "#ede9fe") + ln(100, 46, 66, 6, .3) + ln(100, 58, 50, 5, .2))
    c.append(chip_t(100, 74, 46, PERIWINKLE_T, 14, PERIWINKLE, False) + chip_t(152, 74, 52, PURP_T, 14, PURPLE, False) + chip_t(210, 74, 40, BLUE_T, 14, BLUE, False))
    for i, (ic, col) in enumerate([("heart", PERIWINKLE), ("play", ICE), ("users", GREEN)]):
        x = 18 + i * 78
        c.append(rrect(x, 112, 70, 40, 12, "rgba(255,255,255,.05)", "rgba(196,181,253,.2)") + icon(ic, x + 8, 120, 16, col, 2.1) + ln(x + 30, 124, 28, 6, .55, "#ede9fe") + ln(x + 10, 140, 46, 4, .22))
    gb = sc.grad(PERIWINKLE, PURPLE, 0, 1)
    for i, h in enumerate([14, 22, 18, 30, 24, 36, 32, 42]):
        c.append('<rect class="grow nbb" style="animation-delay:%ss" x="%d" y="%d" width="20" height="%d" rx="5" fill="url(#%s)"/>' % (f(-i * .45), 20 + i * 29, 208 - h, h, gb))
    A(fl("fl2", group(670, 38, "".join(c)), -1.8))
    # hub
    A(circ(CX, CY, 70, "none", "rgba(196,181,253,.22)", 1.2, extra='stroke-dasharray="2 8"'))
    A(circ(CX, CY, 46, "none", PURPLE, 1.4, cls="ping nb") + circ(CX, CY, 46, "none", PURPLE, 1, cls="ping nb", style="animation-delay:-1.9s"))
    A('<g filter="url(#fSh)"><circle cx="%d" cy="%d" r="40" fill="url(#gAccent)"/></g>' % (CX, CY))
    A(circ(CX, CY, 38.5, "none", "rgba(255,255,255,.34)", 1.4) + circ(CX - 11, CY, 14, "none", WHITE, 3.6) + circ(CX + 11, CY, 14, "none", WHITE, 3.6))
    orb = ('<g class="spinr" style="transform-origin:%dpx %dpx">%s</g>' % (CX - 70, CY, badge(sc, CX - 70, CY, 14, "heart", "gCreator"))
           + '<g class="spinr" style="transform-origin:%dpx %dpx">%s</g>' % (CX + 70, CY, badge(sc, CX + 70, CY, 12, "check", "gBrand")))
    A('<g class="spin" style="transform-origin:%dpx %dpx;animation-duration:36s">%s</g>' % (CX, CY, orb))
    nt = panel(0, 0, 140, 32, 16, hi=True) + icon("bell", 10, 5, 22, AMBER, 1.9) + ln(40, 9, 70, 6, .55) + ln(40, 19, 46, 4, .25)
    A(fl("fls", group(430, 14, nt), -1))
    mt = panel(0, 0, 130, 36, 18) + gauge(22, 18, 11, .86, sw=3.4) + ln(42, 11, 70, 6, .55, "#ede9fe") + ln(42, 22, 46, 4, .25)
    A(fl("fl2", group(435, 242, mt), -2.4))
    A(spark(360, 40, 1.2, ICE), spark(640, 262, 1, PERIWINKLE_LIGHT, 1), spark(520, 288, .8, "#fff", 2), spark(60, 280, .9, LILAC, .5), dot(960, 40, 2.4, PERIWINKLE, .6, .4), dot(30, 140, 2.2, BLUE, .6, 1.4))
    return sc


SCENES = [brands, creators, discover, discover_brands, post_campaign, campaigns, campaign_detail, messages, login, creator_profile, brand_profile, home]

if __name__ == "__main__":
    only = set(sys.argv[1:])
    os.makedirs(OUT, exist_ok=True)
    for fn in SCENES:
        sc = fn()
        if only and sc.key not in only:
            continue
        p = write(sc, OUT)
        print("%-18s %6.1f KB" % (sc.key, os.path.getsize(p) / 1024.0))
