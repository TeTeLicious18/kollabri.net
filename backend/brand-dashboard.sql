BEGIN;

CREATE TABLE IF NOT EXISTS "CampaignPostMetrics" (
    "NegotiationId" uuid NOT NULL REFERENCES "MarketplaceNegotiations" ("Id") ON DELETE CASCADE,
    "PostUrl" character varying(500) NOT NULL,
    "Views" integer CHECK ("Views" >= 0),
    "Likes" integer CHECK ("Likes" >= 0),
    "Shares" integer CHECK ("Shares" >= 0),
    "HasLink" boolean NOT NULL,
    "LinkClicks" integer CHECK ("LinkClicks" IS NULL OR ("HasLink" AND "LinkClicks" >= 0)),
    "UpdatedAt" timestamp with time zone NOT NULL,
    PRIMARY KEY ("NegotiationId", "PostUrl")
);

ALTER TABLE "CampaignPostMetrics"
    ADD COLUMN IF NOT EXISTS "PublishedOn" date,
    ADD COLUMN IF NOT EXISTS "ObservedOn" date;

CREATE TABLE IF NOT EXISTS "CampaignPostSnapshots" (
    "NegotiationId" uuid NOT NULL,
    "PostUrl" character varying(500) NOT NULL,
    "ObservedOn" date NOT NULL,
    "Views" integer CHECK ("Views" >= 0),
    "Likes" integer CHECK ("Likes" >= 0),
    "Shares" integer CHECK ("Shares" >= 0),
    "HasLink" boolean NOT NULL,
    "LinkClicks" integer CHECK ("LinkClicks" IS NULL OR ("HasLink" AND "LinkClicks" >= 0)),
    PRIMARY KEY ("NegotiationId", "PostUrl", "ObservedOn"),
    FOREIGN KEY ("NegotiationId", "PostUrl") REFERENCES "CampaignPostMetrics" ("NegotiationId", "PostUrl") ON DELETE CASCADE
);

COMMIT;
