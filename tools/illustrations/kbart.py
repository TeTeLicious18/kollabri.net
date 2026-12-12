"""Helpers for Kollabri's original SVG illustrations.

All geometry is hand-authored here (no third-party artwork). The output SVGs are
self-contained: gradients, filters and CSS animations live inside each file, so
they work through a plain <img> tag. Every animation sits inside a
`prefers-reduced-motion: no-preference` media query.
"""

PURPLE = "#9b5cf6"
PURPLE_D = "#7c3aed"
PERIWINKLE = "#8b9eff"
BLUE = "#5b9dff"
BLUE_D = "#3b82f6"
ICE = "#93c5fd"
LILAC = "#c4b5fd"
PERIWINKLE_LIGHT = "#dbe3ff"
GREEN = "#34d399"
AMBER = "#fbbf24"
WHITE = "#ffffff"

SKIN = ["#f6d5c0", "#eec1a3", "#e2a985", "#f3ccb6", "#d4946e"]
HAIR = ["#22172a", "#3b2319", "#5a3525", "#1b1626", "#7a4928"]
PAIRS = [
    (PURPLE, PERIWINKLE),
    ("#6366f1", "#22d3ee"),
    (BLUE_D, ICE),
    ("#34d399", "#3b82f6"),
    ("#a78bfa", "#38bdf8"),
    ("#f59e0b", "#ef4444"),
    ("#14b8a6", "#6366f1"),
]


def f(v):
    s = ("%.2f" % v).rstrip("0").rstrip(".")
    return "0" if s in ("", "-0") else s


BASE_DEFS = (
    '<linearGradient id="gBrand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (BLUE, PURPLE_D)
    + '<linearGradient id="gCreator" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (PERIWINKLE, PURPLE)
    + '<linearGradient id="gAccent" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="%s"/><stop offset=".52" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (BLUE, PURPLE, PERIWINKLE)
    + '<linearGradient id="gPanel" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#30265f"/><stop offset="1" stop-color="#171230"/></linearGradient>'
    + '<linearGradient id="gPanelHi" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#3b2e74"/><stop offset="1" stop-color="#1d1640"/></linearGradient>'
    + '<linearGradient id="gStroke" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4b5fd" stop-opacity=".62"/><stop offset=".55" stop-color="#9b5cf6" stop-opacity=".26"/><stop offset="1" stop-color="#5b9dff" stop-opacity=".3"/></linearGradient>'
    + '<linearGradient id="gSpot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8b8ff" stop-opacity=".38"/><stop offset="1" stop-color="#9b5cf6" stop-opacity="0"/></linearGradient>'
    + '<linearGradient id="gSweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
    + '<radialGradient id="rP"><stop offset="0" stop-color="#9b5cf6" stop-opacity=".55"/><stop offset="1" stop-color="#9b5cf6" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="rPeri"><stop offset="0" stop-color="%s" stop-opacity=".48"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient>' % (PERIWINKLE, PERIWINKLE)
    + '<radialGradient id="rB"><stop offset="0" stop-color="#5b9dff" stop-opacity=".48"/><stop offset="1" stop-color="#5b9dff" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="rGlass" cx=".3" cy=".25" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
    + '<filter id="fSh" x="-25%" y="-25%" width="150%" height="165%" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="14" stdDeviation="13" flood-color="#05030d" flood-opacity=".6"/></filter>'
    + '<filter id="fGl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7"/></filter>'
    + '<clipPath id="avClip"><circle cx="32" cy="32" r="32"/></clipPath>'
)

