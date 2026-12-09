# Kollabri

Kollabri is a marketplace for brand partnerships. Brands can discover content creators for their campaigns, and creators can find campaigns and express interest.

## Project status

The frontend is static HTML, CSS, and vanilla JS: a public landing page (`index.html`), a dedicated brand workspace (`brands.html`), a creator profile page (`creators.html`), brand- and creator-facing discovery pages (`discover.html`, `discover-brands.html`), public showcase profile pages (`creator-profile.html`, `brand-profile.html`), a brand campaign submission page (`post-campaign.html`), an interactive open-campaigns board (`campaigns.html`) with individual campaign & application pages (`campaign.html`), a unified partnership messaging inbox (`messages.html`), and a login/sign-up page (`login.html`). The backend is an ASP.NET Core API (`backend/Kollabri.Api`) backed by a real PostgreSQL database — see "Backend" below.

## First milestone

- ~~Design a PostgreSQL schema for brands and creator profiles.~~ Done — see "Backend" (closes issue #1; the schema will keep evolving as features need it).
- Use the public landing page and creator profile page to introduce the platform to both audiences.
- ~~Agree on the API contract before connecting the frontend to the database.~~ Done for auth, creators, and brands — see "Backend".
- Integrate real reach data from Instagram, YouTube, TikTok, and Facebook (tracked separately; see "Known gaps" below).

The planned hosting environment is an Azure Windows Server VM running IIS, with `kollabri.me` as the domain. Keep PostgreSQL private; only the application should connect to it.

## Working together

1. Pick a GitHub issue and agree on its scope before starting.
2. Update your local `main` and create a separate branch for the issue.
3. Open a pull request that links the issue and explains what changed and how you tested it.
4. Either contributor can merge their own pull request once it's ready — `main` has no required review, so merging doesn't wait on the other person's approval. Still skim the diff yourself before merging, and flag anything you want a second opinion on.

Both contributors can use Copilot in VS Code. Shared project guidance lives in [the Copilot instructions](.github/copilot-instructions.md). Record decisions in the issue or pull request so the other contributor can pick up the work without needing access to your chat.

### Shared design language

The merged [landing page](index.html), [creator profile page](creators.html), and [stylesheet](css/style.css) are the design reference for both contributors and their Copilot sessions: a dark purple theme (see the color tokens in `:root`), the self-hosted Inter font, rounded cards and pill-shaped chips, and smooth hover/scroll animations (see `.reveal` in the stylesheet and `js/site.js`). Reuse these tokens and components rather than creating a parallel theme. Keep public copy in plain English for brands and creators unless the team agrees to localize it.

If either contributor wants to change the visual direction or copy language, agree in the issue first and update the shared reference in the same pull request. Design decisions in the repo apply to both contributors regardless of who or which Copilot originally proposed them.

Never commit credentials or `.env` files. When the app needs environment variables, document their names with placeholder values in `.env.example`.

### Third-party assets

- **Font:** [Inter](https://rsms.me/inter/) (`fonts/inter-variable.woff2`), SIL Open Font License 1.1. Self-hosted so visitor requests never leave our server, unlike linking to a Google Fonts CDN.
- **Platform icons:** [Simple Icons](https://simpleicons.org/) (`img/icons/*.svg`), CC0 1.0 (public domain). These are community-made glyphs that reference Instagram, YouTube, TikTok, and Facebook; they are not the platforms' official trademarked logo files. Do not substitute official brand assets downloaded from each platform's press/brand page without first checking its current brand guidelines.

## Backend

The API (`backend/Kollabri.Api`) is an ASP.NET Core 8 minimal API using EF Core + Npgsql. It's hosted under IIS as a sub-application at `/api` (its own app pool, "No Managed Code", via the ASP.NET Core Module). Routes in the code omit the `/api` prefix (e.g. `/auth/login`, `/creators`) because IIS strips it before forwarding; the browser still calls the full `/api/...` path.

**Endpoints:** `POST /api/auth/register` (accepts an optional `gender`, stored only for creators), `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/creators`, `GET /api/brands`, `GET /api/creators/me` and `PUT /api/creators/me` (both require a signed-in creator), `GET /api/creators/{id}/photo` (public, streams the creator's avatar), `POST /api/creators/me/photo` (requires a signed-in creator, uploads a new avatar), `GET /api/health`. Auth uses an httpOnly session cookie (not a JWT in local storage). Passwords are hashed with `Microsoft.AspNetCore.Identity.PasswordHasher`, never stored or logged in plain text.

**Avatar photos:** stored in Azure Blob Storage (`stkollabridev`, container `avatars`), but the storage account has no public network access, no anonymous blob access, and no shared-key access (enforced by an org-level Azure Policy on this subscription). The API's VM has a system-assigned managed identity granted **Storage Blob Data Contributor** on the account, and reaches it over a **private endpoint** (`pe-stkollabridev-blob`) in the VM's VNet. Because the storage account blocks all public internet traffic, a direct (even SAS-signed) blob URL would fail to load in a browser — so the API never returns one. Instead `GET /api/creators/{id}/photo` and `POST /api/creators/me/photo` have the API fetch/write the blob itself (via the managed identity) and stream the bytes through its own already-public endpoint. Keep this proxy pattern for any future blob-backed media.

**Database:** Azure Database for PostgreSQL Flexible Server, named `kollabri-dev-pg`, in **North Europe** (Sweden Central had no Burstable-tier capacity at creation time for any SKU). It uses **private access only** (VNet-integrated, no public endpoint) in its own VNet (`vnet-northeurope-pg`), peered to the web VM's VNet (`vnet-swedencentral-2`) so the VM can reach it privately across regions. The private DNS zone (`kollabripg.private.postgres.database.azure.com`) is linked to **both** VNets — peering alone does not share DNS resolution, so a zone must be linked to every VNet that needs to resolve the server's name.

The schema (`Users`, `Brands`, `Creators`) is created automatically via EF Core's `EnsureCreated()` on app startup — there are no migration files yet (no local .NET SDK was available to scaffold them). Switch to proper EF Core migrations before the schema needs to change in place on data that must be preserved.

**Secrets:** the connection string (admin credentials included) is set only as an environment variable (`ConnectionStrings__KollabriDb`) on the `KollabriApiPool` IIS application pool — never in this repo. To rotate or retrieve the database admin password, use **Reset password** on the `kollabri-dev-pg` resource in the Azure Portal, then update the app pool's environment variable and restart the pool.

### Romanian creator catalogue

The public editorial catalogue uses a separate PostgreSQL table (`backend/creator-demo.sql`). Apply that schema and import the reviewed catalogue on the private database before deploying the API. Keep the import outside the repository. Editorial profiles are not Kollabri members and are not mixed into the standard member listing.

Open `creator-demo.html` from Discover creators. The page requires no login and reads `GET /api/demo/creators`, which returns up to 50 editorial profiles ordered by reported Instagram followers. PostgreSQL remains private.

The catalogue displays round avatars in cards and profile previews, with source links and licensed photo credits. Profiles without a usable photo show the creator's initials in the same circle.

The homepage Featured spotlight uses the same read-only catalogue, shows reported Instagram counts, and links each creator to their catalogue entry and photo credits. The brand row contains editorial examples, not members or partners, and links to their official sites. It uses Wikimedia Commons logos marked public domain for [eMAG](https://commons.wikimedia.org/wiki/File:Logo_eMAG_(2019).svg), [Dacia](https://commons.wikimedia.org/wiki/File:Dacia_2021_logo_green.svg), [Banca Transilvania](https://commons.wikimedia.org/wiki/File:Banca_Transilvania_logo.svg), [Farmec](https://commons.wikimedia.org/wiki/File:Farmec_logo.svg), [Altex](https://commons.wikimedia.org/wiki/File:Altex_logo.svg), and [5 to go](https://commons.wikimedia.org/wiki/File:5_to_go_logo.svg). The marks may still be trademarks. Brands without a verified logo, or whose logo fails to load, show a monogram.

Import JSON objects with `displayName`, `bio` (optional), `niches` (array), and `channels` (array of `platform`, `handle`, `url`, and optional `followers`, `rounded`, `checkedOn`, `sourceUrl`). Do not add unverified metrics or channels. An optional Wikimedia Commons `photo` can include `url`, `credit`, `sourceUrl`, `license`, and `licenseUrl` after verifying reuse rights. Do not import account credentials or private contact information.

### Local development

There's no local PostgreSQL or `.env` workflow yet since the database is private (VNet-only) and the API currently only runs where it was published (the IIS VM). To change the API, edit `backend/Kollabri.Api`, then rebuild and republish on the VM (the VM has the .NET 8 SDK and ASP.NET Core Hosting Bundle installed). Stop the `KollabriApiPool` app pool before `dotnet publish` (it locks the running DLL), then start it again.

## Known gaps

- **Social platform connections are not live.** The "Connect" buttons on `creators.html` only show a status message; they do not call Instagram, YouTube, or TikTok. Real reach data requires registering an app with each platform, getting it approved (Meta App Review, Google OAuth verification, TikTok developer approval), and storing tokens server-side (in PostgreSQL, never in the repo or client-side). Agree on scope and request/response shapes in an issue before starting this work (tracked in issue #4).
- **No cache-busting for static assets.** IIS/browsers can cache `css/style.css` and the `js/*.js` files, so a repeat visitor may not see a deployed update until the cache expires or they hard-refresh. New visitors always get the latest files. Consider versioned filenames or query strings if this becomes a problem.
- **HTTPS and `kollabri.me` are still pending.** The site is only served over `http://135.225.128.10/` for now (see "Deploy the site to IIS").
- **Signed-in sessions don't survive an app pool restart.** ASP.NET Core's Data Protection keys (used to protect the auth cookie) are only kept in memory/on-disk per app pool instance; every `KollabriApiPool` restart (which every deployment currently does) invalidates all existing session cookies and signs everyone out. Fix by persisting the Data Protection keys (e.g. to a file path outside the app folder, or a blob container) and registering them explicitly in `Program.cs`.
- **Campaign announcements, partnership messages, and Facebook handle persistence are browser-local for now.** Submitting a campaign on `post-campaign.html`, applying on `campaign.html`, or managing conversations on `messages.html` stores data in `localStorage` (`js/campaigns-data.js`, `js/messages.js`), and `facebookHandle` on `creators.html` is saved in `localStorage` until the corresponding PostgreSQL migrations are introduced.

## Progress log

- **Public landing page** (`index.html`, `css/style.css`) — static, framework-free, responsive page explaining Kollabri to brands and creators. Addresses issue #2. No auth or database access. Verified at desktop and mobile widths.
  - Hosted at `http://135.225.128.10/` pending DNS cutover to `kollabri.me`.
  - Future pages/components should reuse the existing design tokens and layout patterns in `css/style.css` (colors, spacing, container width, button/card styles) to keep the site visually consistent as new sections are added.
- **Discover creators page** (`discover.html`, `js/discover.js`, plus additions to `css/style.css`) — brand-facing page linked from the "Discover creators by niche and audience" item on the landing page and the main nav. A niche filter and an audience-age-group filter (built from the existing `.chip`/`.chip-group` styles) filter a grid of creator cards (`.creator-card`) shown below. Originally shipped with hardcoded sample data; now fetches `GET /api/creators` (see "Backend"). Verified at desktop and mobile widths; matches the dark-purple theme and Inter font from the shared design language below.
- **Backend, login/sign-up, and live discovery** (`backend/Kollabri.Api`, `login.html`, `js/auth.js`, `discover-brands.html`, `js/discover-brands.js`) — real PostgreSQL-backed register/login/logout/me, and both discovery pages now read live data instead of samples. See "Backend" for the architecture and "Known gaps" for what's intentionally not wired up yet.
- **Profile completion** (`creators.html`, `js/creators.js`, register's optional gender field in `login.html`/`js/auth.js`) — signing up or logging in as a creator now redirects to `creators.html`, which loads and saves the real profile via `GET`/`PUT /api/creators/me`. The fixed progress ring follows scrolling while the authenticated profile editor is in view and fills in as About, Platforms, Audience age groups, Niches, and Promote are completed. Guests and brands see the sign-in prompt without the editor or ring.
- **Niche taxonomy expansion, Facebook support, campaign marketplace, redesigned "How it works", and Featured Spotlight**:
  - Alphabetized and expanded the shared niche list to 21 categories (adding Automotive, Books & Literature, DIY & Crafts, Home & Decor, and Photography) across `discover.html`, `creators.html`, and `post-campaign.html`, and added **Facebook** (`img/icons/facebook.svg`) across creator profiles, discovery, and campaign filters.
  - Added a dedicated brand workspace (`brands.html`), brand campaign posting form (`post-campaign.html`, `js/post-campaign.js`), an interactive expandable campaigns board for creators (`campaigns.html`, `js/campaigns.js`), and standalone campaign announcement & application pages (`campaign.html`, `js/campaign-detail.js`, `js/campaigns-data.js`).
  - Redesigned `#how-it-works` on `index.html` as a vertical two-halves layout (**For Brands** on the left, **For Creators** on the right) and added role-personalized `#how-it-works` step-card sections at the bottom of `brands.html` and `creators.html`.
  - Added a dual-row continuous right-to-left **Featured spotlight** marquee below the homepage hero (`js/spotlight.js`, `js/profiles-data.js`) with elevated glass/gradient cards, illustrated creator portraits + total follower badges, and brand monogram badges, each linking to dedicated showcase profile pages (`creator-profile.html`, `brand-profile.html`).
- **Avatar uploads on Azure Blob Storage, and sign-in-aware navigation** (closes issue #6):
  - Creators can now upload a profile photo on `creators.html`; it's stored in Azure Blob Storage and served through a backend proxy endpoint (see "Backend" → "Avatar photos") rather than a direct blob URL, since the storage account has no public network access.
  - Every page's nav now checks `GET /api/auth/me` (`js/site.js`, `setupAccountNav()`) and swaps the Log in / Sign up links for a **My Profile** menu (Complete my profile / Sign out) once signed in.
  - The sign-up form (`login.html`) now offers four role chips — **I'm a Creator**, **I work for a creator**, **I'm a Brand**, **I work for a brand** — the first two map to the creator account type and the last two to brand, same as before.
  - Added a subtle fixed dot-pattern background across the site (`css/style.css`).
- **Site-wide glassmorphic showcase design, replayable animations, and unified Brand & Creator Messages hub** (`messages.html`, `js/messages.js`, plus updates across all 12 HTML pages, `js/site.js`, and `css/style.css`):
  - Unified the elevated glassmorphic visual language across **all 12 pages** (`index.html`, `brands.html`, `creators.html`, `discover.html`, `discover-brands.html`, `post-campaign.html`, `campaigns.html`, `campaign.html`, `creator-profile.html`, `brand-profile.html`, `messages.html`, and `login.html`) with frosted-glass navbar/footer accents, ambient radial hero orbs, pulsing eyebrow badges, gradient-highlighted headings, elevated glass form/filter shells, light-sheen creator/campaign cards, and a centered glass auth card on `login.html`.
  - Upgraded the homepage hero (`index.html`) with line-by-line blur-to-crisp kinetic typography and an animated gradient shimmer on *"brands and creators"*, and redesigned **For Brands** (`index.html` and `brands.html`) and **For Creators** (`index.html`) as two-column glass showcase cards with luminous top-border beam sweeps and 3D staggered interactive workflow cards.
  - Upgraded all three **How Kollabri works** sections (`index.html#how-it-works` split view, `brands.html#how-it-works`, and `creators.html#how-it-works`) with glassmorphic dual-tone shells, top laser border sweeps, connected glowing vertical timeline rails with step tags on the homepage, and 2×2 bento step cards with numeric watermarks and staggered 3D reveals on the Brand and Creator workspaces.
  - Upgraded `js/site.js` with bidirectional replayable scroll reveals across all pages, staggered above-the-fold entrance choreography on page open, kinetic inner-page heroes, and a `MutationObserver` for asynchronously unhidden panels (`#auth-required`, `#profile-content`, `#campaign-detail`, public profiles) and dynamic card grids so scrolling up/down or opening any page replays crisp entrance animations without boundary flicker.
  - Turned *"Keep all communication in one place"* (on `index.html` and `brands.html`) and creator inbox CTAs (on `index.html` and `creators.html`, plus navbar links) into links to `messages.html`, supporting both **Brand inbox** (`?role=brand`) and **Creator inbox** (`?role=creator`) views with three interactive folders: **Request messages** (accept to move into Messages or block), **Messages** (active chat composer + block option), and **Blocked** (unblock to restore).

## Deploy the site to IIS

There is no build step for the frontend. Publish `index.html`, `brands.html`, `creators.html`, `discover.html`, `discover-brands.html`, `creator-profile.html`, `brand-profile.html`, `post-campaign.html`, `campaigns.html`, `campaign.html`, `messages.html`, `login.html`, `css/style.css`, `js/*.js`, `fonts/inter-variable.woff2`, and `img/icons/*.svg` from the same `main` revision to the IIS site's physical directory, preserving the `css`, `js`, `fonts`, and `img` subdirectories. Back up existing versions of those files before replacing them. Do not copy the repository or `.git` to the web root.

Make sure IIS has Static Content enabled (including a MIME type for `.woff2`) and serves `index.html` as a default document. Verify `/`, `/brands.html`, `/creators.html`, `/discover.html`, `/discover-brands.html`, `/creator-profile.html`, `/brand-profile.html`, `/post-campaign.html`, `/campaigns.html`, `/campaign.html`, `/messages.html`, `/login.html`, `/css/style.css`, and `/fonts/inter-variable.woff2` return HTTP 200. The domain's DNS must point to the VM's static public IP, and IIS needs a valid HTTPS binding for `kollabri.me` before using the domain over HTTPS.

For the API, the VM needs the **.NET 8 SDK** and the **ASP.NET Core 8.0 Hosting Bundle** installed (the hosting bundle registers the ASP.NET Core Module with IIS; a plain IIS install doesn't have it). Publish `backend/Kollabri.Api` with `dotnet publish -c Release -o <folder>` and point the `/api` IIS Application (its own app pool, "No Managed Code") at that folder. Verify `/api/health` returns `{"status":"ok"}`.
