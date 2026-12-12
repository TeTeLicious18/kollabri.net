"""Local development server for Kollabri (clean URLs + local session API on localhost)."""

import argparse
from email.parser import BytesParser
from email.policy import default as email_default_policy
import hashlib
import json
import re
from datetime import date, datetime, timezone
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import parse_qs, unquote, urlsplit
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
LOCK = Lock()
COOKIE_NAME = "kollabri_dev_sid"


def hash_pw(password: str) -> str:
    return hashlib.sha256(("kollabri-dev:" + password).encode("utf-8")).hexdigest()


DEMO_BRAND_USER_ID = "11111111-1111-4111-8111-111111111111"
DEMO_BRAND_ID = "22222222-2222-4222-8222-222222222222"
DEMO_CREATOR_USER_ID = "33333333-3333-4333-8333-333333333333"
DEMO_CREATOR_ID = "44444444-4444-4444-8444-444444444444"
ELENA_USER_ID = "55555555-5555-4555-8555-555555555551"
ELENA_CREATOR_ID = "55555555-5555-4555-8555-555555555552"
TUDOR_USER_ID = "55555555-5555-4555-8555-555555555553"
TUDOR_CREATOR_ID = "55555555-5555-4555-8555-555555555554"

TODAY_STR = str(date.today())

USERS = {
    DEMO_BRAND_USER_ID: {
        "id": DEMO_BRAND_USER_ID,
        "email": "brand@kollabri.demo",
        "passwordHash": hash_pw("demo-password-123"),
        "role": "brand",
    },
    DEMO_CREATOR_USER_ID: {
        "id": DEMO_CREATOR_USER_ID,
        "email": "creator@kollabri.demo",
        "passwordHash": hash_pw("demo-password-123"),
        "role": "creator",
    },
    ELENA_USER_ID: {
        "id": ELENA_USER_ID,
        "email": "elena@kollabri.demo",
        "passwordHash": hash_pw("demo-password-123"),
        "role": "creator",
    },
    TUDOR_USER_ID: {
        "id": TUDOR_USER_ID,
        "email": "tudor@kollabri.demo",
        "passwordHash": hash_pw("demo-password-123"),
        "role": "creator",
    },
}

BRANDS = {
    DEMO_BRAND_ID: {
        "id": DEMO_BRAND_ID,
        "userId": DEMO_BRAND_USER_ID,
        "companyName": "Northstar Coffee Lab",
        "industry": "Food & Beverage",
        "description": "Specialty coffee roastery in Bucharest crafting seasonal espresso blends and cold-brew cans for creators and busy mornings.",
        "website": "https://northstar.example",
        "location": "Bucharest · Ships Romania & EU",
        "typicalBudget": "1,200 – 2,800 RON + seasonal tasting box",
        "targetTiers": ["Micro (10K–50K)", "Mid-tier (50K–250K)"],
        "targetPlatforms": ["instagram", "tiktok", "youtube"],
        "partnerNiches": ["Food & Cooking", "Lifestyle & Vlogging", "Home & Decor"],
        "photoBytes": None,
        "photoType": None,
        "createdAt": "2026-12-10T09:00:00Z",
    }
}

CREATORS = {
    DEMO_CREATOR_ID: {
        "id": DEMO_CREATOR_ID,
        "userId": DEMO_CREATOR_USER_ID,
        "displayName": "Mara Vale",
        "bio": "Lifestyle & tech filmmaker sharing desk setups, specialty coffee rituals, and high-retention UGC hooks.",
        "instagramHandle": "@maravale.studio",
        "youTubeHandle": "@MaraValeStudio",
        "tikTokHandle": "@maravale",
        "facebookHandle": "",
        "gender": "woman",
        "offersUgc": True,
        "portfolioItems": [
            {
                "id": "pf-mara-1",
                "title": "Morning Espresso Workflow & Desk Lighting",
                "platform": "instagram",
                "format": "45s Vertical Reel",
                "url": "https://www.instagram.com/maravale.studio",
                "viewsLabel": "142K organic views",
                "isUgc": False,
            },
            {
                "id": "pf-mara-2",
                "title": "Minimalist Studio Gear Tour — 60s Brand Integration",
                "platform": "youtube",
                "format": "60s Mid-Roll Integration",
                "url": "https://www.youtube.com/@MaraValeStudio",
                "viewsLabel": "58K views · 4.1% CTR",
                "isUgc": False,
            },
            {
                "id": "pf-mara-3",
                "title": "Cold-Brew Can 3-Hook UGC Ad Creative Pack",
                "platform": "tiktok",
                "format": "3x 30s UGC Ad Clips",
                "url": "https://www.tiktok.com/@maravale",
                "viewsLabel": "UGC for paid social",
                "isUgc": True,
            },
        ],
        "ageGroups": ["18–24", "25–34"],
        "niches": ["Technology", "Food & Cooking", "Lifestyle & Vlogging"],
        "promoteCategories": ["Tech & Gadgets", "Food & Beverage", "Home & Lifestyle"],
        "channelMetrics": [
            {"platform": "instagram", "followers": 42000, "reach30d": 135000, "reportedOn": TODAY_STR},
            {"platform": "youtube", "followers": 26000, "reach30d": 94000, "reportedOn": TODAY_STR},
            {"platform": "tiktok", "followers": 31000, "reach30d": 148000, "reportedOn": TODAY_STR},
        ],
        "photoBytes": None,
        "photoType": None,
        "createdAt": "2026-12-10T09:05:00Z",
    },
    ELENA_CREATOR_ID: {
        "id": ELENA_CREATOR_ID,
        "userId": ELENA_USER_ID,
        "displayName": "Elena Stan",
        "bio": "Home barista, brunch recipes, and warm kitchen storytelling across Instagram and TikTok.",
        "instagramHandle": "@elenastan.kitchen",
        "youTubeHandle": "",
        "tikTokHandle": "@elenastan.ro",
        "facebookHandle": "",
        "gender": "woman",
        "offersUgc": True,
        "portfolioItems": [
            {
                "id": "pf-elena-1",
                "title": "Cardamom Iced Latte Recipe Reel",
                "platform": "instagram",
                "format": "35s Recipe Reel",
                "url": "https://www.instagram.com/elenastan.kitchen",
                "viewsLabel": "195K views",
                "isUgc": False,
            }
        ],
        "ageGroups": ["25–34", "35–44"],
        "niches": ["Food & Cooking", "Home & Decor", "Lifestyle & Vlogging"],
        "promoteCategories": ["Food & Beverage", "Home & Lifestyle"],
        "channelMetrics": [
            {"platform": "instagram", "followers": 58000, "reach30d": 160000, "reportedOn": TODAY_STR},
            {"platform": "tiktok", "followers": 44000, "reach30d": 175000, "reportedOn": TODAY_STR},
        ],
        "photoBytes": None,
        "photoType": None,
        "createdAt": "2026-12-10T08:30:00Z",
    },
    TUDOR_CREATOR_ID: {
        "id": TUDOR_CREATOR_ID,
        "userId": TUDOR_USER_ID,
        "displayName": "Tudor Matei",
        "bio": "Product photographer and specialty coffee reviewer testing grinders, drippers, and travel mugs.",
        "instagramHandle": "@tudormatei.photo",
        "youTubeHandle": "@TudorMateiPhoto",
        "tikTokHandle": "",
        "facebookHandle": "",
        "gender": "man",
        "offersUgc": False,
        "portfolioItems": [
            {
                "id": "pf-tudor-1",
                "title": "Macro Espresso Extraction B-Roll",
                "platform": "instagram",
                "format": "Instagram Reel + Carousel",
                "url": "https://www.instagram.com/tudormatei.photo",
                "viewsLabel": "88K views",
                "isUgc": False,
            }
        ],
        "ageGroups": ["25–34", "35–44"],
        "niches": ["Photography", "Food & Cooking", "Travel"],
        "promoteCategories": ["Food & Beverage", "Travel & Hospitality", "Tech & Gadgets"],
        "channelMetrics": [
            {"platform": "instagram", "followers": 39000, "reach30d": 110000, "reportedOn": TODAY_STR},
            {"platform": "youtube", "followers": 19000, "reach30d": 62000, "reportedOn": TODAY_STR},
        ],
        "photoBytes": None,
        "photoType": None,
        "createdAt": "2026-12-10T08:00:00Z",
    },
}