STYLE = (
    "<style>"
    ".nb{transform-box:fill-box;transform-origin:50% 50%}"
    ".nbb{transform-box:fill-box;transform-origin:50% 100%}"
    ".nbl{transform-box:fill-box;transform-origin:0% 50%}"
    "@keyframes kFl{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}"
    "@keyframes kFl2{0%,100%{transform:translate(0,0)}50%{transform:translate(5px,-7px)}}"
    "@keyframes kFls{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}"
    "@keyframes kPulse{0%,100%{opacity:.55;transform:scale(.95)}50%{opacity:1;transform:scale(1.05)}}"
    "@keyframes kPing{0%{opacity:.7;transform:scale(.55)}100%{opacity:0;transform:scale(1.9)}}"
    "@keyframes kFlow{to{stroke-dashoffset:-100}}"
    "@keyframes kTwk{0%,100%{opacity:.2;transform:scale(.6)}50%{opacity:1;transform:scale(1.15)}}"
    "@keyframes kGrow{from{transform:scaleY(.3)}to{transform:scaleY(1)}}"
    "@keyframes kSpin{to{transform:rotate(360deg)}}"
    "@keyframes kBlink{0%,100%{opacity:.2}50%{opacity:1}}"
    "@keyframes kSweep{0%{transform:translateX(-120px)}55%,100%{transform:translateX(420px)}}"
    "@keyframes kTypew{from{transform:scaleX(.25)}to{transform:scaleX(1)}}"
    "@keyframes kSwing{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}"
    "@keyframes kRing{from{stroke-dashoffset:230}to{stroke-dashoffset:60}}"
    "@keyframes kNudge{0%,100%{transform:translateX(0)}50%{transform:translateX(4px)}}"
    "@keyframes kDrift{0%,100%{transform:translate(0,0)}25%{transform:translate(16px,-9px)}50%{transform:translate(-4px,-16px)}75%{transform:translate(-16px,7px)}}"
    "@keyframes kSlide{0%,8%{opacity:0;transform:translateY(-22px)}20%,72%{opacity:1;transform:translateY(0)}86%,100%{opacity:0;transform:translateY(-8px)}}"
    "@keyframes kPlane{0%{opacity:0;transform:translate(0,0) rotate(-14deg) scale(.6)}10%{opacity:1}50%{transform:translate(30px,-46px) rotate(-44deg) scale(1)}82%{opacity:1;transform:translate(60px,-76px) rotate(-30deg) scale(.95)}100%{opacity:0;transform:translate(72px,-86px) rotate(-20deg) scale(.5)}}"
    "@keyframes kBar{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.62)}}"
    "@media (prefers-reduced-motion:no-preference){"
    ".fl{animation:kFl 7s ease-in-out infinite}"
    ".fl2{animation:kFl2 9s ease-in-out -3s infinite}"
    ".fls{animation:kFls 6s ease-in-out infinite}"
    ".pulse{animation:kPulse 3.6s ease-in-out infinite}"
    ".ping{animation:kPing 3.8s ease-out infinite}"
    ".flow{animation:kFlow 2.8s linear infinite}"
    ".twk{animation:kTwk 4.2s ease-in-out infinite}"
    ".grow{animation:kGrow 3.8s cubic-bezier(.45,0,.2,1) infinite alternate}"
    ".bar{animation:kBar 4.6s ease-in-out infinite}"
    ".spin{animation:kSpin 46s linear infinite}"
    ".spinr{animation:kSpin 46s linear infinite reverse}"
    ".blink{animation:kBlink 1.5s ease-in-out infinite}"
    ".sweep{animation:kSweep 6.5s ease-in-out infinite}"
    ".typew{animation:kTypew 5s cubic-bezier(.45,0,.2,1) infinite alternate}"
    ".swing{animation:kSwing 9s ease-in-out infinite alternate}"
    ".ringfill{animation:kRing 6s ease-in-out infinite alternate}"
    ".nudge{animation:kNudge 1.8s ease-in-out infinite}"
    ".drift{animation:kDrift 18s ease-in-out infinite}"
    ".slide{animation:kSlide 9s ease-in-out infinite}"
    ".plane{animation:kPlane 7s ease-in-out infinite}"
    "}"
    "</style>"
)


STATIC_STYLE = "<style>.ping{opacity:.35}path.twk{opacity:.85}.flow,.sweep{display:none}.plane{transform:translate(30px,-46px) rotate(-44deg)}</style>"


class Scene:
    def __init__(self, key, w, h, label):
        self.key, self.w, self.h, self.label = key, w, h, label
        self.body = []
        self.grads = {}
        self.defs = []

    def add(self, *parts):
        self.body.extend(parts)
        return self

    def grad(self, c1, c2, x2=1, y2=1):
        k = (c1, c2, x2, y2)
        if k not in self.grads:
            self.grads[k] = "g%d" % (len(self.grads) + 1)
        return self.grads[k]

    def svg(self, animated=True):
        extra = "".join(
            '<linearGradient id="%s" x1="0" y1="0" x2="%s" y2="%s"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
            % (gid, x2, y2, c1, c2)
            for (c1, c2, x2, y2), gid in self.grads.items()
        )
        w, h = self.w, self.h
        # Glows fade out towards the image edges so they never end in a hard rectangular cut.
        fade = (
            '<radialGradient id="rFade" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>'
            '<mask id="edgeFade" maskUnits="userSpaceOnUse" x="0" y="0" width="%d" height="%d"><rect width="%d" height="%d" fill="url(#rFade)"/></mask>' % (w, h, w, h)
        )
        glows = [p for p in self.body if p.startswith("<circle data-glow")]
        rest = [p for p in self.body if not p.startswith("<circle data-glow")]
        body = '<g mask="url(#edgeFade)">' + "".join(glows).replace(' data-glow="1"', "") + "</g>" + "".join(rest)
        return (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">' % (w, h, w, h)
            + "<title>%s</title>" % self.label
            + "<defs>" + BASE_DEFS + fade + extra + "".join(self.defs) + "</defs>"
            + (STYLE if animated else STATIC_STYLE)
            + body
            + "</svg>"
        )


