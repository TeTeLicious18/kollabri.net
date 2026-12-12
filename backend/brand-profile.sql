BEGIN;

ALTER TABLE "Brands"
    ADD COLUMN IF NOT EXISTS "Location" text,
    ADD COLUMN IF NOT EXISTS "TypicalBudget" text,
    ADD COLUMN IF NOT EXISTS "LogoBlobName" text,
    ADD COLUMN IF NOT EXISTS "TargetTiers" text[] NOT NULL DEFAULT ARRAY[]::text[],
    ADD COLUMN IF NOT EXISTS "TargetPlatforms" text[] NOT NULL DEFAULT ARRAY[]::text[],
    ADD COLUMN IF NOT EXISTS "PartnerNiches" text[] NOT NULL DEFAULT ARRAY[]::text[];

COMMIT;
