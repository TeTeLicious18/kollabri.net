# Kollabri

Kollabri is a marketplace for brand partnerships. Brands can discover content creators for their campaigns, and creators can find campaigns and express interest.

## Project status

The frontend is static HTML, CSS, and vanilla JS: a public landing page (`index.html`), a dedicated brand workspace (`brands.html`), a creator profile page (`creators.html`), brand- and creator-facing discovery pages (`discover.html`, `discover-brands.html`), public showcase profile pages (`creator-profile.html`, `brand-profile.html`), a brand campaign submission page (`post-campaign.html`), an interactive open-campaigns board (`campaigns.html`) with individual campaign & application pages (`campaign.html`), a unified partnership messaging inbox (`messages.html`), and a login/sign-up page (`login.html`). The backend is an ASP.NET Core API (`backend/Kollabri.Api`) backed by a real PostgreSQL database — see "Backend" below.

## First milestone

- ~~Design a PostgreSQL schema for brands and creator profiles.~~ Done — see "Backend"; the schema will keep evolving as features need it.
- Use the public landing page and creator profile page to introduce the platform to both audiences.
- ~~Agree on the API contract before connecting the frontend to the database.~~ Done for auth, creators, and brands — see "Backend".
- Integrate real reach data from Instagram, YouTube, TikTok, and Facebook (tracked separately; see "Known gaps" below).