# ---------- icons (hand-drawn on a 24x24 grid) ----------
ICONS = {
    "search": '<circle cx="10.5" cy="10.5" r="6.4"/><path d="M15.4 15.4 20.6 20.6"/>',
    "heart": '<path d="M12 20.2C5.4 15.4 3.2 12.3 3.2 9.2 3.2 6.8 5 5 7.2 5c1.9 0 3.5 1 4.8 2.9C13.3 6 14.9 5 16.8 5 19 5 20.8 6.8 20.8 9.2c0 3.1-2.2 6.2-8.8 11z"/>',
    "play": '<rect x="3" y="5" width="18" height="14" rx="4.2"/><path d="M10.2 9.3 15.2 12l-5 2.7z" fill="CUR" stroke="none"/>',
    "chat": '<path d="M6 5h12a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 17h-6.2l-4.3 3.3V17H6a2.5 2.5 0 0 1-2.5-2.5v-7A2.5 2.5 0 0 1 6 5z"/>',
    "check": '<path d="M5 12.6l4.3 4.2L19 7.3"/>',
    "lock": '<rect x="5" y="10.5" width="14" height="10" rx="2.6"/><path d="M8.2 10.5V8.2a3.8 3.8 0 0 1 7.6 0v2.3"/><circle cx="12" cy="15.5" r="1.4" fill="CUR" stroke="none"/>',
    "shield": '<path d="M12 3.2 19.2 6v5.4c0 4.3-3.2 7.6-7.2 9.4-4-1.8-7.2-5.1-7.2-9.4V6z"/>',
    "send": '<path d="M3.5 11.6 20.5 3.6l-6.6 17-2.9-7z"/><path d="M11 13.6 20.5 3.6"/>',
    "chart": '<rect x="4" y="12.5" width="4" height="7.5" rx="1.2"/><rect x="10" y="7.5" width="4" height="12.5" rx="1.2"/><rect x="16" y="4" width="4" height="16" rx="1.2"/>',
    "tag": '<path d="M4.5 4.5h7.6l7.4 7.4-7.6 7.6-7.4-7.4z"/><circle cx="8.6" cy="8.6" r="1.3" fill="CUR" stroke="none"/>',
    "megaphone": '<path d="M4 10.2v3.6h3l7 4.4V5.8l-7 4.4z"/><path d="M17.4 9a4.4 4.4 0 0 1 0 6M19.9 6.4a8 8 0 0 1 0 11.2"/>',
    "star": '<path d="M12 3.4l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.3 6.9 19.2 8 13.4 3.7 9.4l5.8-.7z"/>',
    "user": '<circle cx="12" cy="8.2" r="3.6"/><path d="M4.8 20c.6-3.7 3.4-5.7 7.2-5.7s6.6 2 7.2 5.7"/>',
    "users": '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.2 19c.5-3.4 2.8-5 5.8-5s5.3 1.6 5.8 5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16.5 14.2c2.6.1 4.1 1.6 4.4 4.3"/>',
    "bell": '<path d="M6.2 16.6v-5.1a5.8 5.8 0 0 1 11.6 0v5.1l1.7 2H4.5z"/><path d="M10 21h4"/>',
    "clock": '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2V12l3.2 2"/>',
    "doc": '<path d="M7 3.5h7l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M14 3.5V8h4.5M8.6 12.5h6.8M8.6 16h4.6"/>',
    "camera": '<rect x="3" y="7" width="18" height="12.5" rx="3"/><path d="M8.5 7l1.4-2.5h4.2L15.5 7"/><circle cx="12" cy="13.2" r="3.4"/>',
    "trend": '<path d="M3.5 17.2 9.5 11l3.6 3.6 7.4-7.8"/><path d="M15.6 6.8h4.9v4.9"/>',
    "bolt": '<path d="M13.6 3 5.6 13.2h5.2L9.9 21l8.2-10.4h-5.4z"/>',
    "filter": '<path d="M4 5.2h16l-6 7.2v6.4l-4-2v-4.4z"/>',
    "sliders": '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2.2" fill="KNOB"/><circle cx="15.5" cy="12" r="2.2" fill="KNOB"/><circle cx="8" cy="17" r="2.2" fill="KNOB"/>',
    "ban": '<circle cx="12" cy="12" r="8.6"/><path d="M6 6l12 12"/>',
    "inbox": '<path d="M4 13.5l2.4-7a1.6 1.6 0 0 1 1.5-1.1h8.2a1.6 1.6 0 0 1 1.5 1.1l2.4 7v4.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z"/><path d="M4 13.5h4.5l1.2 2.3h4.6l1.2-2.3H20"/>',
    "calendar": '<rect x="4" y="5.5" width="16" height="14.5" rx="2.6"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4"/>',
    "loop": '<path d="M19.2 9A7.6 7.6 0 0 0 5.4 10"/><path d="M5 4.6v5.4h5.4"/><path d="M4.8 15a7.6 7.6 0 0 0 13.8-1"/><path d="M19 19.4V14h-5.4"/>',
    "coin": '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.6"/>',
    "music": '<path d="M9.2 17.4V6.6l9.6-2v10.8"/><circle cx="6.8" cy="17.6" r="2.4"/><circle cx="16.4" cy="15.4" r="2.4"/>',
    "store": '<path d="M4 9.2l1.7-4.7h12.6L20 9.2"/><path d="M4 9.2c0 1.7 1.3 3 2.7 3s2.6-1.3 2.6-3c0 1.7 1.2 3 2.7 3s2.7-1.3 2.7-3c0 1.7 1.2 3 2.6 3S20 10.9 20 9.2"/><path d="M5.5 12.2v7.3h13v-7.3"/><path d="M10 19.5v-3.8h4v3.8"/>',
    "arrow": '<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "eye": '<path d="M2.8 12S6.2 6.2 12 6.2 21.2 12 21.2 12 17.8 17.8 12 17.8 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.8"/>',
    "key": '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17.5 12v3.2M20.8 12v2.4"/>',
}


