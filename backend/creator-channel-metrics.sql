BEGIN;

CREATE TABLE IF NOT EXISTS "CreatorChannelMetrics" (
    "CreatorId" uuid NOT NULL REFERENCES "Creators" ("Id") ON DELETE CASCADE,
    "Platform" text NOT NULL CHECK ("Platform" IN ('instagram', 'youtube', 'tiktok', 'facebook')),
    "Followers" integer CHECK ("Followers" >= 0),
    "Reach30d" integer CHECK ("Reach30d" >= 0),
    "ReportedOn" date NOT NULL,
    PRIMARY KEY ("CreatorId", "Platform"),
    CHECK ("Followers" IS NOT NULL OR "Reach30d" IS NOT NULL)
);

COMMIT;
