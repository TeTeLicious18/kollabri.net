CREATE TABLE IF NOT EXISTS "CreatorDemoProfiles" (
    "InstagramHandle" text PRIMARY KEY CHECK ("InstagramHandle" ~ '^[a-z0-9._]{1,30}$'),
    "InstagramFollowers" integer NOT NULL CHECK ("InstagramFollowers" >= 0),
    "Profile" jsonb NOT NULL CHECK (jsonb_typeof("Profile") = 'object')
);