def icon(name, x, y, size=24, color=LILAC, sw=1.9, knob="#1b1630", fill="none"):
    body = ICONS[name].replace("CUR", color).replace("KNOB", knob)
    return (
        '<g transform="translate(%s %s) scale(%s)" fill="%s" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round">%s</g>'
        % (f(x), f(y), f(size / 24.0), fill, color, f(sw), body)
    )


# ---------- primitives ----------
def group(x, y, inner, cls="", style=""):
    c = ' class="%s"' % cls if cls else ""
    s = ' style="%s"' % style if style else ""
    return '<g%s%s><g transform="translate(%s %s)">%s</g></g>' % (c, s, f(x), f(y), inner)


def fl(cls, inner, delay=0):
    return '<g class="%s" style="animation-delay:%ss">%s</g>' % (cls, f(delay), inner)


def panel(x, y, w, h, r=18, hi=False, shadow=True, stroke="url(#gStroke)"):
    fill = "url(#gPanelHi)" if hi else "url(#gPanel)"
    flt = ' filter="url(#fSh)"' if shadow else ""
    return (
        '<g%s><rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/></g>' % (flt, f(x), f(y), f(w), f(h), f(r), fill)
        + '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="none" stroke="%s" stroke-width="1.2"/>'
        % (f(x + 0.6), f(y + 0.6), f(w - 1.2), f(h - 1.2), f(r - 0.6), stroke)
        + '<path d="M%s %sH%s" stroke="rgba(255,255,255,.2)" stroke-width="1" stroke-linecap="round"/>'
        % (f(x + r), f(y + 1.2), f(x + w - r))
    )


def ln(x, y, w, h=6, op=0.3, color=LILAC, cls="", style=""):
    c = ' class="%s"' % cls if cls else ""
    s = ' style="%s"' % style if style else ""
    return '<rect%s%s x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" opacity="%s"/>' % (
        c, s, f(x), f(y), f(w), f(h), f(h / 2.0), color, op,
    )


def pill(x, y, w, h, fill, stroke=None, sw=1, op=1, cls="", style=""):
    st = ' stroke="%s" stroke-width="%s"' % (stroke, sw) if stroke else ""
    c = ' class="%s"' % cls if cls else ""
    s = ' style="%s"' % style if style else ""
    return '<rect%s%s x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"%s opacity="%s"/>' % (
        c, s, f(x), f(y), f(w), f(h), f(h / 2.0), fill, st, op,
    )