LISTINGS = [
    {
        "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        "ownerId": DEMO_BRAND_USER_ID,
        "ownerRole": "brand",
        "ownerName": "Northstar Coffee Lab",
        "title": "Weekend Pour-Over Ritual",
        "description": "Show a calm morning pour-over routine featuring our winter single-origin roast and tasting notes.",
        "platform": "instagram",
        "format": "Instagram Reel + 2 Stories",
        "currency": "RON",
        "spotCount": 1,
        "pricePerSpotMinor": None,
        "totalMinor": 180000,
        "startDate": "2026-12-15",
        "endDate": "2027-01-15",
        "deliveryMode": "creator_post",
        "compensationType": "barter_plus_fee",
        "giftedProduct": "Winter Single-Origin Tasting Box + Ceramic V60 Dripper",
        "productValueMinor": 32000,
        "briefHook": "Start in the first 2 seconds with natural morning window light and freshly ground coffee aroma.",
        "briefDos": "Show the bag label clearly, mention notes of dark chocolate & orange peel, add sticker link in Story.",
        "briefDonts": "No competitor coffee bags in frame, no copyrighted trending audio.",
        "briefMandatoryTags": "#ParteneriatPlatit @northstarcoffeelab",
        "usageRights": "organic_30d",
        "status": "open",
        "createdAt": "2026-12-11T10:00:00Z",
    },
    {
        "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
        "ownerId": DEMO_BRAND_USER_ID,
        "ownerRole": "brand",
        "ownerName": "Northstar Coffee Lab",
        "title": "Cold-Brew Cans UGC Ad Hooks (No Feed Post)",
        "description": "Film 3 punchy vertical UGC hooks testing our ready-to-drink Nitro Cold Brew cans for our brand TikTok & Meta ads.",
        "platform": "tiktok",
        "format": "3x 25s UGC Vertical Clips",
        "currency": "RON",
        "spotCount": 3,
        "pricePerSpotMinor": None,
        "totalMinor": 150000,
        "startDate": "2026-12-12",
        "endDate": "2026-12-28",
        "deliveryMode": "ugc_only",
        "compensationType": "paid",
        "giftedProduct": None,
        "productValueMinor": None,
        "briefHook": "Crack open the cold-brew can right on camera — crisp sound effect + iced glass pour.",
        "briefDos": "Deliver clean 9:16 4K MP4 without burned-in captions; film in bright kitchen or desk setup.",
        "briefDonts": "Do not publish on your personal TikTok feed — UGC asset delivery only.",
        "briefMandatoryTags": "Clean file delivery via private HTTPS folder",
        "usageRights": "paid_ads_90d",
        "status": "open",
        "createdAt": "2026-12-11T12:00:00Z",
    },
    {
        "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
        "ownerId": DEMO_BRAND_USER_ID,
        "ownerRole": "brand",
        "ownerName": "Northstar Coffee Lab",
        "title": "Holiday Espresso Barter Seeding Box",
        "description": "Unbox and brew our limited Holiday Roast Gift Tin in a cozy morning Story set.",
        "platform": "instagram",
        "format": "3x Instagram Stories",
        "currency": "RON",
        "spotCount": 1,
        "pricePerSpotMinor": None,
        "totalMinor": 0,
        "startDate": "2026-12-16",
        "endDate": "2026-12-30",
        "deliveryMode": "creator_post",
        "compensationType": "barter",
        "giftedProduct": "Holiday Collector Tin (4x 250g Specialty Roasts + Tasting Cup Set)",
        "productValueMinor": 42000,
        "briefHook": "Cozy holiday unboxing and first espresso shot crema.",
        "briefDos": "Tag @northstarcoffeelab and disclose gifted product clearly.",
        "briefDonts": "No harsh flash lighting.",
        "briefMandatoryTags": "#Publicitate #Gifted @northstarcoffeelab",
        "usageRights": "none",
        "status": "open",
        "createdAt": "2026-12-11T13:15:00Z",
    },
    {
        "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
        "ownerId": DEMO_CREATOR_USER_ID,
        "ownerRole": "creator",
        "ownerName": "Mara Vale",
        "title": "Dedicated Desk & Gear Integration",
        "description": "60-second mid-roll integration + pinned link in a monthly studio workflow video.",
        "platform": "youtube",
        "format": "60s YouTube Integration",
        "currency": "EUR",
        "spotCount": 1,
        "pricePerSpotMinor": 45000,
        "totalMinor": 45000,
        "startDate": None,
        "endDate": None,
        "deliveryMode": "creator_post",
        "compensationType": "paid",
        "giftedProduct": None,
        "productValueMinor": None,
        "briefHook": None,
        "briefDos": None,
        "briefDonts": None,
        "briefMandatoryTags": None,
        "usageRights": "organic_30d",
        "status": "open",
        "createdAt": "2026-12-11T11:30:00Z",
    },
    {
        "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
        "ownerId": DEMO_CREATOR_USER_ID,
        "ownerRole": "creator",
        "ownerName": "Mara Vale",
        "title": "UGC Ad Creative Pack (3 Hooks + Raw B-Roll)",
        "description": "Three 30-second vertical UGC variations filmed in 4K studio lighting for your brand's TikTok & Reels ads — no feed post required.",
        "platform": "tiktok",
        "format": "3x 30s UGC Videos",
        "currency": "EUR",
        "spotCount": 3,
        "pricePerSpotMinor": 9500,
        "totalMinor": 28500,
        "startDate": None,
        "endDate": None,
        "deliveryMode": "ugc_only",
        "compensationType": "paid",
        "giftedProduct": None,
        "productValueMinor": None,
        "briefHook": None,
        "briefDos": None,
        "briefDonts": None,
        "briefMandatoryTags": None,
        "usageRights": "paid_ads_90d",
        "status": "open",
        "createdAt": "2026-12-11T14:00:00Z",
    },
    {
        "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6",
        "ownerId": ELENA_USER_ID,
        "ownerRole": "creator",
        "ownerName": "Elena Stan",
        "title": "Signature Recipe Reel + Story Step-by-Step",
        "description": "Custom recipe reel integrating your food, beverage, or kitchenware brand naturally.",
        "platform": "instagram",
        "format": "1 Reel + 3 Stories",
        "currency": "RON",
        "spotCount": 1,
        "pricePerSpotMinor": 160000,
        "totalMinor": 160000,
        "startDate": None,
        "endDate": None,
        "deliveryMode": "hybrid",
        "compensationType": "paid",
        "giftedProduct": None,
        "productValueMinor": None,
        "briefHook": None,
        "briefDos": None,
        "briefDonts": None,
        "briefMandatoryTags": None,
        "usageRights": "organic_30d",
        "status": "open",
        "createdAt": "2026-12-11T09:40:00Z",
    },
]

NEGOTIATIONS = {
    "cccccccc-cccc-4ccc-8ccc-ccccccccccc1": {
        "id": "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
        "listingId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
        "initiatorId": DEMO_CREATOR_USER_ID,
        "initiatorName": "Mara Vale",
        "activeOfferId": None,
        "acceptedOfferId": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
        "collaborationStatus": "approved",
        "collaborationDueDate": "2026-12-28",
        "collaborationDeliveryUrl": "https://drive.northstar.example/mara-coldbrew-ugc-pack",
        "collaborationRevisionNote": None,
        "collaborationVersion": 2,
        "revision": 4,
        "initiatorReadSequence": 4,
        "ownerReadSequence": 4,
        "updatedAt": "2026-12-12T15:30:00Z",
        "entries": [
            {
                "id": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
                "sequence": 1,
                "authorId": DEMO_CREATOR_USER_ID,
                "kind": "offer",
                "text": "I'd love to shoot all 3 cold-brew UGC hooks in my studio kitchen this week — 4K 9:16 clean files included.",
                "totalMinor": 150000,
                "spotCount": 3,
                "offerId": None,
                "createdAt": "2026-12-11T16:00:00Z",
            },
            {
                "id": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2",
                "sequence": 2,
                "authorId": DEMO_BRAND_USER_ID,
                "kind": "accepted",
                "text": None,
                "totalMinor": None,
                "spotCount": None,
                "offerId": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
                "createdAt": "2026-12-11T17:10:00Z",
            },
            {
                "id": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3",
                "sequence": 3,
                "authorId": DEMO_CREATOR_USER_ID,
                "kind": "collaboration_submitted",
                "text": None,
                "totalMinor": None,
                "spotCount": None,
                "offerId": None,
                "createdAt": "2026-12-12T13:00:00Z",
            },
            {
                "id": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4",
                "sequence": 4,
                "authorId": DEMO_BRAND_USER_ID,
                "kind": "collaboration_approved",
                "text": None,
                "totalMinor": None,
                "spotCount": None,
                "offerId": None,
                "createdAt": "2026-12-12T15:30:00Z",
            },
        ],
    },
    "cccccccc-cccc-4ccc-8ccc-ccccccccccc2": {
        "id": "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
        "listingId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        "initiatorId": ELENA_USER_ID,
        "initiatorName": "Elena Stan",
        "activeOfferId": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5",
        "acceptedOfferId": None,
        "collaborationStatus": None,
        "collaborationDueDate": None,
        "collaborationDeliveryUrl": None,
        "collaborationRevisionNote": None,
        "collaborationVersion": 0,
        "revision": 1,
        "initiatorReadSequence": 1,
        "ownerReadSequence": 0,
        "updatedAt": "2026-12-12T10:15:00Z",
        "entries": [
            {
                "id": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5",
                "sequence": 1,
                "authorId": ELENA_USER_ID,
                "kind": "offer",
                "text": "Can film a sunlit V60 pour-over + orange zest pairing Reel and share raw Story frames too!",
                "totalMinor": 160000,
                "spotCount": 1,
                "offerId": None,
                "createdAt": "2026-12-12T10:15:00Z",
            }
        ],
    },
    "cccccccc-cccc-4ccc-8ccc-ccccccccccc3": {
        "id": "cccccccc-cccc-4ccc-8ccc-ccccccccccc3",
        "listingId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        "initiatorId": TUDOR_USER_ID,
        "initiatorName": "Tudor Matei",
        "activeOfferId": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee6",
        "acceptedOfferId": None,
        "collaborationStatus": None,
        "collaborationDueDate": None,
        "collaborationDeliveryUrl": None,
        "collaborationRevisionNote": None,
        "collaborationVersion": 0,
        "revision": 1,
        "initiatorReadSequence": 1,
        "ownerReadSequence": 0,
        "updatedAt": "2026-12-12T09:40:00Z",
        "entries": [
            {
                "id": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee6",
                "sequence": 1,
                "authorId": TUDOR_USER_ID,
                "kind": "offer",
                "text": "Macro cinema lens pour-over sequence + 5 high-res product stills included.",
                "totalMinor": 210000,
                "spotCount": 1,
                "offerId": None,
                "createdAt": "2026-12-12T09:40:00Z",
            }
        ],
    },
}

SHORTLISTS = [
    {
        "id": "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
        "brandUserId": DEMO_BRAND_USER_ID,
        "creatorId": DEMO_CREATOR_ID,
        "campaignId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        "note": "Strong studio lighting + specialty coffee niche fit",
        "createdAt": "2026-12-12T08:00:00Z",
    },
    {
        "id": "dddddddd-dddd-4ddd-8ddd-ddddddddddd2",
        "brandUserId": DEMO_BRAND_USER_ID,
        "creatorId": ELENA_CREATOR_ID,
        "campaignId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        "note": "Highest 30d Instagram reach & lowest CPM",
        "createdAt": "2026-12-12T08:15:00Z",
    },
]

