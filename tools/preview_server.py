import argparse
from copy import deepcopy
from datetime import datetime, timezone
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import threading
from urllib.parse import parse_qs, unquote, urlsplit
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
ROLES = ("guest", "brand", "creator")
MEMBERS = {
    "brand": {"id": 1, "role": "brand", "displayName": "Northstar Coffee", "email": "brand@example.com"},
    "creator": {"id": 2, "role": "creator", "displayName": "Mara Vale", "email": "creator@example.com"},
}
CREATOR = {
    "displayName": "Mara Vale",
    "bio": "Small stories about good food, ordinary places and the people behind them.",
    "instagramHandle": "@maravale_demo",
    "youTubeHandle": "@maravale_demo",
    "tikTokHandle": "",
    "facebookHandle": "",
    "ageGroups": ["25–34"],
    "niches": ["Food & Cooking", "Photography"],
    "promoteCategories": [],
}


def listing(identifier, owner, role, title, description, platform, fmt, total, spots=2, own=False):
    return dict(id=identifier, ownerName=owner, ownerRole=role, title=title, description=description,
                platform=platform, format=fmt, totalMinor=total, spotCount=spots, currency="RON",
                status="open", own=own)


LISTINGS = [
    listing("weekend-brew", "Northstar Coffee", "brand", "The Weekend Brew",
            "Film a warm Sunday espresso ritual and two ways to brew our seasonal Ethiopian roast.",
            "instagram", "Reel + 2 Stories", 120000, own=True),
    listing("city-weekend", "Atlas Weekend", "brand", "A Weekend in the City",
            "Share a curated neighbourhood itinerary with independent cafés, bookstores and design stops.",
            "tiktok", "TikTok video (45–60s)", 145000),
    listing("focus-desk", "Forma Studio", "brand", "The Focus Desk Upgrade",
            "Integrate our low-profile aluminum dock and desk lamp into a real creator workday breakdown.",
            "youtube", "YouTube integration", 210000, 1),
    listing("studio-audio", "Aether Audio", "brand", "Studio Headphones Field Test",
            "Capture your honest editing or travel audio workflow with our wireless reference headphones.",
            "youtube", "60s Mid-roll + Community post", 85000, 2),
    listing("short-video", "Iris Sketch", "creator", "Cinematic product short-form cut",
            "Natural-light vertical reel tailored for specialty food, studio gear or independent design brands.",
            "instagram", "1 Reel + Raw hooks", 95000, 1),
    listing("creator-pack", "Andrei TechLab", "creator", "Deep-dive tech & desk setup integration",
            "Hands-on benchmark and clean b-roll showcase in a dedicated gear review episode.",
            "youtube", "Dedicated 90s segment", 180000, 1),
]
LISTINGS[3]["currency"] = "EUR"
LISTINGS[5]["currency"] = "EUR"
STAMP = "2026-12-10T12:00:00Z"
NEGOTIATIONS = {
    "brew-mara": dict(id="brew-mara", listingId="weekend-brew", creator="Mara Vale", ourCreator=True, status="agreed", entries=[
        dict(id="brew-offer", sequence=1, kind="offer", role="creator", text="A quiet morning routine and a simple brew comparison.",
             totalMinor=120000, spotCount=2, createdAt=STAMP),
        dict(id="brew-accept", sequence=2, kind="accepted", role="brand", offerId="brew-offer", createdAt=STAMP),
        dict(id="brew-message", sequence=3, kind="message", role="brand",
             text="Love the quiet morning angle. Could you send a first cut by Friday?", createdAt=STAMP),
        dict(id="brew-response", sequence=4, kind="message", role="creator",
             text="Friday works. I'll share a private link when the first cut is ready.", createdAt=STAMP),
    ]),
    "brew-leo": dict(id="brew-leo", listingId="weekend-brew", creator="Leo Draft", ourCreator=False, status="waiting", entries=[
        dict(id="leo-offer", sequence=1, kind="offer", text="One outdoor cut and a tabletop version.", role="creator",
             totalMinor=135000, spotCount=2, createdAt=STAMP)
    ]),
}
CATALOGUE = [
    dict(displayName=name, niches=niches, bio=bio, channels=[
        dict(platform="Instagram", handle=handle, followers=count, rounded=True, checkedOn="Sample",
             url="https://example.com/", sourceUrl="https://example.com/")
    ])
    for (name, niches, bio, handle, count) in [
        ("Cristian Vasile", ["Gaming", "Technology"], "High-energy PC hardware benchmarks, setup tours and multiplayer highlights.", "@cristivgames_demo", 610000),
        ("Maria Popescu", ["Fashion & Style", "Lifestyle"], "Capsule wardrobe styling, seasonal lookbooks and studio behind-the-scenes.", "@mariapopescu_demo", 420000),
        ("Larisa Nistor", ["Photography", "Art & Design"], "Natural-light portrait photographer sharing color grading and lens field notes.", "@larisaframes_demo", 340000),
        ("Ana Marin", ["Travel", "Photography"], "Slow-travel filmmaker documenting scenic European rail routes and boutique stays.", "@anamarin_demo", 290000),
        ("Elena Constantin", ["Food & Cooking", "Home & Decor"], "20-minute Mediterranean weeknight meals, espresso rituals and hosting ideas.", "@elenacooks_demo", 185000),
        ("Andrei Dumitrescu", ["Technology", "Education"], "Software engineer reviewing laptops, studio audio and clean developer desks.", "@andreitech_demo", 142000),
        ("Simona Dinu", ["Automotive", "Travel"], "EV road-trip tests and practical mountain highway reviews across Romania.", "@simonadrives_demo", 118000),
        ("Robert Toma", ["Home & Decor", "DIY & Crafts"], "Small-space apartment transformations, warm lighting and modular shelving.", "@robertspaces_demo", 76000),
        ("Vlad Georgescu", ["Finance & Business", "Education"], "Clear personal finance breakdowns, ETF basics and freelancer workflows.", "@vladfinances_demo", 68000),
        ("Ioana Radu", ["Beauty & Skincare", "Fitness & Health"], "Ingredient-led barrier skincare routines and SPF texture comparisons.", "@ioanaskin_demo", 54000),
        ("Iris Sketch", ["DIY & Crafts", "Photography"], "Editorial studio maker crafting ceramics, paper goods and tabletop visuals.", "@iris_sketch_demo", 48000),
        ("Mara Vale", ["Food & Cooking", "Photography"], "Small stories about specialty roasters, independent bakeries and local craft.", "@maravale_demo", 26500),
    ]
]
SESSIONS = {}
LOCK = threading.Lock()