def rrect(x, y, w, h, r, fill, stroke=None, sw=1, op=1, cls="", style=""):
    st = ' stroke="%s" stroke-width="%s"' % (stroke, sw) if stroke else ""
    c = ' class="%s"' % cls if cls else ""
    s = ' style="%s"' % style if style else ""
    return '<rect%s%s x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"%s opacity="%s"/>' % (
        c, s, f(x), f(y), f(w), f(h), f(r), fill, st, op,
    )


def circ(cx, cy, r, fill="none", stroke=None, sw=1, op=1, cls="", style="", extra=""):
    st = ' stroke="%s" stroke-width="%s"' % (stroke, sw) if stroke else ""
    c = ' class="%s"' % cls if cls else ""
    s = ' style="%s"' % style if style else ""
    return '<circle%s%s cx="%s" cy="%s" r="%s" fill="%s"%s opacity="%s"%s/>' % (
        c, s, f(cx), f(cy), f(r), fill, st, op, (" " + extra) if extra else "",
    )


def glow(cx, cy, r, grad="rP", op=1, cls="pulse nb", delay=0):
    return '<circle data-glow="1" class="%s" style="animation-delay:%ss" cx="%s" cy="%s" r="%s" fill="url(#%s)" opacity="%s"/>' % (
        cls, f(delay), f(cx), f(cy), f(r), grad, op,
    )


def spark(x, y, s=1.0, color="#fff", delay=0):
    return (
        '<g transform="translate(%s %s) scale(%s)"><path class="twk nb" style="animation-delay:%ss" d="M0-6 1.7-1.7 6 0 1.7 1.7 0 6-1.7 1.7-6 0-1.7-1.7z" fill="%s"/></g>'
        % (f(x), f(y), f(s), f(delay), color)
    )


def dot(x, y, r=2, color=LILAC, op=0.7, delay=0):
    return '<circle class="twk nb" style="animation-delay:%ss" cx="%s" cy="%s" r="%s" fill="%s" opacity="%s"/>' % (f(delay), f(x), f(y), f(r), color, op)


def link(d, base="rgba(196,181,253,.28)", hot=BLUE, w=1.6, delay=0, dash="7 93", sw=2.4):
    """A connection line with a travelling light pulse (pathLength is normalised to 100)."""
    return (
        '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (d, base, f(w))
        + '<path class="flow" style="animation-delay:%ss" d="%s" pathLength="100" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-dasharray="%s"/>'
        % (f(delay), d, hot, f(sw), dash)
    )


def gauge(cx, cy, r, pct, grad="url(#gAccent)", sw=4, track="rgba(255,255,255,.1)"):
    c = 6.2832 * r
    return (
        circ(cx, cy, r, "none", track, sw)
        + '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-dasharray="%s %s" transform="rotate(-90 %s %s)"/>'
        % (f(cx), f(cy), f(r), grad, sw, f(c * pct), f(c), f(cx), f(cy))
    )


# ---------- people & brands ----------
def avatar(sc, cx, cy, r, pair, i=0, op=1):
    gid = sc.grad(pair[0], pair[1])
    skin = SKIN[i % 5]
    hair = HAIR[(i * 2 + 1) % 5]
    long_hair = i % 2 == 0
    hb = '<path d="M16 24c0-11 7-18 16-18s16 7 16 18v15H16z" fill="%s"/>' % hair if long_hair else ""
    ht = (
        '<path d="M18 23c1-8 7-13 14-13s13 5 14 13c-4-4-9-5-14-5s-10 1-14 5z" fill="%s"/>' % hair
        if long_hair
        else '<path d="M19 24c0-8 5.5-13.5 13-13.5S45 16 45 24c-2.5-3.5-7-5.5-13-5.5S21.5 20.5 19 24z" fill="%s"/>' % hair
    )
    return (
        '<g transform="translate(%s %s) scale(%s)" opacity="%s">' % (f(cx - r), f(cy - r), f(r / 32.0), op)
        + '<g clip-path="url(#avClip)"><rect width="64" height="64" fill="url(#%s)"/>' % gid
        + '<circle cx="50" cy="14" r="18" fill="rgba(255,255,255,.16)"/>' + hb
        + '<path d="M12 64c2.8-11.5 10.5-17 20-17s17.2 5.5 20 17z" fill="rgba(19,15,31,.78)"/>'
        + '<rect x="28" y="36" width="8" height="10" rx="4" fill="%s"/>' % skin
        + '<circle cx="32" cy="27" r="11" fill="%s"/>' % skin + ht + "</g>"
        + '<circle cx="32" cy="32" r="31.1" fill="none" stroke="rgba(255,255,255,.24)" stroke-width="1.6"/></g>'
    )