REVIEWS = [
    {
        "id": "ffffffff-ffff-4fff-8fff-fffffffffff1",
        "negotiationId": "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
        "authorUserId": DEMO_BRAND_USER_ID,
        "targetUserId": DEMO_CREATOR_USER_ID,
        "authorName": "Northstar Coffee Lab",
        "authorRole": "brand",
        "campaignTitle": "Cold-Brew Cans UGC Ad Hooks (No Feed Post)",
        "rating": 5,
        "onTime": True,
        "wouldCollaborateAgain": True,
        "comment": "Mara delivered all 3 4K UGC hooks two days ahead of schedule — crisp audio, zero revisions needed.",
        "createdAt": "2026-12-12T16:00:00Z",
    }
]

POST_METRICS: dict[tuple[str, str], dict] = {
    ("cccccccc-cccc-4ccc-8ccc-ccccccccccc1", "https://www.tiktok.com/@northstarcoffeelab/video/744001"): {
        "negotiationId": "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
        "postUrl": "https://www.tiktok.com/@northstarcoffeelab/video/744001",
        "publishedOn": "2026-12-10",
        "observedOn": TODAY_STR,
        "views": 38400,
        "likes": 3120,
        "shares": 290,
        "hasLink": True,
        "linkClicks": 940,
        "updatedAt": "2026-12-12T16:15:00Z",
        "history": [
            {"observedOn": "2026-12-10", "views": 11200, "likes": 940, "shares": 85, "hasLink": True, "linkClicks": 260},
            {"observedOn": "2026-12-11", "views": 25900, "likes": 2110, "shares": 195, "hasLink": True, "linkClicks": 620},
            {"observedOn": TODAY_STR, "views": 38400, "likes": 3120, "shares": 290, "hasLink": True, "linkClicks": 940},
        ],
    }
}

DEMO_CATALOGUE = [
    {
        "id": "cat-1",
        "displayName": "Andreea Munteanu",
        "bio": "Skincare routines, ingredient breakdowns, and minimal everyday makeup.",
        "niches": ["Beauty & Skincare", "Lifestyle & Vlogging"],
        "channels": [{"platform": "instagram", "handle": "@andreeamunteanu", "url": "https://www.instagram.com/andreeamunteanu", "followers": 185000, "rounded": "185K", "checkedOn": "2026-12-01"}],
        "photo": None,
    },
    {
        "id": "cat-2",
        "displayName": "Radu Ionescu",
        "bio": "Consumer tech reviews, laptop benchmarks, and creator camera comparisons.",
        "niches": ["Technology", "Photography"],
        "channels": [{"platform": "youtube", "handle": "@RaduTechRO", "url": "https://www.youtube.com/@RaduTechRO", "followers": 310000, "rounded": "310K", "checkedOn": "2026-12-01"}],
        "photo": None,
    },
]

SESSIONS: dict[str, str] = {}


class APIError(Exception):
    def __init__(self, status: int, message: str, extra: dict | None = None):
        super().__init__(message)
        self.status = status
        self.payload = {"error": message, **(extra or {})}


def build_trust_summary(role: str, target_user_id: str, offers_ugc: bool = False) -> dict:
    user_reviews = [r for r in sorted(REVIEWS, key=lambda x: x["createdAt"], reverse=True) if r["targetUserId"] == target_user_id]
    completed = 0
    for neg in NEGOTIATIONS.values():
        listing = next((l for l in LISTINGS if l["id"] == neg["listingId"]), None)
        if neg.get("collaborationStatus") == "approved" and listing:
            if neg["initiatorId"] == target_user_id or listing["ownerId"] == target_user_id:
                completed += 1
    effective_completed = max(completed, len(user_reviews))
    avg = round(sum(r["rating"] for r in user_reviews) / len(user_reviews), 1) if user_reviews else None
    on_time_reviews = sum(1 for r in user_reviews if r.get("onTime") is True)
    on_time_pct = round(on_time_reviews * 100 / len(user_reviews)) if user_reviews else None
    active_briefs = sum(1 for l in LISTINGS if l["ownerId"] == target_user_id and l["ownerRole"] == "brand" and l["status"] == "open")

    badges = []
    if effective_completed >= 1:
        badges.append({
            "id": "verified_collab",
            "label": f"{effective_completed} Verified {'Collab' if effective_completed == 1 else 'Collabs'}",
            "tone": "blue",
        })
    if avg is not None and avg >= 4.7 and len(user_reviews) >= 1:
        prefix = "Top Rated · " if len(user_reviews) >= 2 else "Rated "
        badges.append({"id": "top_rated", "label": f"{prefix}{avg:.1f}★", "tone": "violet"})
    if effective_completed >= 1 and on_time_pct is not None and on_time_pct >= 90:
        badges.append({
            "id": "on_time",
            "label": f"{on_time_pct}% On-Time Review" if role == "brand" else f"{on_time_pct}% On-Time Delivery",
            "tone": "emerald",
        })
    if role == "creator" and offers_ugc:
        badges.append({"id": "ugc_ready", "label": "UGC Ready", "tone": "cyan"})
    if role == "brand" and active_briefs > 0:
        badges.append({
            "id": "active_briefs",
            "label": f"{active_briefs} Active {'Brief' if active_briefs == 1 else 'Briefs'}",
            "tone": "cyan",
        })

    return {
        "completedCount": effective_completed,
        "reviewCount": len(user_reviews),
        "averageRating": avg,
        "onTimeRatePct": on_time_pct,
        "offersUgc": bool(offers_ugc),
        "badges": badges,
        "reviews": [
            {
                "id": r["id"],
                "authorName": r["authorName"],
                "authorRole": r["authorRole"],
                "campaignTitle": r["campaignTitle"],
                "rating": r["rating"],
                "onTime": r["onTime"],
                "wouldCollaborateAgain": r["wouldCollaborateAgain"],
                "comment": r["comment"],
                "createdAt": r["createdAt"],
            }
            for r in user_reviews
        ],
    }


def serialize_creator(c: dict, include_private: bool = False) -> dict:
    out = {
        "id": c["id"],
        "userId": c["userId"],
        "displayName": c["displayName"],
        "bio": c["bio"],
        "instagramHandle": c["instagramHandle"] or None,
        "youTubeHandle": c["youTubeHandle"] or None,
        "tikTokHandle": c["tikTokHandle"] or None,
        "facebookHandle": c["facebookHandle"] or None,
        "offersUgc": bool(c.get("offersUgc", False)),
        "portfolioItems": list(c.get("portfolioItems", [])),
        "ageGroups": c["ageGroups"],
        "niches": c["niches"],
        "promoteCategories": c["promoteCategories"],
        "avatarUrl": f"/api/creators/{c['id']}/photo" if c.get("photoBytes") else None,
        "trustSummary": build_trust_summary("creator", c["userId"], bool(c.get("offersUgc", False))),
    }
    if include_private:
        out["gender"] = c.get("gender")
        out["channelMetrics"] = c.get("channelMetrics", [])
    return out


def serialize_brand(b: dict) -> dict:
    return {
        "id": b["id"],
        "userId": b["userId"],
        "companyName": b["companyName"],
        "industry": b["industry"] or None,
        "description": b["description"] or None,
        "website": b["website"] or None,
        "location": b.get("location") or None,
        "typicalBudget": b.get("typicalBudget") or None,
        "targetTiers": b.get("targetTiers", []),
        "targetPlatforms": b.get("targetPlatforms", []),
        "partnerNiches": b.get("partnerNiches", []),
        "logoUrl": f"/api/brands/{b['id']}/photo" if b.get("photoBytes") else None,
        "trustSummary": build_trust_summary("brand", b["userId"], False),
    }


def serialize_listing(item: dict, user_id: str | None) -> dict:
    neg_id = None
    if user_id and item["ownerId"] != user_id:
        for neg in NEGOTIATIONS.values():
            if neg["listingId"] == item["id"] and neg["initiatorId"] == user_id:
                neg_id = neg["id"]
                break
    return {
        "id": item["id"],
        "ownerId": item["ownerId"],
        "ownerName": item["ownerName"],
        "ownerRole": item["ownerRole"],
        "title": item["title"],
        "description": item["description"],
        "platform": item["platform"],
        "format": item["format"],
        "currency": item["currency"],
        "spotCount": item["spotCount"],
        "totalMinor": item["totalMinor"],
        "startDate": item.get("startDate"),
        "endDate": item.get("endDate"),
        "createdAt": item["createdAt"],
        "status": item["status"],
        "isMine": bool(user_id and item["ownerId"] == user_id),
        "negotiationId": neg_id,
        "deliveryMode": item.get("deliveryMode", "creator_post"),
        "compensationType": item.get("compensationType", "paid"),
        "giftedProduct": item.get("giftedProduct"),
        "productValueMinor": item.get("productValueMinor"),
        "briefHook": item.get("briefHook"),
        "briefDos": item.get("briefDos"),
        "briefDonts": item.get("briefDonts"),
        "briefMandatoryTags": item.get("briefMandatoryTags"),
        "usageRights": item.get("usageRights", "none"),
    }


def estimate_fees(total_minor: int) -> dict:
    fee = int(round(total_minor * 500 / 10000))
    return {
        "rateBps": 500,
        "feeMinor": fee,
        "brandTotalMinor": total_minor + fee,
        "creatorNetMinor": total_minor - fee,
    }


def serialize_entry(e: dict, user_id: str) -> dict:
    return {
        "id": e["id"],
        "sequence": e["sequence"],
        "kind": e["kind"],
        "isMine": e["authorId"] == user_id,
        "text": e.get("text"),
        "totalMinor": e.get("totalMinor"),
        "spotCount": e.get("spotCount"),
        "offerId": e.get("offerId"),
        "createdAt": e["createdAt"],
    }