class APIError(Exception):
    def __init__(self, status, message, **extra):
        self.status = status
        self.payload = {"error": message, **extra}


def owned(item, role):
    return item["own"] and item["ownerRole"] == role


def visible(thread, item, role):
    return owned(item, role) or thread.get("initiatorRole") == role or (role == "creator" and thread["ourCreator"])


def partner_name(thread, item, role):
    if item["ownerRole"] == "creator":
        return MEMBERS["brand"]["displayName"] if role == "creator" else item["ownerName"]
    return thread["creator"] if role == "brand" else item["ownerName"]


def serialize(item, role, state):
    data = {key: value for key, value in item.items() if key != "own"}
    data["isMine"] = owned(item, role)
    if role in ("creator", "brand") and (role == "creator" or item["ownerRole"] == "creator"):
        data["negotiationId"] = next((thread["id"] for thread in state["threads"].values()
                                      if thread["listingId"] == item["id"] and visible(thread, item, role)), None)
    return data


def serialize_thread(thread, item, role, state, before=None):
    timeline = [{**entry, "isMine": entry["role"] == role} for entry in thread["entries"]]
    offer = next(entry for entry in reversed(timeline) if entry["kind"] == "offer")
    entries = [entry for entry in timeline if before is None or entry["sequence"] < before][-30:]
    return dict(id=thread["id"], listing=serialize(item, role, state), partnerName=partner_name(thread, item, role),
                revision=len(timeline), entries=entries, hasMore=bool(entries and entries[0]["sequence"] > 1),
                canSendMessage=item["ownerRole"] == "creator" or thread["status"] == "agreed", agreement=offer if thread["status"] == "agreed" else None,
                currentOffer=offer if thread["status"] == "waiting" else None)


