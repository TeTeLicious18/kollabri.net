BEGIN;

CREATE TABLE IF NOT EXISTS "MarketplaceListings" (
    "Id" uuid PRIMARY KEY,
    "OwnerId" uuid NOT NULL REFERENCES "Users" ("Id") ON DELETE RESTRICT,
    "OwnerName" text NOT NULL,
    "OwnerRole" text NOT NULL,
    "Title" text NOT NULL,
    "Description" text NOT NULL,
    "Platform" text NOT NULL,
    "Format" text NOT NULL,
    "Currency" text NOT NULL,
    "SpotCount" integer NOT NULL,
    "TotalMinor" bigint NOT NULL,
    "CreatedAt" timestamp with time zone NOT NULL,
    "ClosedAt" timestamp with time zone
);

ALTER TABLE "MarketplaceListings"
    ADD COLUMN IF NOT EXISTS "StartDate" date,
    ADD COLUMN IF NOT EXISTS "EndDate" date;

CREATE TABLE IF NOT EXISTS "MarketplaceNegotiations" (
    "Id" uuid PRIMARY KEY,
    "ListingId" uuid NOT NULL REFERENCES "MarketplaceListings" ("Id") ON DELETE RESTRICT,
    "InitiatorId" uuid NOT NULL REFERENCES "Users" ("Id") ON DELETE RESTRICT,
    "InitiatorName" text NOT NULL,
    "ActiveOfferId" uuid,
    "AcceptedOfferId" uuid,
    "Revision" integer NOT NULL,
    "UpdatedAt" timestamp with time zone NOT NULL
);

CREATE TABLE IF NOT EXISTS "MarketplaceEntries" (
    "Id" uuid PRIMARY KEY,
    "NegotiationId" uuid NOT NULL REFERENCES "MarketplaceNegotiations" ("Id") ON DELETE CASCADE,
    "AuthorId" uuid NOT NULL REFERENCES "Users" ("Id") ON DELETE RESTRICT,
    "Sequence" integer NOT NULL,
    "Kind" text NOT NULL,
    "Text" text,
    "TotalMinor" bigint,
    "SpotCount" integer,
    "OfferId" uuid,
    "CreatedAt" timestamp with time zone NOT NULL
);

ALTER TABLE "MarketplaceNegotiations"
    ADD COLUMN IF NOT EXISTS "InitiatorReadSequence" integer,
    ADD COLUMN IF NOT EXISTS "OwnerReadSequence" integer,
    ADD COLUMN IF NOT EXISTS "CollaborationStatus" text,
    ADD COLUMN IF NOT EXISTS "CollaborationDueDate" date,
    ADD COLUMN IF NOT EXISTS "CollaborationDeliveryUrl" text,
    ADD COLUMN IF NOT EXISTS "CollaborationRevisionNote" text,
    ADD COLUMN IF NOT EXISTS "CollaborationVersion" integer NOT NULL DEFAULT 0;

-- Existing history starts as read. Reapplying the script preserves each member's read position.
UPDATE "MarketplaceNegotiations"
SET "InitiatorReadSequence" = COALESCE("InitiatorReadSequence", "Revision"),
    "OwnerReadSequence" = COALESCE("OwnerReadSequence", "Revision")
WHERE "InitiatorReadSequence" IS NULL OR "OwnerReadSequence" IS NULL;

ALTER TABLE "MarketplaceNegotiations"
    ALTER COLUMN "InitiatorReadSequence" SET DEFAULT 0,
    ALTER COLUMN "InitiatorReadSequence" SET NOT NULL,
    ALTER COLUMN "OwnerReadSequence" SET DEFAULT 0,
    ALTER COLUMN "OwnerReadSequence" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "IX_MarketplaceListings_OwnerId" ON "MarketplaceListings" ("OwnerId");
CREATE INDEX IF NOT EXISTS "IX_MarketplaceListings_CreatedAt_Id" ON "MarketplaceListings" ("CreatedAt", "Id");
CREATE INDEX IF NOT EXISTS "IX_MarketplaceNegotiations_InitiatorId" ON "MarketplaceNegotiations" ("InitiatorId");
CREATE UNIQUE INDEX IF NOT EXISTS "IX_MarketplaceNegotiations_ListingId_InitiatorId"
    ON "MarketplaceNegotiations" ("ListingId", "InitiatorId");
CREATE INDEX IF NOT EXISTS "IX_MarketplaceEntries_AuthorId" ON "MarketplaceEntries" ("AuthorId");
CREATE UNIQUE INDEX IF NOT EXISTS "IX_MarketplaceEntries_NegotiationId_Sequence"
    ON "MarketplaceEntries" ("NegotiationId", "Sequence");

COMMIT;