Kollabri runs on an Azure Windows Server VM with IIS at [kollabri.net](https://kollabri.net/). Keep PostgreSQL private; only the application should connect to it.

## Working together

1. Pick a GitHub issue and agree on its scope before starting.
2. Update your local `main` and create a separate branch for the issue.
3. Open a pull request that links the issue and explains what changed and how you tested it.
4. Either contributor can merge their own pull request once it's ready — `main` has no required review, so merging doesn't wait on the other person's approval. Still skim the diff yourself before merging, and flag anything you want a second opinion on.

Both contributors can use Copilot in VS Code. Shared project guidance lives in [the Copilot instructions](.github/copilot-instructions.md). Record decisions in the issue or pull request so the other contributor can pick up the work without needing access to your chat.

Development continues in [TeTeLicious18/kollabri.net](https://github.com/TeTeLicious18/kollabri.net). The open issues moved here; earlier closed issues and pull requests remain in the [previous repository](https://github.com/TeTeLicious18/kollabri).

### Local design preview

This checkout is an isolated 15-page design preview, not a deployment. From this folder, run `python .\tools\preview_server.py --port 8740` and open [localhost:8740](http://localhost:8740/). Use **Guest**, **Brand**, and **Creator** in the preview bar to explore the sample listings, applications, profile, messages, video review, and reporting dashboard. No real credentials or production API are used. The sample API resets when the server restarts; video review uses browser-local storage.

The local design uses a shared sans-serif type hierarchy and light/dark palette. The homepage slideshow shows creator discovery, a paid brief, and video approval. Use play/pause, the arrows, scene buttons, or swipe on the image. Autoplay pauses when the carousel leaves the viewport, the tab becomes hidden, or a pointer hovers over it; keyboard focus and manual navigation stop it until Play is selected. Reduced-motion mode starts without autoplay or entrance transitions.

Supporting photos are served locally as WebP under the [Pexels license](https://www.pexels.com/license/): [creator studio](https://www.pexels.com/photo/photo-of-woman-writing-on-tablet-computer-while-using-laptop-4348401/), [editing studio](https://www.pexels.com/photo/a-man-sitting-on-front-of-the-computer-while-editing-video-8102677/), [planning table](https://www.pexels.com/photo/people-discuss-about-graphs-and-rates-3184292/), [camera operator](https://www.pexels.com/photo/silhouette-of-man-standing-in-front-of-microphone-3379934/), [brief](https://www.pexels.com/photo/white-notes-beside-a-pencil-on-brown-wooden-surface-733854/), [city](https://www.pexels.com/photo/empire-state-building-new-york-466685/), [coffee](https://www.pexels.com/photo/beverage-breakfast-brewed-coffee-caffeine-374885/), and [workspace](https://www.pexels.com/photo/young-lady-typing-on-keyboard-of-laptop-in-living-room-4050315/). These are contextual photos, not photos of demo members.

### Shared design language

The merged [landing page](index.html), [creator profile page](creators.html), and [stylesheet](css/style.css) are the design reference for both contributors and their Copilot sessions: a dark purple theme (see the color tokens in `:root`), the self-hosted Inter font, rounded cards and pill-shaped chips, and smooth hover/scroll animations (see `.reveal` in the stylesheet and `js/site.js`). Reuse these tokens and components rather than creating a parallel theme. Keep public copy in plain English for brands and creators unless the team agrees to localize it.

Use `.page-hero` for page introductions, `.detail-hero` on profile and campaign hero cards, `.form-section` for glass panels, and `.glass-dialog` for native dialogs. Mark sections with `.reveal` to play their entrance on scroll and mark dynamic card grids with `data-reveal-grid` to stagger newly added cards. Content stays visible when visitors prefer reduced motion. The Featured spotlight carousel stays on the homepage.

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

The public editorial catalogue uses a separate PostgreSQL table (`backend/creator-demo.sql`). Apply that schema and import the reviewed catalogue on the private database before deploying the API. Keep the import outside the repository. Editorial profiles are not Kollabri members and are not mixed into the standard member listing. Track publication in [issue #2](https://github.com/TeTeLicious18/kollabri.net/issues/2).

Open `creator-demo.html` from Discover creators. The page requires no login and reads `GET /api/demo/creators`, which returns up to 50 editorial profiles ordered by reported Instagram followers. PostgreSQL remains private.

The catalogue displays round avatars in cards and profile previews, with source links and licensed photo credits. Profiles without a usable photo show the creator's initials in the same circle.

The homepage Featured spotlight is separate from the editorial catalogue. It uses fictional profiles and follower counts from `js/profiles-data.js`, illustrated avatars and brand monograms, and links to the corresponding sample pages in Kollabri. It does not fetch the editorial API or load external images.

Import JSON objects with `displayName`, `bio` (optional), `niches` (array), and `channels` (array of `platform`, `handle`, `url`, and optional `followers`, `rounded`, `checkedOn`, `sourceUrl`). Do not add unverified metrics or channels. An optional Wikimedia Commons `photo` can include `url`, `credit`, `sourceUrl`, `license`, and `licenseUrl` after verifying reuse rights. Do not import account credentials or private contact information.

### Marketplace and negotiations

[Marketplace](marketplace.html) lists creator rates and brand briefs. Creators set a per-spot price and package size; brands set a total budget and requested spot count. Each listing uses RON or EUR with no currency conversion. The signed-in account determines the profile and inbox; there is no role switch. By default, members see listings from the other side.

The All listings tab remains available to every visitor. Search by title, format, or profile name and narrow results by platform and currency.

The top navigation shows **Marketplace** only to signed-in creators, **My campaigns** only to signed-in brands, and **Messages** to both signed-in roles. Use **Menu** for profile, account, and other page links. **My campaigns** shows only open briefs owned by the signed-in brand. Use **Include closed campaigns** to see that brand's closed briefs too. If the session has expired, log in to return to My campaigns; it never switches to public listings automatically.

The **Messages** badge and each conversation's badge count unread messages from the other member, not offers or the member's own replies. The badge updates while the page is visible and clears for a conversation after the member reaches the latest messages.

On a brand brief, **Apply** opens a form prefilled with the listed total and spot count. Keep them or propose your own terms. In **My campaigns**, the brand expands a campaign card to see its applicant list with prices, status and notes. Accepting a creator's pending offer reveals **Message creator** on that row. The creator sees **Application accepted** in [Messages](messages.html), accessible from **Review requests & active messages** on the creator page. Either party can send messages only after the brand accepts. Acceptance does not send payment.

Creator-rate listings still use **Start chat** and allow the recipient to accept, decline, or counter. Messages keeps the conversation list beside the chat on desktop; on mobile, Back returns to the list. Creators can update pending campaign applications from their inbox, and earlier offers stay in the timeline. Closing a campaign stops new applications but does not cancel existing ones.

The API uses whole minor units (`12345` = `123.45`) and supports 1–100 spots. `GET /api/listings` returns `{ items, hasMore }` and accepts `role`, `platform`, `currency`, `q`, `offset`, and `mine`. `POST /api/listings` takes `title`, `description`, `platform`, `format`, `currency`, `spotCount`, plus `pricePerSpotMinor` (creator) or `totalMinor` (brand). `GET /api/listings/{id}` returns details; owners close listings with `PATCH /api/listings/{id}` and `{ "status": "closed" }`.

Use `GET /api/listings?mine=true&status=open` to return only the signed-in member's open listings. `GET /api/negotiations/unread` returns `{ count }`, and each conversation summary includes `unreadCount`. `POST /api/negotiations/{id}/read` advances the signed-in member's read position through `{ throughSequence }` and returns `{ lastReadSequence }`. Apply the updated Marketplace schema before deploying this API: it adds the two participant read positions, marks existing history as read once, and preserves those positions on later runs.

`POST /api/listings/{id}/negotiations` starts an application or rate negotiation with `{ totalMinor, spotCount, note }`. Each member can apply only once per campaign. `GET /api/listings/{id}/applications` returns `{ id, creatorName, status, offer }` rows only to the campaign's brand owner. `GET /api/negotiations` lists the signed-in member's conversations; `GET /api/negotiations/{id}` returns the current offer, agreement, revision, `canSendMessage` and timeline. Use `?before=<sequence>` to read older activity. Send `{ text }` to `/api/negotiations/{id}/messages`, or `{ totalMinor, spotCount, note, replacesOfferId }` to `/api/negotiations/{id}/offers`. `replacesOfferId` is the pending offer's ID when editing or countering, otherwise null. Send `{ action: "accept" | "decline" }` to `/api/negotiations/{id}/offers/{offerId}/decision`. For brand briefs, only the creator can update an application and only the brand can accept it; message writes are rejected until accepted. Successful writes return the updated conversation; stale offers return HTTP 409. The inbox refreshes while visible.

Sample campaign details cannot accept applications; they link to the live board instead. Demo posting and the explicitly opened [Demo inbox](messages.html?view=demo) still use browser-local data.

### Local development

The deployed PostgreSQL server is private (VNet-only). Use a disposable local PostgreSQL database for testing. Set `ConnectionStrings__KollabriDb` to the local connection string in the API process only. For tests that do not use avatar uploads, set `BlobStorage__ServiceUri` to `https://unused-for-marketplace.invalid`. Start the API with .NET 8:

```powershell
dotnet run --project backend\Kollabri.Api --urls http://127.0.0.1:5080
$env:KOLLABRI_TEST_API = 'http://127.0.0.1:5080'
node --test backend\tests\marketplace.test.mjs
```

Run the test command in a second terminal with Node.js 20.11+; it creates synthetic accounts, listings and conversations. To open the UI against that API, use a same-origin local server with the static files at `/` and `/api` forwarded to the API with the prefix stripped. `EnsureCreated()` bootstraps an empty database. For an existing database, apply [the Marketplace schema](backend/marketplace.sql) first.

Open `marketplace.html?mine=1&preview=collaboration` on localhost, or go to **My campaigns** or **Messages** and select **Preview collaboration**. In Creator view, share one private HTTPS link and optionally attach an MP4 or WebM video up to 100 MB. In Brand view, watch the upload in the sheet or open the link, then approve it or give written feedback and select **Send for modifications**. The creator can resubmit an updated link and optional replacement clip in the same form. Each new submission replaces the previous upload, even if the new one is link-only. Final approval deletes the temporary upload and leaves the private link unchanged. The creator sees **Approved for posting** and publishes separately on the selected platform. The campaign dashboard demo on port 8736 shows sample daily reach separately, not figures for this private material.

The [local video review guide](index.html#how-video-review-works) explains the workflow. The simulation saves progress and, until approval or reset, the current video in IndexedDB for the same browser and localhost origin. It sends no files, API writes or real notifications to either party. Use sample material only. The hosting platform must restrict the external URL to the brand's account; the demo does not verify those permissions. Sharing real uploads between accounts would require a participant-authorized API and private media storage; no IIS or schema changes are needed for this preview.

## Known gaps

- **Social platform connections are not live.** The "Connect" buttons on `creators.html` only show a status message; they do not call Instagram, YouTube, or TikTok. Real reach data requires registering an app with each platform, getting it approved (Meta App Review, Google OAuth verification, TikTok developer approval), and storing tokens server-side (in PostgreSQL, never in the repo or client-side). Agree on scope and request/response shapes in [issue #1](https://github.com/TeTeLicious18/kollabri.net/issues/1) before starting this work.
- **Static asset caching.** The shared navigation and Marketplace assets use versioned URLs. Update their version query strings when publishing changes to those assets. Unversioned assets may remain cached until the cache expires or the visitor hard-refreshes.
- **HTTP does not redirect to HTTPS yet.** Use [the HTTPS address](https://kollabri.net/), especially when signing in.
- **Signed-in sessions don't survive an app pool restart.** ASP.NET Core's Data Protection keys (used to protect the auth cookie) are only kept in memory/on-disk per app pool instance; every `KollabriApiPool` restart (including API deployments) invalidates all existing session cookies and signs everyone out. Fix by persisting the Data Protection keys (e.g. to a file path outside the app folder, or a blob container) and registering them explicitly in `Program.cs`.
- **Demo campaigns, Demo inbox, and Facebook handle persistence are browser-local.** Demo campaign creation and Demo inbox conversations store data in `localStorage`. Real Marketplace listings and negotiations use PostgreSQL. `facebookHandle` on `creators.html` remains in `localStorage`.

## Progress log

- **Modern SaaS & creator-economy redesign pass** (`css/editorial.css`, `index.html`, `js/editorial.js`, `js/spotlight.js`, `js/site.js`, `js/profiles-data.js`, `creator-demo.html`, `img/editorial/kollabri-mark.svg`, `tools/preview_server.py`) — replaced the Figma/newspaper treatment across all 15 local preview pages with a modern Light & Dark design system in metallic sapphire blue (`#2563eb` / `#60a5fa`) and electric violet (`#7c3aed` / `#a78bfa`) with `Inter Variable` typography, zero pink/beige tokens, a redesigned geometric `K` emblem, a 3-scene interactive product-window homepage slideshow with live KPI strip, a restored dual-direction infinite community marquee, pointer-tracked spotlight cards, synchronous offscreen cover decoding, and fixes for hidden `opacity: 0` showcase/hero sections, dark-surface leaks in Light mode, programmatic focus outlines, and missing header navigation on `creator-demo.html`. Local preview only; no production changes.
- **Modern local design pass** — replaced the serif treatment with a consistent sans-serif UI, simplified the role entry points, added short entrance and hover animations, and built a controllable three-scene homepage slideshow. No production changes.
- **Local editorial redesign** — restyled all 15 routes with locally hosted photography, light/dark palettes, quieter motion and an isolated sample API. The preview includes Brand/Creator switching, marketplace filters, applications and inbox, plus the video review and chart demos. No production configuration changes.
- **Local collaboration preview** — supports one private link plus an optional temporary video with in-sheet playback for the brand, written feedback, and repeat review rounds. Final approval deletes the browser-stored video without affecting the link. Added a localhost-only **How video review works** guide. Publishing stays on the creator's selected platform; reporting stays in the campaign dashboard.
- **Campaign applications** — creators can choose a price before applying; brand owners compare and accept applications per campaign in My campaigns. The inbox shows the acceptance and only then enables campaign chat. Reuses existing negotiation records and requires no schema change.
- **Public landing page** (`index.html`, `css/style.css`) — static, framework-free, responsive page explaining Kollabri to brands and creators. No auth or database access. Verified at desktop and mobile widths.
  - Hosted at [kollabri.net](https://kollabri.net/).
  - Future pages/components should reuse the existing design tokens and layout patterns in `css/style.css` (colors, spacing, container width, button/card styles) to keep the site visually consistent as new sections are added.
- **Discover creators page** (`discover.html`, `js/discover.js`, plus additions to `css/style.css`) — brand-facing page linked from the "Discover creators by niche and audience" item on the landing page and the main nav. A niche filter and an audience-age-group filter (built from the existing `.chip`/`.chip-group` styles) filter a grid of creator cards (`.creator-card`) shown below. Originally shipped with hardcoded sample data; now fetches `GET /api/creators` (see "Backend"). Verified at desktop and mobile widths; matches the dark-purple theme and Inter font from the shared design language below.
- **Backend, login/sign-up, and live discovery** (`backend/Kollabri.Api`, `login.html`, `js/auth.js`, `discover-brands.html`, `js/discover-brands.js`) — real PostgreSQL-backed register/login/logout/me, and both discovery pages now read live data instead of samples. See "Backend" for the architecture and "Known gaps" for what's intentionally not wired up yet.
- **Profile completion** (`creators.html`, `js/creators.js`, register's optional gender field in `login.html`/`js/auth.js`) — signing up or logging in as a creator now redirects to `creators.html`, which loads and saves the real profile via `GET`/`PUT /api/creators/me`. The fixed progress ring follows scrolling while the authenticated profile editor is in view and fills in as About, Platforms, Audience age groups, Niches, and Promote are completed. Guests and brands see the sign-in prompt without the editor or ring.
- **Niche taxonomy expansion, Facebook support, campaign marketplace, redesigned "How it works", and Featured Spotlight**:
  - Alphabetized and expanded the shared niche list to 21 categories (adding Automotive, Books & Literature, DIY & Crafts, Home & Decor, and Photography) across `discover.html`, `creators.html`, and `post-campaign.html`, and added **Facebook** (`img/icons/facebook.svg`) across creator profiles, discovery, and campaign filters.
  - Added a dedicated brand workspace (`brands.html`), brand campaign posting form (`post-campaign.html`, `js/post-campaign.js`), an interactive expandable campaigns board for creators (`campaigns.html`, `js/campaigns.js`), and standalone campaign announcement & application pages (`campaign.html`, `js/campaign-detail.js`, `js/campaigns-data.js`).
  - Redesigned `#how-it-works` on `index.html` as a vertical two-halves layout (**For Brands** on the left, **For Creators** on the right) and added role-personalized `#how-it-works` step-card sections at the bottom of `brands.html` and `creators.html`.
  - Added a dual-row continuous right-to-left **Featured spotlight** marquee below the homepage hero (`js/spotlight.js`, `js/profiles-data.js`) with elevated glass/gradient cards, illustrated creator portraits + total follower badges, and brand monogram badges, each linking to dedicated showcase profile pages (`creator-profile.html`, `brand-profile.html`).
  - Restored the fictional profiles to both Spotlight rows and removed the two hero buttons without changing navigation or the separate editorial creator catalogue.
- **Avatar uploads on Azure Blob Storage, and sign-in-aware navigation**:
  - Creators can now upload a profile photo on `creators.html`; it's stored in Azure Blob Storage and served through a backend proxy endpoint (see "Backend" → "Avatar photos") rather than a direct blob URL, since the storage account has no public network access.
  - Every page's nav now checks `GET /api/auth/me` (`js/site.js`, `setupAccountNav()`) and swaps the Log in / Sign up links for a **My Profile** menu (Complete my profile / Sign out) once signed in.
  - The sign-up form (`login.html`) now offers four role chips — **I'm a Creator**, **I work for a creator**, **I'm a Brand**, **I work for a brand** — the first two map to the creator account type and the last two to brand, same as before.
  - Added a subtle fixed dot-pattern background across the site (`css/style.css`).
  - Matched the live site's animated aurora and canvas network in the local preview (`css/style.css`, `js/bg.js`), with reduced-motion support.
  - Limited the **Marketplace** navigation button to signed-in creators and kept **My campaigns** for signed-in brands.
  - Homepage inbox and campaign actions stay hidden until sign-in confirms the corresponding creator or brand role.
- **Site-wide glassmorphic showcase design, replayable animations, and unified Brand & Creator Messages hub** (`messages.html`, `js/messages.js`, plus updates across all 12 HTML pages, `js/site.js`, and `css/style.css`):
  - Unified the elevated glassmorphic visual language across **all 12 pages** (`index.html`, `brands.html`, `creators.html`, `discover.html`, `discover-brands.html`, `post-campaign.html`, `campaigns.html`, `campaign.html`, `creator-profile.html`, `brand-profile.html`, `messages.html`, and `login.html`) with frosted-glass navbar/footer accents, ambient radial hero orbs, pulsing eyebrow badges, gradient-highlighted headings, elevated glass form/filter shells, light-sheen creator/campaign cards, and a centered glass auth card on `login.html`.
  - Upgraded the homepage hero (`index.html`) with line-by-line blur-to-crisp kinetic typography and an animated gradient shimmer on *"brands and creators"*, and redesigned **For Brands** (`index.html` and `brands.html`) and **For Creators** (`index.html`) as two-column glass showcase cards with luminous top-border beam sweeps and 3D staggered interactive workflow cards.
  - Upgraded all three **How Kollabri works** sections (`index.html#how-it-works` split view, `brands.html#how-it-works`, and `creators.html#how-it-works`) with glassmorphic dual-tone shells, top laser border sweeps, connected glowing vertical timeline rails with step tags on the homepage, and 2×2 bento step cards with numeric watermarks and staggered 3D reveals on the Brand and Creator workspaces.
  - Upgraded `js/site.js` with bidirectional replayable scroll reveals across all pages, staggered above-the-fold entrance choreography on page open, kinetic inner-page heroes, and a `MutationObserver` for asynchronously unhidden panels (`#auth-required`, `#profile-content`, `#campaign-detail`, public profiles) and dynamic card grids so scrolling up/down or opening any page replays crisp entrance animations without boundary flicker.
  - Turned *"Keep all communication in one place"* (on `index.html` and `brands.html`) and creator inbox CTAs (on `index.html` and `creators.html`, plus navbar links) into links to `messages.html`, supporting both **Brand inbox** (`?role=brand`) and **Creator inbox** (`?role=creator`) views with three interactive folders: **Request messages** (accept to move into Messages or block), **Messages** (active chat composer + block option), and **Blocked** (unblock to restore).

## Deploy the site to IIS

There is no build step for the frontend. Publish `index.html`, `brands.html`, `creators.html`, `discover.html`, `discover-brands.html`, `creator-demo.html`, `creator-profile.html`, `brand-profile.html`, `post-campaign.html`, `campaigns.html`, `campaign.html`, `marketplace.html`, `messages.html`, `login.html`, `css/style.css`, `css/creator-demo.css`, `css/marketplace-inbox.css`, `js/*.js`, `fonts/inter-variable.woff2`, and `img/icons/*.svg` from the same `main` revision to the IIS site's physical directory, preserving the `css`, `js`, `fonts`, and `img` subdirectories. Back up existing versions of those files before replacing them. Do not copy the repository or `.git` to the web root.

When a new page is incompatible with an earlier script, publish the new assets under separate names before replacing the HTML. Leave the old assets available for cached pages.

Make sure IIS has Static Content enabled (including a MIME type for `.woff2`) and serves `index.html` as a default document. Verify `/`, `/brands.html`, `/creators.html`, `/discover.html`, `/discover-brands.html`, `/creator-demo.html`, `/creator-profile.html`, `/brand-profile.html`, `/post-campaign.html`, `/campaigns.html`, `/campaign.html`, `/marketplace.html`, `/messages.html`, `/login.html`, `/css/style.css`, and `/fonts/inter-variable.woff2` return HTTP 200.

`kollabri.net` is registered through Azure App Service Domains. The Azure DNS zone's apex `A` alias points to the `vm-kollabri-web-ip` static public IP resource in Sweden Central. IIS uses the dedicated SNI binding `*:443:kollabri.net` with a Let's Encrypt certificate.

The [Azure hostname](https://kollabri.swedencentral.cloudapp.azure.com/) remains available with its own SNI binding and certificate. The IP URL uses a separate [Let's Encrypt IP certificate](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability/) on `*:443:` without SNI. Sign in again when switching addresses; session cookies are scoped to the original host.

The simple-acme task runs as `SYSTEM` daily and after VM startup; its IIS plugin updates each certificate's binding on renewal. Keep port 80 available for ACME HTTP-01, and check [API health over HTTPS](https://kollabri.net/api/health) after prolonged VM downtime. Port 443 is allowed only to the web VM. The private demo listener on `127.0.0.1:8443` is unchanged.

For the API, the VM needs the **.NET 8 SDK** and the **ASP.NET Core 8.0 Hosting Bundle** installed (the hosting bundle registers the ASP.NET Core Module with IIS; a plain IIS install doesn't have it). Publish `backend/Kollabri.Api` with `dotnet publish -c Release -o <folder>` and point the `/api` IIS Application (its own app pool, "No Managed Code") at that folder. Verify `/api/health` returns `{"status":"ok"}`.

Before publishing Marketplace, back up the database, then apply [the additive Marketplace schema](backend/marketplace.sql) to the existing database from the private network. Publish the API to a new directory and preserve the existing IIS configuration and app pool settings on the VM. Wait for `KollabriApiPool` to reach `Stopped` before switching `/api` to the new directory, then start it and verify `/api/health` and `/api/listings` before replacing the public frontend. Keep the previous API directory and static file backup for rollback. Verify application, offer and message delivery with temporary test accounts over HTTPS.