def glyph(kind, s):
    c = "rgba(255,255,255,.95)"
    if kind == "ring":
        inner = '<circle cx="32" cy="32" r="12.5" fill="none" stroke="%s" stroke-width="5.2"/><circle cx="32" cy="32" r="3.4" fill="%s"/>' % (c, c)
    elif kind == "bolt":
        inner = '<path d="M35.5 13 21.5 35.5h9.5L28 51l15-24h-10.5z" fill="%s"/>' % c
    elif kind == "leaf":
        inner = '<path d="M19 44c0-14.5 8.5-23 25-23 0 15.5-7.5 25-22 25z" fill="%s"/><path d="M19.5 47c6-8.5 12.5-13.5 21-17.5" stroke="rgba(70,40,140,.5)" stroke-width="2.6" fill="none" stroke-linecap="round"/>' % c
    elif kind == "wave":
        inner = ''.join('<path d="M16 %d q8 -9 16 0 t16 0" fill="none" stroke="%s" stroke-width="4.4" stroke-linecap="round" opacity="%s"/>' % (y, c, o) for y, o in ((24, 1), (33, .78), (42, .55)))
    elif kind == "cube":
        inner = ('<path d="M32 14 47 22.5v17L32 48 17 39.5v-17z" fill="none" stroke="%s" stroke-width="4" stroke-linejoin="round"/>' % c
                 + '<path d="M17 22.5 32 31l15-8.5M32 31v17" fill="none" stroke="%s" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" opacity=".8"/>' % c)
    elif kind == "drop":
        inner = '<path d="M32 14c8 10.5 12.5 16.5 12.5 23a12.5 12.5 0 0 1-25 0c0-6.5 4.5-12.5 12.5-23z" fill="%s"/><path d="M26 38a7 7 0 0 0 5 6.5" stroke="rgba(70,40,140,.45)" stroke-width="2.8" fill="none" stroke-linecap="round"/>' % c
    else:
        inner = ""
    return '<g transform="scale(%s)">%s</g>' % (f(s / 64.0), inner)


def brand_tile(sc, x, y, s, c1, c2, kind):
    gid = sc.grad(c1, c2)
    r = s * 0.28
    return (
        '<g transform="translate(%s %s)">' % (f(x), f(y))
        + '<rect width="%s" height="%s" rx="%s" fill="url(#%s)"/>' % (f(s), f(s), f(r), gid)
        + '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="none" stroke="rgba(255,255,255,.26)" stroke-width="1.2"/>'
        % (f(s * 0.06), f(s * 0.06), f(s * 0.88), f(s * 0.88), f(r * 0.82))
        + '<circle cx="%s" cy="%s" r="%s" fill="rgba(255,255,255,.13)"/>' % (f(s * 0.72), f(s * 0.28), f(s * 0.2))
        + glyph(kind, s) + "</g>"
    )


def badge(sc, cx, cy, r, name, grad="gBrand", color=WHITE, ring=True, sw=2):
    out = '<circle cx="%s" cy="%s" r="%s" fill="url(#%s)"/>' % (f(cx), f(cy), f(r), grad)
    if ring:
        out += '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1.2"/>' % (f(cx), f(cy), f(r - 1.6))
    s = r * 1.1
    out += icon(name, cx - s / 2.0, cy - s / 2.0, s, color, sw)
    return out


def check_badge(cx, cy, r=9):
    return (
        '<circle cx="%s" cy="%s" r="%s" fill="%s"/>' % (f(cx), f(cy), f(r), GREEN)
        + '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>' % (f(cx), f(cy), f(r - 1.4))
        + icon("check", cx - r * 0.56, cy - r * 0.56, r * 1.12, "#0b3d2c", 2.6)
    )


def write(sc, outdir):
    """Write the animated SVG plus a motion-free twin (`<key>-static.svg`) for reduced-motion visitors."""
    import os
    path = os.path.join(outdir, sc.key + ".svg")
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(sc.svg(True))
    with open(os.path.join(outdir, sc.key + "-static.svg"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(sc.svg(False))
    return path