def amount_terms(data):
    try:
        amount = int(data["totalMinor"])
        spots = int(data["spotCount"])
    except (TypeError, ValueError, KeyError) as error:
        raise APIError(400, "Enter a total and a number of spots.") from error
    if not 1 <= spots <= 100 or not spots <= amount <= 100_000_000:
        raise APIError(400, "Check the offer amount and spot count.")
    return dict(totalMinor=amount, spotCount=spots)


def text_field(data, key, limit, required=True):
    value = data.get(key, "")
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()):
        raise APIError(400, f"Check the {key} field.")
    return value.strip()


def route(method, path, query, state, data):
    role = state["role"]
    threads = state["threads"]
    listings = state["listings"]
    arg = lambda key: query.get(key, [""])[0]

    def require_role(*allowed):
        if role not in allowed:
            raise APIError(401 if role == "guest" else 403, "Switch to the appropriate sample account.")

    def get_listing(identifier):
        item = next((record for record in listings if record["id"] == identifier), None)
        if item is None:
            raise APIError(404, "Listing not found.")
        return item

    def add_entry(thread, kind, **fields):
        event = dict(id=uuid4().hex, sequence=len(thread["entries"])+1, kind=kind, role=role,
                     createdAt=datetime.now(timezone.utc).isoformat(), **fields)
        thread["entries"].append(event)

    if path == ["preview", "session"]:
        if method == "POST":
            if data.get("role") not in ROLES:
                raise APIError(400, "Choose Guest, Brand or Creator.")
            state["role"] = data["role"]
        return {"role": state["role"]}
    if path == ["auth", "me"] and method == "GET":
        require_role("creator", "brand")
        return MEMBERS[role]
    if path == ["auth", "logout"] and method == "POST":
        state["role"] = "guest"
        return {"status": "signed out"}
    if path in (["auth", "login"], ["auth", "register"]):
        raise APIError(400, "This local redesign does not accept credentials. Use the Brand or Creator preview buttons.")
    if path in (["creators"], ["brands"]) and method == "GET":
        return []
    if path == ["demo", "creators"] and method == "GET":
        return CATALOGUE
    if path == ["creators", "me"]:
        require_role("creator")
        if method == "PUT":
            state["profile"] = {
                key: (text_field(data, key, 1000, False) if isinstance(initial, str)
                      else [item for item in data.get(key, []) if isinstance(item, str) and len(item) <= 100][:30]
                      if isinstance(data.get(key), list) else [])
                for key, initial in CREATOR.items()
            }
        return state["profile"]

    if path == ["listings"]:
        if method == "POST":
            require_role("brand", "creator")
            try:
                if role == "creator":
                    data["totalMinor"] = int(data["pricePerSpotMinor"]) * int(data["spotCount"])
            except (TypeError, ValueError, KeyError) as error:
                raise APIError(400, "Enter a price and a number of spots.") from error
            terms = amount_terms(data)
            platform, currency = data.get("platform"), data.get("currency")
            if platform not in ("instagram", "youtube", "tiktok", "facebook") or currency not in ("RON", "EUR"):
                raise APIError(400, "Choose a platform and currency.")
            item = listing(uuid4().hex, MEMBERS[role]["displayName"], role, text_field(data, "title", 100),
                           text_field(data, "description", 1600), platform, text_field(data, "format", 80),
                           terms["totalMinor"], terms["spotCount"], True)
            item["currency"] = currency
            listings.insert(0, item)
            return serialize(item, role, state)
        mine = arg("mine") == "true"
        if mine:
            require_role("creator", "brand")
        filtered = [item for item in listings if (not mine or owned(item, role))
                    and (not arg("role") or item["ownerRole"] == arg("role"))
                    and all(not arg(key) or item[key] == arg(key) for key in ("platform", "currency", "status"))
                    and (mine or item["status"] == "open")
                    and (not arg("q") or arg("q").lower() in (item["title"] + " " + item["ownerName"] + " " + item["format"]).lower())]
        offset = int(arg("offset")) if arg("offset").isdigit() else 0
        return dict(items=[serialize(item, role, state) for item in filtered[offset:offset+12]],
                    hasMore=offset+12 < len(filtered))
    if len(path) >= 2 and path[0] == "listings":
        item = get_listing(path[1])
        if len(path) == 2 and method in ("GET", "PATCH"):
            if method == "PATCH":
                if not owned(item, role):
                    raise APIError(403, "Only the owner can close a listing.")
                if data.get("status") != "closed":
                    raise APIError(400, "Only closing is supported in the sample.")
                item["status"] = "closed"
            return serialize(item, role, state)
        if path[2:] == ["applications"] and method == "GET":
            require_role("brand")
            if not owned(item, role):
                raise APIError(403, "Only the owner can view applications.")
            results = []
            for thread in threads.values():
                if thread["listingId"] != item["id"]:
                    continue
                offer = next(entry for entry in reversed(thread["entries"]) if entry["kind"] == "offer")
                results.append(dict(id=thread["id"], creatorName=thread["creator"],
                                    status={"agreed": "accepted", "waiting": "pending", "declined": "awaiting_update"}[thread["status"]],
                                    offer={**offer, "note": offer["text"]}))
            return results
        if path[2:] == ["negotiations"] and method == "POST":
            require_role("creator" if item["ownerRole"] == "brand" else "brand")
            if item["status"] != "open":
                raise APIError(400, "This listing is closed.")
            existing = next((thread for thread in threads.values()
                             if thread["listingId"] == item["id"] and visible(thread, item, role)), None)
            if existing:
                raise APIError(409, "This conversation already exists.", negotiationId=existing["id"])
            terms = amount_terms(data)
            note = text_field(data, "note", 500, False)
            identifier = uuid4().hex
            thread = dict(id=identifier, listingId=item["id"], creator=MEMBERS["creator"]["displayName"],
                          ourCreator=role == "creator", initiatorRole=role, status="waiting", entries=[])
            add_entry(thread, "offer", text=note, **terms)
            threads[identifier] = thread
            return serialize_thread(thread, item, role, state)
    if path and path[0] == "negotiations":
        require_role("creator", "brand")
        if path == ["negotiations", "unread"] and method == "GET":
            return {"count": 0}
        if path == ["negotiations"] and method == "GET":
            summaries = []
            for thread in threads.values():
                item = get_listing(thread["listingId"])
                if visible(thread, item, role):
                    summaries.append(dict(id=thread["id"], partnerName=partner_name(thread, item, role),
                                          listingTitle=item["title"], status=thread["status"], unreadCount=0,
                                          updatedAt=thread["entries"][-1]["createdAt"], isCampaignApplication=item["ownerRole"] == "brand"))
            return summaries
        if len(path) >= 2:
            thread = threads.get(path[1])
            if thread is None:
                raise APIError(404, "Conversation not found.")
            item = get_listing(thread["listingId"])
            if not visible(thread, item, role):
                raise APIError(404, "Conversation not found.")
            if len(path) == 2 and method == "GET":
                return serialize_thread(thread, item, role, state, int(arg("before")) if arg("before").isdigit() else None)
            if path[2:] == ["read"] and method == "POST":
                return {"lastReadSequence": len(thread["entries"])}
            if path[2:] == ["messages"] and method == "POST":
                if item["ownerRole"] == "brand" and thread["status"] != "agreed":
                    raise APIError(409, "Accept the application to unlock chat.")
                add_entry(thread, "message", text=text_field(data, "text", 2000))
                return serialize_thread(thread, item, role, state)
            if path[2:] == ["offers"] and method == "POST":
                if item["ownerRole"] == "brand":
                    require_role("creator")
                if thread["status"] == "agreed":
                    raise APIError(409, "This offer is already agreed.")
                add_entry(thread, "offer", text=text_field(data, "note", 500, False), offerId=data.get("replacesOfferId"),
                          **amount_terms(data))
                thread["status"] = "waiting"
                return serialize_thread(thread, item, role, state)
            if len(path) == 5 and path[2] == "offers" and path[4] == "decision" and method == "POST":
                if item["ownerRole"] == "brand":
                    require_role("brand")
                offer = next(entry for entry in reversed(thread["entries"]) if entry["kind"] == "offer")
                if offer["role"] == role:
                    raise APIError(403, "The other participant must respond to this offer.")
                if thread["status"] != "waiting" or offer["id"] != path[3]:
                    raise APIError(409, "This offer is no longer active.")
                action = data.get("action")
                if action not in ("accept", "decline"):
                    raise APIError(400, "Choose accept or decline.")
                thread["status"] = "agreed" if action == "accept" else "declined"
                add_entry(thread, "accepted" if action == "accept" else "declined", offerId=offer["id"])
                return serialize_thread(thread, item, role, state)
    raise APIError(404, "This endpoint is not part of the local demonstration.")


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        allowed = path == "/" or re.fullmatch(r"/[a-z][a-z-]*\.html", path) or (
            re.fullmatch(r"/(?:css|fonts|img|js)/[a-zA-Z0-9._/-]+", path)
            and all(part not in (".", "..") and not part.startswith(".") for part in path.split("/")[1:]))
        if not allowed or (path != "/" and not (ROOT / path[1:]).is_file()):
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)
        return None

    def api(self):
        url = urlsplit(self.path)
        if not url.path.startswith("/api/"):
            self.send_error(404)
            return
        data = {}
        try:
            if self.command not in ("GET", "HEAD"):
                origin = self.headers.get("Origin")
                if origin and urlsplit(origin).netloc != self.headers.get("Host"):
                    raise APIError(403, "Only same-origin writes are allowed.")
                size = int(self.headers.get("Content-Length", "0"))
                if size < 0 or size > 20000:
                    raise APIError(413, "This local server only accepts small JSON payloads.")
                try:
                    data = json.loads(self.rfile.read(size)) if size else {}
                except (ValueError, UnicodeDecodeError) as error:
                    raise APIError(400, "Invalid JSON.") from error
                if not isinstance(data, dict):
                    raise APIError(400, "Expected a JSON object.")
            cookie = SimpleCookie(self.headers.get("Cookie", ""))
            sid = cookie["kollabri_preview"].value if "kollabri_preview" in cookie else ""
            with LOCK:
                created = sid not in SESSIONS
                if created:
                    sid = uuid4().hex
                    if len(SESSIONS) >= 100:
                        SESSIONS.pop(next(iter(SESSIONS)))
                    SESSIONS[sid] = dict(role="guest", profile=deepcopy(CREATOR), listings=deepcopy(LISTINGS), threads=deepcopy(NEGOTIATIONS))
                try:
                    payload = route(self.command, url.path.split("/")[2:], parse_qs(url.query), SESSIONS[sid], data)
                    status = 200
                except APIError as error:
                    status, payload = error.status, error.payload
        except APIError as error:
            status, payload, created = error.status, error.payload, False
        chunk = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(chunk)))
        if created:
            self.send_header("Set-Cookie", f"kollabri_preview={sid}; Path=/; HttpOnly; SameSite=Strict")
        self.end_headers()
        self.wfile.write(chunk)

    def do_GET(self):
        if self.path.startswith("/api/"):
            self.api()
        else:
            super().do_GET()

    do_POST = do_PUT = do_PATCH = api


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Serve the isolated local Kollabri design preview.")
    parser.add_argument("--port", type=int, default=8740)
    arguments = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", arguments.port), Preview) as server:
        print(f"Preview: http://localhost:{arguments.port}/", flush=True)
        server.serve_forever()