def serialize_thread(neg: dict, user_id: str) -> dict:
    listing = next(l for l in LISTINGS if l["id"] == neg["listingId"])
    offer_id = neg.get("activeOfferId") or neg.get("acceptedOfferId")
    offer = next((e for e in neg["entries"] if e["id"] == offer_id), None) if offer_id else None

    my_review = None
    partner_review = None
    if neg.get("collaborationStatus") == "approved":
        for r in REVIEWS:
            if r["negotiationId"] == neg["id"]:
                snippet = {
                    "rating": r["rating"],
                    "onTime": r["onTime"],
                    "wouldCollaborateAgain": r["wouldCollaborateAgain"],
                    "comment": r["comment"],
                    "createdAt": r["createdAt"],
                }
                if r["authorUserId"] == user_id:
                    my_review = snippet
                else:
                    partner_review = snippet

    return {
        "id": neg["id"],
        "revision": neg["revision"],
        "updatedAt": neg["updatedAt"],
        "listing": serialize_listing(listing, user_id),
        "partnerName": listing["ownerName"] if neg["initiatorId"] == user_id else neg["initiatorName"],
        "status": "agreed" if neg.get("acceptedOfferId") else "open",
        "currentOffer": serialize_entry(offer, user_id) if neg.get("activeOfferId") and offer else None,
        "agreement": serialize_entry(offer, user_id) if neg.get("acceptedOfferId") and offer else None,
        "fee": estimate_fees(offer["totalMinor"]) if offer and offer.get("totalMinor") is not None else None,
        "collaboration": None
        if not neg.get("acceptedOfferId")
        else {
            "status": neg.get("collaborationStatus") or "in_progress",
            "dueDate": listing.get("endDate") or neg.get("collaborationDueDate"),
            "deliveryUrl": neg.get("collaborationDeliveryUrl"),
            "revisionNote": neg.get("collaborationRevisionNote"),
            "version": neg.get("collaborationVersion", 0),
            "myReview": my_review,
            "partnerReview": partner_review,
        },
        "entries": [serialize_entry(e, user_id) for e in sorted(neg["entries"], key=lambda x: x["sequence"])],
        "hasMore": False,
    }


def append_entry(neg: dict, author_id: str, kind: str, text=None, total_minor=None, spot_count=None, offer_id=None) -> dict:
    now_iso = datetime.now(timezone.utc).isoformat()
    neg["revision"] += 1
    neg["updatedAt"] = now_iso
    entry = {
        "id": str(uuid4()),
        "sequence": neg["revision"],
        "authorId": author_id,
        "kind": kind,
        "text": text,
        "totalMinor": total_minor,
        "spotCount": spot_count,
        "offerId": offer_id,
        "createdAt": now_iso,
    }
    neg["entries"].append(entry)
    return entry


class KollabriDevHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def current_user(self):
        cookie = SimpleCookie(self.headers.get("Cookie", ""))
        sid = cookie[COOKIE_NAME].value if COOKIE_NAME in cookie else ""
        uid = SESSIONS.get(sid)
        return USERS.get(uid) if uid else None

    def send_json(self, status: int, payload, extra_headers=None):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        for k, v in (extra_headers or []):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)

    def read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        if length > 200_000:
            raise APIError(413, "Payload too large.")
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError) as exc:
            raise APIError(400, "Invalid JSON payload.") from exc
        if not isinstance(body, dict):
            raise APIError(400, "Expected JSON object.")
        return body

    def read_photo_upload(self) -> tuple[bytes, str]:
        ctype = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in ctype:
            raise APIError(400, "Expected multipart/form-data.")
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 5 * 1024 * 1024 + 65536:
            raise APIError(400, "Photo must be 5 MB or smaller.")
        raw = self.rfile.read(length)
        mime_msg = BytesParser(policy=email_default_policy).parsebytes(
            f"Content-Type: {ctype}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8") + raw
        )
        for part in mime_msg.iter_parts():
            if part.get_param("name", header="content-disposition") == "photo":
                mime = part.get_content_type()
                data = part.get_payload(decode=True) or b""
                if mime not in ("image/jpeg", "image/png", "image/webp"):
                    raise APIError(400, "Photo must be JPG, PNG, or WEBP.")
                if not data or len(data) > 5 * 1024 * 1024:
                    raise APIError(400, "Photo must be 5 MB or smaller.")
                return data, mime
        raise APIError(400, "No photo file was provided.")

    def handle_api(self):
        parsed = urlsplit(self.path)
        parts = [p for p in parsed.path.split("/") if p][1:]  # strip "api"
        query = parse_qs(parsed.query)
        method = self.command
        set_cookies = []

        try:
            with LOCK:
                if parts == ["health"] and method == "GET":
                    return self.send_json(200, {"status": "ok"})

                if parts == ["demo", "creators"] and method == "GET":
                    return self.send_json(200, DEMO_CATALOGUE)

                # Auth routes
                if parts == ["auth", "me"] and method == "GET":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Not signed in.")
                    return self.send_json(200, {"id": user["id"], "email": user["email"], "role": user["role"]})

                if parts == ["auth", "logout"] and method == "POST":
                    cookie = SimpleCookie(self.headers.get("Cookie", ""))
                    if COOKIE_NAME in cookie:
                        SESSIONS.pop(cookie[COOKIE_NAME].value, None)
                    set_cookies.append(("Set-Cookie", f"{COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax"))
                    return self.send_json(200, {"status": "signed_out"}, set_cookies)

                if parts == ["auth", "login"] and method == "POST":
                    body = self.read_json_body()
                    email = str(body.get("email") or "").strip().lower()
                    password = str(body.get("password") or "")
                    user = next((u for u in USERS.values() if u["email"] == email), None)
                    if not user or user["passwordHash"] != hash_pw(password):
                        raise APIError(401, "Invalid email or password.")
                    sid = uuid4().hex
                    SESSIONS[sid] = user["id"]
                    set_cookies.append(("Set-Cookie", f"{COOKIE_NAME}={sid}; Path=/; HttpOnly; SameSite=Lax"))
                    return self.send_json(200, {"id": user["id"], "email": user["email"], "role": user["role"]}, set_cookies)

                if parts == ["auth", "register"] and method == "POST":
                    body = self.read_json_body()
                    email = str(body.get("email") or "").strip().lower()
                    password = str(body.get("password") or "")
                    role = str(body.get("role") or "").strip()
                    display_name = str(body.get("displayName") or "").strip()
                    if not email or "@" not in email:
                        raise APIError(400, "Enter a valid email address.")
                    if len(password) < 8:
                        raise APIError(400, "Password must be at least 8 characters.")
                    if role not in ("brand", "creator"):
                        raise APIError(400, "Role must be brand or creator.")
                    if any(u["email"] == email for u in USERS.values()):
                        raise APIError(409, "An account with this email already exists.")

                    uid = str(uuid4())
                    USERS[uid] = {"id": uid, "email": email, "passwordHash": hash_pw(password), "role": role}
                    now_iso = datetime.now(timezone.utc).isoformat()
                    if role == "brand":
                        bid = str(uuid4())
                        BRANDS[bid] = {
                            "id": bid,
                            "userId": uid,
                            "companyName": display_name or "Unnamed brand",
                            "industry": "",
                            "description": "",
                            "website": "",
                            "location": "",
                            "typicalBudget": "",
                            "targetTiers": [],
                            "targetPlatforms": [],
                            "partnerNiches": [],
                            "photoBytes": None,
                            "photoType": None,
                            "createdAt": now_iso,
                        }
                    else:
                        cid = str(uuid4())
                        CREATORS[cid] = {
                            "id": cid,
                            "userId": uid,
                            "displayName": display_name or "Unnamed creator",
                            "bio": "",
                            "instagramHandle": "",
                            "youTubeHandle": "",
                            "tikTokHandle": "",
                            "facebookHandle": "",
                            "gender": body.get("gender"),
                            "offersUgc": False,
                            "portfolioItems": [],
                            "ageGroups": [],
                            "niches": [],
                            "promoteCategories": [],
                            "channelMetrics": [],
                            "photoBytes": None,
                            "photoType": None,
                            "createdAt": now_iso,
                        }
                    sid = uuid4().hex
                    SESSIONS[sid] = uid
                    set_cookies.append(("Set-Cookie", f"{COOKIE_NAME}={sid}; Path=/; HttpOnly; SameSite=Lax"))
                    return self.send_json(200, {"id": uid, "email": email, "role": role}, set_cookies)

                # Creators routes
                if parts == ["creators"] and method == "GET":
                    ordered = sorted(CREATORS.values(), key=lambda x: x["createdAt"], reverse=True)
                    return self.send_json(200, [serialize_creator(c, False) for c in ordered])

                if parts == ["creators", "me", "connections"] and method == "GET":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    if user["role"] != "creator":
                        raise APIError(403, "Connections are available to creator accounts.")
                    return self.send_json(200, {"items": [
                        {"platform": platform, "status": "unavailable", "profileUrl": None,
                         "importedAt": None, "metrics": None, "hasConnection": False}
                        for platform in ("instagram", "youtube", "tiktok")
                    ]})

                if parts == ["creators", "me"]:
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    creator = next((c for c in CREATORS.values() if c["userId"] == user["id"]), None)
                    if not creator:
                        raise APIError(404, "No creator profile found for this account.")
                    if method == "GET":
                        return self.send_json(200, serialize_creator(creator, True))
                    if method == "PUT":
                        body = self.read_json_body()
                        if str(body.get("displayName") or "").strip():
                            creator["displayName"] = str(body["displayName"]).strip()
                        creator["bio"] = str(body.get("bio") or "").strip()
                        creator["instagramHandle"] = str(body.get("instagramHandle") or "").strip()
                        creator["youTubeHandle"] = str(body.get("youTubeHandle") or "").strip()
                        creator["tikTokHandle"] = str(body.get("tikTokHandle") or "").strip()
                        creator["facebookHandle"] = str(body.get("facebookHandle") or "").strip()
                        creator["ageGroups"] = list(body.get("ageGroups") or [])
                        creator["niches"] = list(body.get("niches") or [])
                        creator["promoteCategories"] = list(body.get("promoteCategories") or [])
                        if isinstance(body.get("offersUgc"), bool):
                            creator["offersUgc"] = body["offersUgc"]
                        if isinstance(body.get("portfolioItems"), list):
                            sanitized = []
                            for p in body["portfolioItems"][:6]:
                                if not isinstance(p, dict):
                                    continue
                                title = str(p.get("title") or "").strip()
                                url = str(p.get("url") or "").strip()
                                fmt = str(p.get("format") or "").strip()
                                plat = str(p.get("platform") or "instagram").strip().lower()
                                if title and fmt and url.startswith("https://") and plat in ("instagram", "youtube", "tiktok", "facebook"):
                                    sanitized.append(
                                        {
                                            "id": str(p.get("id") or f"pf-{uuid4().hex[:8]}"),
                                            "title": title[:90],
                                            "platform": plat,
                                            "format": fmt[:60],
                                            "url": url[:500],
                                            "viewsLabel": (str(p.get("viewsLabel") or "").strip()[:40] or None),
                                            "isUgc": bool(p.get("isUgc", False)),
                                        }
                                    )
                            creator["portfolioItems"] = sanitized
                        if isinstance(body.get("channelMetrics"), list):
                            today_str = str(date.today())
                            creator["channelMetrics"] = [
                                {
                                    "platform": m["platform"],
                                    "followers": m.get("followers"),
                                    "reach30d": m.get("reach30d"),
                                    "reportedOn": today_str,
                                }
                                for m in body["channelMetrics"]
                                if isinstance(m, dict) and m.get("platform")
                            ]
                        return self.send_json(
                            200,
                            {
                                "status": "saved",
                                "id": creator["id"],
                                "offersUgc": creator.get("offersUgc", False),
                                "portfolioItems": creator.get("portfolioItems", []),
                                "channelMetrics": creator["channelMetrics"],
                            },
                        )

                if parts == ["creators", "me", "photo"] and method == "POST":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    creator = next((c for c in CREATORS.values() if c["userId"] == user["id"]), None)
                    if not creator:
                        raise APIError(404, "No creator profile found for this account.")
                    data, mime = self.read_photo_upload()
                    creator["photoBytes"] = data
                    creator["photoType"] = mime
                    return self.send_json(200, {"avatarUrl": f"/api/creators/{creator['id']}/photo?t={uuid4().hex[:6]}"})

                if len(parts) == 3 and parts[0] == "creators" and parts[2] == "photo" and method == "GET":
                    creator = CREATORS.get(parts[1])
                    if not creator or not creator.get("photoBytes"):
                        self.send_error(404)
                        return
                    self.send_response(200)
                    self.send_header("Content-Type", creator["photoType"])
                    self.send_header("Content-Length", str(len(creator["photoBytes"])))
                    self.end_headers()
                    self.wfile.write(creator["photoBytes"])
                    return

                if len(parts) == 2 and parts[0] == "creators" and method == "GET":
                    creator = CREATORS.get(parts[1])
                    if not creator:
                        raise APIError(404, "Creator profile not found.")
                    return self.send_json(200, serialize_creator(creator, False))

                # Brands routes
                if parts == ["brands"] and method == "GET":
                    ordered = sorted(BRANDS.values(), key=lambda x: x["createdAt"], reverse=True)
                    return self.send_json(200, [serialize_brand(b) for b in ordered])

                if parts == ["brands", "me"]:
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    brand = next((b for b in BRANDS.values() if b["userId"] == user["id"]), None)
                    if not brand:
                        raise APIError(404, "No brand profile found for this account.")
                    if method == "GET":
                        return self.send_json(200, serialize_brand(brand))
                    if method == "PUT":
                        body = self.read_json_body()
                        website = str(body.get("website") or "").strip()
                        if website and not re.match(r"^https?://", website, re.I):
                            raise APIError(400, "Enter a valid website URL starting with https:// or http://.")
                        if str(body.get("companyName") or "").strip():
                            brand["companyName"] = str(body["companyName"]).strip()
                        brand["industry"] = str(body.get("industry") or "").strip()
                        brand["description"] = str(body.get("description") or "").strip()
                        brand["website"] = website
                        brand["location"] = str(body.get("location") or "").strip()
                        brand["typicalBudget"] = str(body.get("typicalBudget") or "").strip()
                        brand["targetTiers"] = list(body.get("targetTiers") or [])
                        brand["targetPlatforms"] = list(body.get("targetPlatforms") or [])
                        brand["partnerNiches"] = list(body.get("partnerNiches") or [])
                        return self.send_json(200, {"status": "saved", "id": brand["id"]})

                if parts == ["brands", "me", "photo"] and method == "POST":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    brand = next((b for b in BRANDS.values() if b["userId"] == user["id"]), None)
                    if not brand:
                        raise APIError(404, "No brand profile found for this account.")
                    data, mime = self.read_photo_upload()
                    brand["photoBytes"] = data
                    brand["photoType"] = mime
                    return self.send_json(200, {"logoUrl": f"/api/brands/{brand['id']}/photo?t={uuid4().hex[:6]}"})

                if len(parts) == 3 and parts[0] == "brands" and parts[2] == "photo" and method == "GET":
                    brand = BRANDS.get(parts[1])
                    if not brand or not brand.get("photoBytes"):
                        self.send_error(404)
                        return
                    self.send_response(200)
                    self.send_header("Content-Type", brand["photoType"])
                    self.send_header("Content-Length", str(len(brand["photoBytes"])))
                    self.end_headers()
                    self.wfile.write(brand["photoBytes"])
                    return

                if len(parts) == 2 and parts[0] == "brands" and method == "GET":
                    brand = BRANDS.get(parts[1])
                    if not brand:
                        raise APIError(404, "Brand profile not found.")
                    return self.send_json(200, serialize_brand(brand))

                # Marketplace listings
                if parts == ["listings"] and method == "GET":
                    mine = query.get("mine", [""])[0].lower() in ("1", "true")
                    role_filter = query.get("role", [""])[0]
                    platform_filter = query.get("platform", [""])[0]
                    currency_filter = query.get("currency", [""])[0]
                    delivery_filter = query.get("deliveryMode", [""])[0]
                    comp_filter = query.get("compensationType", [""])[0]
                    owner_uid_filter = query.get("ownerUserId", [""])[0]
                    q_filter = query.get("q", [""])[0].strip().lower()
                    status_filter = query.get("status", [""])[0]
                    offset = int(query.get("offset", ["0"])[0] or "0")
                    user = self.current_user()
                    uid = user["id"] if user else None
                    if mine and not user:
                        raise APIError(401, "Sign in required.")

                    filtered = []
                    for item in sorted(LISTINGS, key=lambda x: x["createdAt"], reverse=True):
                        if mine and item["ownerId"] != uid:
                            continue
                        if not mine and owner_uid_filter and item["ownerId"] != owner_uid_filter:
                            continue
                        if (not mine or status_filter == "open") and item["status"] != "open":
                            continue
                        if role_filter in ("brand", "creator") and item["ownerRole"] != role_filter:
                            continue
                        if platform_filter and item["platform"] != platform_filter:
                            continue
                        if currency_filter and item["currency"] != currency_filter:
                            continue
                        if delivery_filter and item.get("deliveryMode", "creator_post") != delivery_filter:
                            continue
                        if comp_filter and item.get("compensationType", "paid") != comp_filter:
                            continue
                        if q_filter and not (
                            q_filter in item["title"].lower()
                            or q_filter in item["description"].lower()
                            or q_filter in item["ownerName"].lower()
                            or q_filter in item["format"].lower()
                        ):
                            continue
                        filtered.append(serialize_listing(item, uid))

                    page = filtered[offset : offset + 24]
                    return self.send_json(200, {"items": page, "hasMore": len(filtered) > offset + 24})

                if parts == ["listings"] and method == "POST":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    body = self.read_json_body()
                    role = user["role"]
                    title = str(body.get("title") or "").strip()
                    description = str(body.get("description") or "").strip()
                    fmt = str(body.get("format") or "").strip()
                    platform = str(body.get("platform") or "").strip()
                    currency = str(body.get("currency") or "").strip()
                    spot_count = int(body.get("spotCount") or 0)
                    delivery_mode = str(body.get("deliveryMode") or "creator_post").strip()
                    comp_type = str(body.get("compensationType") or "paid").strip()
                    usage_rights = str(body.get("usageRights") or "none").strip()
                    gifted_product = str(body.get("giftedProduct") or "").strip() or None
                    product_val = body.get("productValueMinor")
                    product_val_minor = int(product_val) if product_val is not None else None

                    if not title or not description or not fmt or platform not in ("instagram", "youtube", "tiktok", "facebook") or currency not in ("RON", "EUR"):
                        raise APIError(400, "Enter a title, description, platform, format and supported currency.")
                    if spot_count < 1 or spot_count > 100:
                        raise APIError(400, "Enter between 1 and 100 spots.")
                    if delivery_mode not in ("creator_post", "ugc_only", "hybrid") or comp_type not in ("paid", "barter_plus_fee", "barter"):
                        raise APIError(400, "Invalid collaboration mode or compensation type.")
                    if comp_type in ("barter", "barter_plus_fee") and not gifted_product:
                        raise APIError(400, "Describe the gifted product included in a barter collaboration.")

                    if role == "creator":
                        if comp_type == "barter":
                            total_minor = 0
                        else:
                            pps = int(body.get("pricePerSpotMinor") or 0)
                            if pps <= 0:
                                raise APIError(400, "Creator listings require a price per spot.")
                            total_minor = pps * spot_count
                        start_date = None
                        end_date = None
                        owner_profile = next((c for c in CREATORS.values() if c["userId"] == user["id"]), None)
                        owner_name = owner_profile["displayName"] if owner_profile else "Creator"
                    else:
                        start_date = str(body.get("startDate") or "").strip()
                        end_date = str(body.get("endDate") or "").strip()
                        if not start_date or not end_date or end_date < start_date:
                            raise APIError(400, "Brand briefs require a valid start and end date.")
                        total_minor = 0 if comp_type == "barter" and not body.get("totalMinor") else int(body.get("totalMinor") or 0)
                        if comp_type != "barter" and total_minor < spot_count:
                            raise APIError(400, "Enter a valid total budget.")
                        owner_profile = next((b for b in BRANDS.values() if b["userId"] == user["id"]), None)
                        owner_name = owner_profile["companyName"] if owner_profile else "Brand"

                    new_listing = {
                        "id": str(uuid4()),
                        "ownerId": user["id"],
                        "ownerRole": role,
                        "ownerName": owner_name,
                        "title": title,
                        "description": description,
                        "platform": platform,
                        "format": fmt,
                        "currency": currency,
                        "spotCount": spot_count,
                        "pricePerSpotMinor": (total_minor // spot_count) if role == "creator" else None,
                        "totalMinor": total_minor,
                        "startDate": start_date,
                        "endDate": end_date,
                        "deliveryMode": delivery_mode,
                        "compensationType": comp_type,
                        "giftedProduct": gifted_product,
                        "productValueMinor": product_val_minor,
                        "briefHook": str(body.get("briefHook") or "").strip() or None,
                        "briefDos": str(body.get("briefDos") or "").strip() or None,
                        "briefDonts": str(body.get("briefDonts") or "").strip() or None,
                        "briefMandatoryTags": str(body.get("briefMandatoryTags") or "").strip() or None,
                        "usageRights": usage_rights if usage_rights in ("none", "organic_30d", "organic_90d", "paid_ads_90d") else "none",
                        "status": "open",
                        "createdAt": datetime.now(timezone.utc).isoformat(),
                    }
                    LISTINGS.insert(0, new_listing)
                    return self.send_json(201, serialize_listing(new_listing, user["id"]))

                if len(parts) == 2 and parts[0] == "listings":
                    item = next((x for x in LISTINGS if x["id"] == parts[1]), None)
                    if not item:
                        raise APIError(404, "Listing not found.")
                    user = self.current_user()
                    uid = user["id"] if user else None
                    if method == "GET":
                        return self.send_json(200, serialize_listing(item, uid))
                    if method == "PATCH":
                        if not user or item["ownerId"] != uid:
                            raise APIError(404, "Listing not found.")
                        body = self.read_json_body()
                        if body.get("status") != "closed":
                            raise APIError(400, "The listing status must be 'closed'.")
                        item["status"] = "closed"
                        return self.send_json(200, serialize_listing(item, uid))

                if len(parts) == 3 and parts[0] == "listings" and parts[2] == "negotiations" and method == "POST":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    item = next((x for x in LISTINGS if x["id"] == parts[1]), None)
                    if not item:
                        raise APIError(404, "Listing not found.")
                    if item["ownerId"] == user["id"] or item["ownerRole"] == user["role"]:
                        raise APIError(403, "Only a member of the opposite role can make an offer on this listing.")
                    existing = next((n for n in NEGOTIATIONS.values() if n["listingId"] == item["id"] and n["initiatorId"] == user["id"]), None)
                    if existing:
                        raise APIError(409, "You already have a conversation for this listing.", {"negotiationId": existing["id"]})
                    if item["status"] != "open":
                        raise APIError(409, "This listing is closed to new offers.")
                    body = self.read_json_body()
                    spot_count = int(body.get("spotCount") or item["spotCount"])
                    total_minor = int(body.get("totalMinor") if body.get("totalMinor") is not None else item["totalMinor"])
                    note = str(body.get("note") or "").strip() or None
                    if user["role"] == "creator":
                        prof = next((c for c in CREATORS.values() if c["userId"] == user["id"]), None)
                        init_name = prof["displayName"] if prof else "Creator"
                    else:
                        prof = next((b for b in BRANDS.values() if b["userId"] == user["id"]), None)
                        init_name = prof["companyName"] if prof else "Brand"
                    neg_id = str(uuid4())
                    neg = {
                        "id": neg_id,
                        "listingId": item["id"],
                        "initiatorId": user["id"],
                        "initiatorName": init_name,
                        "activeOfferId": None,
                        "acceptedOfferId": None,
                        "collaborationStatus": None,
                        "collaborationDueDate": None,
                        "collaborationDeliveryUrl": None,
                        "collaborationRevisionNote": None,
                        "collaborationVersion": 0,
                        "revision": 0,
                        "initiatorReadSequence": 1,
                        "ownerReadSequence": 0,
                        "updatedAt": datetime.now(timezone.utc).isoformat(),
                        "entries": [],
                    }
                    entry = append_entry(neg, user["id"], "offer", note, total_minor, spot_count)
                    neg["activeOfferId"] = entry["id"]
                    NEGOTIATIONS[neg_id] = neg
                    return self.send_json(201, serialize_thread(neg, user["id"]))

                if len(parts) == 3 and parts[0] == "listings" and parts[2] == "invite" and method == "POST":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    if user["role"] != "brand":
                        raise APIError(403, "Only signed-in brands can invite creators to a campaign.")
                    item = next((x for x in LISTINGS if x["id"] == parts[1] and x["ownerId"] == user["id"] and x["ownerRole"] == "brand"), None)
                    if not item:
                        raise APIError(404, "Campaign brief not found on your brand account.")
                    if item["status"] != "open":
                        raise APIError(409, "This campaign brief is closed.")
                    body = self.read_json_body()
                    creator_id = str(body.get("creatorId") or "").strip()
                    creator = CREATORS.get(creator_id)
                    if not creator:
                        raise APIError(404, "Creator profile not found.")
                    existing = next((n for n in NEGOTIATIONS.values() if n["listingId"] == item["id"] and n["initiatorId"] == creator["userId"]), None)
                    if existing:
                        raise APIError(409, "An active conversation already exists for this creator and campaign.", {"negotiationId": existing["id"]})
                    spot_count = int(body.get("spotCount") or item["spotCount"])
                    total_minor = int(body.get("totalMinor") if body.get("totalMinor") is not None else item["totalMinor"])
                    note = str(body.get("note") or "").strip() or None
                    neg_id = str(uuid4())
                    neg = {
                        "id": neg_id,
                        "listingId": item["id"],
                        "initiatorId": creator["userId"],
                        "initiatorName": creator["displayName"],
                        "activeOfferId": None,
                        "acceptedOfferId": None,
                        "collaborationStatus": None,
                        "collaborationDueDate": None,
                        "collaborationDeliveryUrl": None,
                        "collaborationRevisionNote": None,
                        "collaborationVersion": 0,
                        "revision": 0,
                        "initiatorReadSequence": 0,
                        "ownerReadSequence": 1,
                        "updatedAt": datetime.now(timezone.utc).isoformat(),
                        "entries": [],
                    }
                    entry = append_entry(neg, user["id"], "offer", note, total_minor, spot_count)
                    neg["activeOfferId"] = entry["id"]
                    NEGOTIATIONS[neg_id] = neg
                    return self.send_json(201, serialize_thread(neg, user["id"]))

                # Shortlists routes
                if parts == ["shortlists"]:
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    if user["role"] != "brand":
                        raise APIError(403, "Shortlists are available to brand accounts.")
                    if method == "GET":
                        cid_filter = query.get("campaignId", [""])[0].strip()
                        if cid_filter and not any(
                            l["id"] == cid_filter and l["ownerRole"] == "brand" and l["ownerId"] == user["id"]
                            for l in LISTINGS
                        ):
                            raise APIError(404, "Campaign brief not found on your brand account.")
                        sharing_audience = {
                            n["initiatorId"] for n in NEGOTIATIONS.values()
                            if n["listingId"] == cid_filter and any(
                                e["kind"] == "offer" and e["authorId"] == n["initiatorId"] for e in n["entries"]
                            )
                        }
                        saved = [
                            s for s in SHORTLISTS
                            if s["brandUserId"] == user["id"] and (not cid_filter or s.get("campaignId") in (cid_filter, None))
                        ]
                        out_items = []
                        for s in sorted(saved, key=lambda x: x["createdAt"], reverse=True):
                            c = CREATORS.get(s["creatorId"])
                            if not c:
                                continue
                            rates = [
                                l for l in LISTINGS
                                if l["ownerRole"] == "creator" and l["status"] == "open" and l["ownerId"] == c["userId"]
                            ]
                            rates.sort(key=lambda r: r["totalMinor"])
                            lowest = rates[0] if rates else None
                            channels = []
                            for plat, field in (("instagram", "instagramHandle"), ("youtube", "youTubeHandle"), ("tiktok", "tikTokHandle"), ("facebook", "facebookHandle")):
                                h = c.get(field)
                                if not h:
                                    continue
                                m = next((mc for mc in c.get("channelMetrics", []) if mc["platform"] == plat), None) if c["userId"] in sharing_audience else None
                                channels.append(
                                    {
                                        "platform": plat,
                                        "handle": h,
                                        "followers": m.get("followers") if m else None,
                                        "reach30d": m.get("reach30d") if m else None,
                                        "reportedOn": m.get("reportedOn") if m else None,
                                    }
                                )
                            out_items.append(
                                {
                                    "id": s["id"],
                                    "creatorId": s["creatorId"],
                                    "campaignId": s.get("campaignId"),
                                    "note": s.get("note"),
                                    "createdAt": s["createdAt"],
                                    "creator": {
                                        "id": c["id"],
                                        "userId": c["userId"],
                                        "displayName": c["displayName"],
                                        "bio": c["bio"],
                                        "offersUgc": bool(c.get("offersUgc", False)),
                                        "niches": c["niches"],
                                        "ageGroups": c["ageGroups"],
                                        "avatarUrl": f"/api/creators/{c['id']}/photo" if c.get("photoBytes") else None,
                                        "channels": channels,
                                        "lowestRate": None
                                        if not lowest
                                        else {
                                            "id": lowest["id"],
                                            "title": lowest["title"],
                                            "platform": lowest["platform"],
                                            "format": lowest["format"],
                                            "currency": lowest["currency"],
                                            "spotCount": lowest["spotCount"],
                                            "totalMinor": lowest["totalMinor"],
                                            "deliveryMode": lowest.get("deliveryMode", "creator_post"),
                                        },
                                        "trustSummary": build_trust_summary("creator", c["userId"], bool(c.get("offersUgc", False))),
                                    },
                                }
                            )
                        return self.send_json(200, {"items": out_items})
                    if method == "POST":
                        body = self.read_json_body()
                        creator_id = str(body.get("creatorId") or "").strip()
                        if creator_id not in CREATORS:
                            raise APIError(404, "Creator profile not found.")
                        campaign_id = str(body.get("campaignId") or "").strip() or None
                        if campaign_id and not any(
                            l["id"] == campaign_id and l["ownerRole"] == "brand" and l["ownerId"] == user["id"]
                            for l in LISTINGS
                        ):
                            raise APIError(400, "Selected campaign was not found on your account.")
                        note = str(body.get("note") or "").strip()[:280] or None
                        existing = next(
                            (s for s in SHORTLISTS if s["brandUserId"] == user["id"] and s["creatorId"] == creator_id and s.get("campaignId") == campaign_id),
                            None,
                        )
                        if existing:
                            existing["note"] = note
                            return self.send_json(200, {"id": existing["id"], "creatorId": creator_id, "campaignId": campaign_id, "status": "updated"})
                        new_s = {
                            "id": str(uuid4()),
                            "brandUserId": user["id"],
                            "creatorId": creator_id,
                            "campaignId": campaign_id,
                            "note": note,
                            "createdAt": datetime.now(timezone.utc).isoformat(),
                        }
                        SHORTLISTS.append(new_s)
                        return self.send_json(201, {"id": new_s["id"], "creatorId": creator_id, "campaignId": campaign_id, "status": "saved"})

                if len(parts) == 2 and parts[0] == "shortlists" and method == "DELETE":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    if user["role"] != "brand":
                        raise APIError(403, "Only brands can remove shortlisted creators.")
                    cid_filter = query.get("campaignId", [""])[0].strip() or None
                    creator_id = parts[1]
                    SHORTLISTS[:] = [
                        s for s in SHORTLISTS
                        if not (
                            s["brandUserId"] == user["id"]
                            and s["creatorId"] == creator_id
                            and s.get("campaignId") == cid_filter
                        )
                    ]
                    self.send_response(204)
                    self.end_headers()
                    return

                # Public review / trust summaries
                if len(parts) == 3 and parts[0] == "reviews" and parts[1] == "creator" and method == "GET":
                    c = CREATORS.get(parts[2])
                    if not c:
                        raise APIError(404, "Creator not found.")
                    return self.send_json(200, build_trust_summary("creator", c["userId"], bool(c.get("offersUgc", False))))

                if len(parts) == 3 and parts[0] == "reviews" and parts[1] == "brand" and method == "GET":
                    b = BRANDS.get(parts[2])
                    if not b:
                        raise APIError(404, "Brand not found.")
                    return self.send_json(200, build_trust_summary("brand", b["userId"], False))

                # Negotiations & Collaboration routes
                if parts == ["negotiations", "unread"] and method == "GET":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    uid = user["id"]
                    unread = 0
                    for neg in NEGOTIATIONS.values():
                        listing = next((l for l in LISTINGS if l["id"] == neg["listingId"]), None)
                        if not listing or (neg["initiatorId"] != uid and listing["ownerId"] != uid):
                            continue
                        read_seq = neg["initiatorReadSequence"] if neg["initiatorId"] == uid else neg["ownerReadSequence"]
                        unread += sum(1 for e in neg["entries"] if e["kind"] == "message" and e["authorId"] != uid and e["sequence"] > read_seq)
                    return self.send_json(200, {"count": unread})

                if parts == ["negotiations"] and method == "GET":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    uid = user["id"]
                    rows = []
                    for neg in sorted(NEGOTIATIONS.values(), key=lambda x: x["updatedAt"], reverse=True):
                        listing = next((l for l in LISTINGS if l["id"] == neg["listingId"]), None)
                        if not listing or (neg["initiatorId"] != uid and listing["ownerId"] != uid):
                            continue
                        read_seq = neg["initiatorReadSequence"] if neg["initiatorId"] == uid else neg["ownerReadSequence"]
                        unread = sum(1 for e in neg["entries"] if e["kind"] == "message" and e["authorId"] != uid and e["sequence"] > read_seq)
                        active_offer = next((e for e in neg["entries"] if e["id"] == neg.get("activeOfferId")), None) if neg.get("activeOfferId") else None
                        status_val = (
                            "agreed"
                            if neg.get("acceptedOfferId")
                            else ("open" if not active_offer else ("waiting" if active_offer["authorId"] == uid else "your_turn"))
                        )
                        rows.append(
                            {
                                "id": neg["id"],
                                "updatedAt": neg["updatedAt"],
                                "listingTitle": listing["title"],
                                "partnerName": listing["ownerName"] if neg["initiatorId"] == uid else neg["initiatorName"],
                                "unreadCount": unread,
                                "status": status_val,
                            }
                        )
                    return self.send_json(200, rows)

                if len(parts) >= 2 and parts[0] == "negotiations":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    uid = user["id"]
                    neg = NEGOTIATIONS.get(parts[1])
                    listing = next((l for l in LISTINGS if neg and l["id"] == neg["listingId"]), None)
                    if not neg or not listing or (neg["initiatorId"] != uid and listing["ownerId"] != uid):
                        raise APIError(404, "Conversation not found.")

                    if len(parts) == 2 and method == "GET":
                        return self.send_json(200, serialize_thread(neg, uid))

                    if len(parts) == 3 and parts[2] == "read" and method == "POST":
                        body = self.read_json_body()
                        seq = int(body.get("throughSequence") or 0)
                        if neg["initiatorId"] == uid:
                            neg["initiatorReadSequence"] = max(neg["initiatorReadSequence"], min(seq, neg["revision"]))
                            return self.send_json(200, {"lastReadSequence": neg["initiatorReadSequence"]})
                        neg["ownerReadSequence"] = max(neg["ownerReadSequence"], min(seq, neg["revision"]))
                        return self.send_json(200, {"lastReadSequence": neg["ownerReadSequence"]})

                    if len(parts) == 3 and parts[2] == "messages" and method == "POST":
                        body = self.read_json_body()
                        txt = str(body.get("text") or "").strip()
                        if not txt or len(txt) > 1200:
                            raise APIError(400, "Enter a message of up to 1,200 characters.")
                        append_entry(neg, uid, "message", txt)
                        return self.send_json(200, serialize_thread(neg, uid))

                    if len(parts) == 3 and parts[2] == "offers" and method == "POST":
                        if neg.get("acceptedOfferId"):
                            raise APIError(409, "This conversation already has an agreed offer.")
                        body = self.read_json_body()
                        if body.get("replacesOfferId") != neg.get("activeOfferId"):
                            raise APIError(409, "This offer is no longer active. Refresh the conversation.")
                        spot_count = int(body.get("spotCount") or 1)
                        total_minor = int(body.get("totalMinor") or 0)
                        note = str(body.get("note") or "").strip() or None
                        entry = append_entry(neg, uid, "offer", note, total_minor, spot_count, neg.get("activeOfferId"))
                        neg["activeOfferId"] = entry["id"]
                        return self.send_json(200, serialize_thread(neg, uid))

                    if len(parts) == 5 and parts[2] == "offers" and parts[4] == "decision" and method == "POST":
                        offer_id = parts[3]
                        body = self.read_json_body()
                        action = body.get("action")
                        if action not in ("accept", "decline"):
                            raise APIError(400, "Choose 'accept' or 'decline'.")
                        if neg.get("activeOfferId") != offer_id:
                            raise APIError(409, "This offer is no longer active. Refresh the conversation.")
                        active = next((e for e in neg["entries"] if e["id"] == offer_id), None)
                        if not active or active["authorId"] == uid:
                            raise APIError(403, "Only the recipient can decide this offer.")
                        accepted = action == "accept"
                        append_entry(neg, uid, "accepted" if accepted else "declined", offer_id=offer_id)
                        neg["activeOfferId"] = None
                        if accepted:
                            neg["acceptedOfferId"] = offer_id
                        return self.send_json(200, serialize_thread(neg, uid))

                    if len(parts) == 3 and parts[2] == "collaboration" and method == "POST":
                        if not neg.get("acceptedOfferId"):
                            raise APIError(409, "Accept an offer before starting a collaboration.")
                        body = self.read_json_body()
                        action = body.get("action")
                        version = body.get("version")
                        if version != neg.get("collaborationVersion", 0):
                            raise APIError(409, "The collaboration changed. Open the latest details and try again.")
                        status_cur = neg.get("collaborationStatus") or "in_progress"
                        if action == "submit":
                            if user["role"] != "creator" or status_cur not in ("in_progress", "revision_requested"):
                                raise APIError(403, "Only the creator can submit delivery right now.")
                            link = str(body.get("deliveryUrl") or "").strip()
                            if not link.startswith("https://"):
                                raise APIError(400, "Enter a valid HTTPS delivery link.")
                            neg["collaborationDeliveryUrl"] = link
                            neg["collaborationRevisionNote"] = None
                            neg["collaborationStatus"] = "submitted"
                            neg["collaborationVersion"] = version + 1
                            append_entry(neg, uid, "collaboration_submitted")
                        elif action == "set_deadline":
                            if user["role"] != "brand" or listing.get("endDate"):
                                raise APIError(409, "Deadline cannot be changed.")
                            due = str(body.get("dueDate") or "").strip()
                            neg["collaborationDueDate"] = due
                            neg["collaborationVersion"] = version + 1
                            append_entry(neg, uid, "collaboration_deadline_set", due)
                        elif action == "request_revision":
                            if user["role"] != "brand" or status_cur != "submitted":
                                raise APIError(409, "Only submitted deliveries can be sent for revision.")
                            note = str(body.get("note") or "").strip()
                            if not note:
                                raise APIError(400, "Describe the requested revision.")
                            neg["collaborationRevisionNote"] = note
                            neg["collaborationStatus"] = "revision_requested"
                            neg["collaborationVersion"] = version + 1
                            append_entry(neg, uid, "collaboration_revision_requested", note)
                        elif action == "approve":
                            if user["role"] != "brand" or status_cur != "submitted":
                                raise APIError(409, "Only submitted deliveries can be approved.")
                            neg["collaborationStatus"] = "approved"
                            neg["collaborationVersion"] = version + 1
                            append_entry(neg, uid, "collaboration_approved")
                        else:
                            raise APIError(400, "Unsupported collaboration action.")
                        return self.send_json(200, serialize_thread(neg, uid))

                    if len(parts) == 3 and parts[2] == "reviews" and method == "POST":
                        if neg.get("collaborationStatus") != "approved":
                            raise APIError(409, "Verified reviews unlock only after the collaboration delivery is approved.")
                        if any(r["negotiationId"] == neg["id"] and r["authorUserId"] == uid for r in REVIEWS):
                            raise APIError(409, "You have already submitted a verified review for this collaboration.")
                        body = self.read_json_body()
                        rating = int(body.get("rating") or 0)
                        comment = str(body.get("comment") or "").strip()
                        if rating < 1 or rating > 5:
                            raise APIError(400, "Choose a star rating between 1 and 5.")
                        if not comment or len(comment) > 400:
                            raise APIError(400, "Write a short review of up to 400 characters.")
                        target_uid = listing["ownerId"] if neg["initiatorId"] == uid else neg["initiatorId"]
                        author_name = neg["initiatorName"] if neg["initiatorId"] == uid else listing["ownerName"]
                        REVIEWS.append(
                            {
                                "id": str(uuid4()),
                                "negotiationId": neg["id"],
                                "authorUserId": uid,
                                "targetUserId": target_uid,
                                "authorName": author_name,
                                "authorRole": user["role"],
                                "campaignTitle": listing["title"],
                                "rating": rating,
                                "onTime": body.get("onTime") is True,
                                "wouldCollaborateAgain": bool(body.get("wouldCollaborateAgain", True)),
                                "comment": comment,
                                "createdAt": datetime.now(timezone.utc).isoformat(),
                            }
                        )
                        return self.send_json(201, serialize_thread(neg, uid))

                # Brand campaign dashboard routes
                if len(parts) >= 3 and parts[0] == "brand-dashboard" and parts[1] == "campaigns":
                    user = self.current_user()
                    if not user:
                        raise APIError(401, "Sign in required.")
                    if user["role"] != "brand":
                        raise APIError(403, "My campaigns is for brand accounts.")
                    cid = parts[2]
                    campaign = next((l for l in LISTINGS if l["id"] == cid and l["ownerId"] == user["id"] and l["ownerRole"] == "brand"), None)
                    if not campaign:
                        raise APIError(404, "Campaign not found.")

                    if len(parts) == 3 and method == "GET":
                        accepted = [n for n in NEGOTIATIONS.values() if n["listingId"] == cid and n.get("acceptedOfferId")]
                        creators_out = []
                        for n in sorted(accepted, key=lambda x: x["initiatorName"]):
                            c_posts = [p for (nid, _), p in POST_METRICS.items() if nid == n["id"]]
                            creators_out.append({"id": n["id"], "name": n["initiatorName"], "posts": c_posts})
                        return self.send_json(
                            200,
                            {
                                "id": campaign["id"],
                                "title": campaign["title"],
                                "ownerName": campaign["ownerName"],
                                "platform": campaign["platform"],
                                "asOf": str(date.today()),
                                "status": campaign["status"],
                                "creators": creators_out,
                            },
                        )

                    if len(parts) == 4 and parts[3] == "offers" and method == "GET":
                        view_mode = query.get("view", ["all"])[0]
                        negs = [n for n in NEGOTIATIONS.values() if n["listingId"] == cid]
                        items_out = []
                        for n in sorted(negs, key=lambda x: x["updatedAt"], reverse=True):
                            offer_id = n.get("acceptedOfferId") or n.get("activeOfferId")
                            offer = next((e for e in n["entries"] if e["id"] == offer_id), None) if offer_id else None
                            st = (
                                "agreed"
                                if n.get("acceptedOfferId")
                                else ("open" if not offer else ("waiting" if offer["authorId"] == user["id"] else "your_turn"))
                            )
                            if view_mode == "your_turn" and st != "your_turn":
                                continue
                            c = next((cr for cr in CREATORS.values() if cr["userId"] == n["initiatorId"]), None)
                            channels = []
                            if c:
                                shares_audience = any(e["kind"] == "offer" and e["authorId"] == n["initiatorId"] for e in n["entries"])
                                for plat, field in (("instagram", "instagramHandle"), ("youtube", "youTubeHandle"), ("tiktok", "tikTokHandle"), ("facebook", "facebookHandle")):
                                    h = c.get(field)
                                    if not h:
                                        continue
                                    m = next((mc for mc in c.get("channelMetrics", []) if mc["platform"] == plat), None) if shares_audience else None
                                    channels.append(
                                        {
                                            "platform": plat,
                                            "handle": h,
                                            "followers": m.get("followers") if m else None,
                                            "reach30d": m.get("reach30d") if m else None,
                                            "reportedOn": m.get("reportedOn") if m else None,
                                        }
                                    )
                            items_out.append(
                                {
                                    "negotiationId": n["id"],
                                    "status": st,
                                    "creator": {
                                        "id": c["id"] if c else None,
                                        "name": c["displayName"] if c else n["initiatorName"],
                                        "bio": c["bio"] if c else "",
                                        "offersUgc": bool(c.get("offersUgc", False)) if c else False,
                                        "niches": c["niches"] if c else [],
                                        "ageGroups": c["ageGroups"] if c else [],
                                        "channels": channels,
                                        "trustSummary": build_trust_summary("creator", n["initiatorId"], bool(c.get("offersUgc", False))) if c else None,
                                    },
                                    "offer": None
                                    if not offer
                                    else {
                                        "totalMinor": offer["totalMinor"],
                                        "spotCount": offer["spotCount"],
                                        "note": offer.get("text"),
                                    },
                                }
                            )
                        return self.send_json(
                            200,
                            {
                                "items": items_out,
                                "currency": campaign["currency"],
                                "platform": campaign["platform"],
                                "productValueMinor": campaign.get("productValueMinor"),
                                "deliveryMode": campaign.get("deliveryMode", "creator_post"),
                                "compensationType": campaign.get("compensationType", "paid"),
                                "hasMore": False,
                            },
                        )

                    if len(parts) == 4 and parts[3] == "posts" and method == "PUT":
                        body = self.read_json_body()
                        nid = str(body.get("creatorId") or "")
                        post_url = str(body.get("postUrl") or "").strip()
                        pub_on = str(body.get("publishedOn") or "")
                        obs_on = str(body.get("observedOn") or "")
                        has_link = bool(body.get("hasLink"))
                        key = (nid, post_url)
                        existing_post = POST_METRICS.get(key)
                        history = list(existing_post["history"]) if existing_post else []
                        snap = {
                            "observedOn": obs_on,
                            "views": body.get("views"),
                            "likes": body.get("likes"),
                            "shares": body.get("shares"),
                            "hasLink": has_link,
                            "linkClicks": body.get("linkClicks"),
                        }
                        history = [h for h in history if h["observedOn"] != obs_on] + [snap]
                        history.sort(key=lambda h: h["observedOn"])
                        POST_METRICS[key] = {
                            "negotiationId": nid,
                            "postUrl": post_url,
                            "publishedOn": existing_post["publishedOn"] if existing_post else pub_on,
                            **snap,
                            "updatedAt": datetime.now(timezone.utc).isoformat(),
                            "history": history,
                        }
                        self.send_response(204)
                        self.end_headers()
                        return

                raise APIError(404, "Endpoint not found.")
        except APIError as err:
            return self.send_json(err.status, err.payload)

    def resolve_clean_route(self):
        parsed = urlsplit(self.path)
        clean_path = unquote(parsed.path)
        qs = ("?" + parsed.query) if parsed.query else ""

        if re.fullmatch(r"/dashboard(?:\.html)?/?", clean_path):
            sep = "&" if parsed.query else "?"
            self.send_response(302)
            self.send_header("Location", f"/my-campaigns{qs}{sep}view=performance" if parsed.query else "/my-campaigns?view=performance")
            self.end_headers()
            return True

        if re.fullmatch(r"/index(?:\.html)?/?", clean_path):
            self.send_response(302)
            self.send_header("Location", "/" + qs)
            self.end_headers()
            return True

        m_html = re.fullmatch(r"/([a-z][a-z-]*)\.html", clean_path)
        if m_html and (ROOT / f"{m_html.group(1)}.html").is_file():
            self.send_response(302)
            self.send_header("Location", f"/{m_html.group(1)}{qs}")
            self.end_headers()
            return True

        m_clean = re.fullmatch(r"/([a-z][a-z-]*)/?", clean_path)
        if m_clean:
            slug = m_clean.group(1)
            html_file = ROOT / f"{slug}.html"
            if html_file.is_file():
                if clean_path.endswith("/"):
                    self.send_response(302)
                    self.send_header("Location", f"/{slug}{qs}")
                    self.end_headers()
                    return True
                self.path = f"/{slug}.html{qs}"
        return False

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self.handle_api()
        if self.resolve_clean_route():
            return
        return super().do_GET()

    def do_HEAD(self):
        if self.resolve_clean_route():
            return
        return super().do_HEAD()

    do_POST = do_PUT = do_PATCH = do_DELETE = handle_api


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Kollabri local development server with clean routes and local API.")
    parser.add_argument("--port", type=int, default=8735)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), KollabriDevHandler) as httpd:
        print(f"Kollabri local server running at http://localhost:{args.port}/", flush=True)
        httpd.serve_forever()
