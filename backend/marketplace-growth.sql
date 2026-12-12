-- Additive PostgreSQL migration for Portfolio Media Kit, Brand Shortlists, Verified Reviews, and UGC/Barter/Structured Briefs.

BEGIN;

ALTER TABLE "Creators" ADD COLUMN IF NOT EXISTS "OffersUgc" boolean NOT NULL DEFAULT false;
ALTER TABLE "Creators" ADD COLUMN IF NOT EXISTS "PortfolioJson" jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "DeliveryMode" text NOT NULL DEFAULT 'creator_post';
ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "CompensationType" text NOT NULL DEFAULT 'paid';
ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "GiftedProduct" text;
ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "ProductValueMinor" bigint;
ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "BriefHook" text;
ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "BriefDos" text;
ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "BriefDonts" text;
ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "BriefMandatoryTags" text;
ALTER TABLE "MarketplaceListings" ADD COLUMN IF NOT EXISTS "UsageRights" text NOT NULL DEFAULT 'none';

CREATE TABLE IF NOT EXISTS "BrandShortlistItems" (
    "Id" uuid PRIMARY KEY,
    "BrandUserId" uuid NOT NULL REFERENCES "Users"("Id") ON DELETE CASCADE,
    "CreatorId" uuid NOT NULL REFERENCES "Creators"("Id") ON DELETE CASCADE,
    "CampaignId" uuid REFERENCES "MarketplaceListings"("Id") ON DELETE SET NULL,
    "Note" text,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT "UX_BrandShortlistItems_Brand_Creator_Campaign" UNIQUE NULLS NOT DISTINCT ("BrandUserId", "CreatorId", "CampaignId")
);

CREATE INDEX IF NOT EXISTS "IX_BrandShortlistItems_BrandUserId" ON "BrandShortlistItems" ("BrandUserId", "CreatedAt" DESC);

CREATE TABLE IF NOT EXISTS "CollaborationReviews" (
    "Id" uuid PRIMARY KEY,
    "NegotiationId" uuid NOT NULL REFERENCES "MarketplaceNegotiations"("Id") ON DELETE CASCADE,
    "AuthorUserId" uuid NOT NULL REFERENCES "Users"("Id") ON DELETE RESTRICT,
    "TargetUserId" uuid NOT NULL REFERENCES "Users"("Id") ON DELETE RESTRICT,
    "AuthorName" text NOT NULL,
    "AuthorRole" text NOT NULL,
    "CampaignTitle" text NOT NULL,
    "Rating" integer NOT NULL CHECK ("Rating" BETWEEN 1 AND 5),
    "OnTime" boolean NOT NULL DEFAULT true,
    "WouldCollaborateAgain" boolean NOT NULL DEFAULT true,
    "Comment" text NOT NULL,
    "CreatedAt" timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT "UX_CollaborationReviews_Negotiation_Author" UNIQUE ("NegotiationId", "AuthorUserId")
);

CREATE INDEX IF NOT EXISTS "IX_CollaborationReviews_TargetUserId" ON "CollaborationReviews" ("TargetUserId", "CreatedAt" DESC);

COMMIT;
