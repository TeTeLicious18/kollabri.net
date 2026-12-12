BEGIN;

CREATE TABLE IF NOT EXISTS "CreatorSocialConnections" (
    "CreatorId" uuid NOT NULL REFERENCES "Creators" ("Id") ON DELETE CASCADE,
    "Platform" text NOT NULL CHECK ("Platform" IN ('instagram', 'youtube', 'tiktok')),
    "ProtectedGrant" text NOT NULL,
    "VerifiedAt" timestamp with time zone NOT NULL,
    "Version" uuid NOT NULL,
    PRIMARY KEY ("CreatorId", "Platform")
);

CREATE INDEX IF NOT EXISTS "IX_CreatorSocialConnections_VerifiedAt" ON "CreatorSocialConnections" ("VerifiedAt");

COMMIT;
