# Kollabri

Kollabri is a marketplace for brand partnerships. Brands can discover content creators for their campaigns, and creators can find campaigns and express interest.


LIVE SITE: https://kollabri.net/

DEMO VIDEO

https://we.tl/t-Yuei1CY6TaXmHmWE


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

### Shared design language

The merged [landing page](index.html), [creator profile page](creators.html), and [stylesheet](css/style.css) are the design reference for both contributors and their Copilot sessions: a dark purple theme (see the color tokens in `:root`), the self-hosted Inter font, rounded cards and pill-shaped chips, and smooth hover/scroll animations (see `.reveal` in the stylesheet and `js/site.js`). Reuse these tokens and components rather than creating a parallel theme. Keep public copy in plain English for brands and creators unless the team agrees to localize it.

Use `.page-hero` for page introductions, `.detail-hero` on profile and campaign hero cards, `.form-section` for glass panels, and `.glass-dialog` for native dialogs. Mark sections with `.reveal` to play their entrance on scroll and mark dynamic card grids with `data-reveal-grid` to stagger newly added cards. Content stays visible when visitors prefer reduced motion.

Set `type="text"` explicitly on plain text inputs in shared forms so they use the same dark styling as the other fields.

The decorative partnership network (`js/bg.js`) runs across the site and pauses when the tab is hidden. It is static for visitors who prefer reduced motion. Hero illustrations pair an animated SVG with a motion-free `-static.svg` selected by `<picture>`. To edit the illustrations, change the generator and run `python -B tools\illustrations\scenes.py` from the repository root.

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

The homepage Featured Spotlight uses two automatically scrolling rows of illustrated creator cards with sample follower counts and brand monograms, sourced from `js/profiles-data.js`. These fictional profiles are separate from the editorial catalogue. Placement is reserved for Premium creators and brands. Hovering pauses both rows. The pause control is visible on keyboard focus and on devices without hover. Reduced-motion visitors get stationary rows.

Import JSON objects with `displayName`, `bio` (optional), `niches` (array), and `channels` (array of `platform`, `handle`, `url`, and optional `followers`, `rounded`, `checkedOn`, `sourceUrl`). Do not add unverified metrics or channels. An optional Wikimedia Commons `photo` can include `url`, `credit`, `sourceUrl`, `license`, and `licenseUrl` after verifying reuse rights. Do not import account credentials or private contact information.

### Marketplace and negotiations

[Marketplace](marketplace.html) lists creator rates and brand briefs. Creators set a per-spot price and package size; brands set a total budget, requested spot count, and the start and end dates of a new collaboration. The period is visible before applying, does not change through negotiation, and the end date is the delivery deadline. Each listing uses RON or EUR with no currency conversion. The signed-in account determines the profile and inbox; there is no role switch. By default, members see listings from the other side.

Visitors and creators land on active campaigns; brands land on creator rates. The homepage **Browse campaigns** button opens the active campaign view directly for every role. **Marketplace** in the navigation opens the default view. All listings remains available to everyone. Search by title, format, or profile name and filter by platform or currency without a separate Apply button.

The **Creator deals** tab shows live creator listings and a separate set of fictional Featured Spotlight profiles with sample rates in RON. Search, platform and currency filters also apply to the samples. Samples link to the showcase profiles; they are not API listings and cannot start a negotiation.

The top navigation keeps **Marketplace**, **My campaigns** (brands only), and **Messages** (both signed-in roles) visible. Use **Menu** for profile, account, and other page links. **My campaigns** is the private workspace for the signed-in brand's briefs. Switch to **Closed campaigns** to see closed briefs. If the session has expired, log in to return to My campaigns; it never switches to public listings automatically.

The red **Messages** badge and each conversation's badge count unread messages from the other member, not offers or the member's own replies. They are hidden at zero and show `99+` above 99. The badge updates while the page is visible and clears for a conversation after the member reaches the latest messages.

On a brand brief, **Apply** opens a form prefilled with the listed total and spot count. Keep them or propose your own terms and add an optional note. Submitting opens [Messages](messages.html) so both parties can chat and counter before accepting. If you've already applied, **View application** reopens the same conversation without sending another offer. On a creator rate, **Start chat** sends the listed terms as before.

Messages keeps the conversation list beside the chat on desktop. On mobile, the chat fills the screen and Back returns to the list. The current offer is below the conversation header; the sender can edit it and the recipient can accept, decline, or counter. Use the slider, exact amount, percentage buttons, and spot controls in the offer editor. Earlier offers stay in the timeline. Acceptance records an agreement without moving money; the chat stays open. Closing a listing stops new negotiations but does not cancel existing ones.

Open **Kollabri fees** from the offer summary or review the breakdown before accepting. The estimated platform fee is 5% of the offer amount per side, rounded separately to the nearest minor unit (half rounds up). A RON 1,000 offer shows a RON 50 brand fee (RON 1,050 total) and a RON 50 creator fee (RON 950 net). The agreed offer amount itself is unchanged; no payment or fee is collected.

**Join Premium** in the navigation menu shows the planned price of EUR 4.99 per month. It is a preview only: subscriptions, payments and Premium benefits are not active.

After acceptance, use **Collaboration** next to the agreed terms. The period from a dated brand brief sets the deadline automatically; for undated listings, the brand can still set a delivery date. The creator can submit an HTTPS link even if no date is set. The brand can approve the delivery or request a revision with a note. The creator can then submit a revised link. Approval completes the collaboration without closing the chat. Deadline and delivery activity stays in the conversation's history and does not count as unread messages.

After an offer is accepted, choose **Sign contract** from the agreed terms in Messages or **Generate contract** in the collaboration sheet. The Romanian-language model is for Romanian-registered SRLs and/or PFAs. Choose the pair explicitly (SRL–SRL, SRL–PFA, PFA–SRL or PFA–PFA). The generator reads the accepted offer and prefills deliverables. It copies the agreed period and delivery deadline without asking for them again. For a listing that has neither a period nor a saved deadline, enter the delivery date in the draft. Confirm the parties' legal details, who publishes, the review and payment terms, VAT, and any limited organic-use licence. It does not turn estimated platform fees into contractual debts.

Only a participant in an accepted negotiation can load its terms. Completed legal details and the preview stay in browser memory; the application neither saves nor sends them. Choose paper signatures or the separate qualified electronic signature option. The latter opens the browser's Save as PDF workflow; participants sign and preserve that PDF outside Kollabri. Kollabri does not create or validate signatures. The template has not been professionally reviewed; consult a lawyer before use. The generator links to the [Civil Code](https://legislatie.just.ro/Public/DetaliiDocument/130143), [copyright law](https://legislatie.just.ro/Public/DetaliiDocument/221527), [commercial payment terms](https://legislatie.just.ro/Public/DetaliiDocument/146555), [advertising disclosure rules](https://legislatie.just.ro/Public/DetaliiDocument/254146), and [national electronic-signature law](https://legislatie.just.ro/Public/DetaliiDocument/285178) alongside [eIDAS](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02014R0910-20241018).

The API uses whole minor units (`12345` = `123.45`) and supports 1–100 spots. `GET /api/listings` returns `{ items, hasMore }` and accepts `role`, `platform`, `currency`, `q`, `offset`, and `mine`. `POST /api/listings` takes `title`, `description`, `platform`, `format`, `currency`, `spotCount`, plus `pricePerSpotMinor` (creator) or `totalMinor`, `startDate`, and `endDate` (brand). Dates use `YYYY-MM-DD`: the start must be today or later (UTC), and the end must be on or after the start. Listing responses include both dates or `null` for undated listings. `GET /api/listings/{id}` returns details; owners close listings with `PATCH /api/listings/{id}` and `{ "status": "closed" }`.

Use `GET /api/listings?mine=true&status=open` to return only the signed-in member's open listings. `GET /api/negotiations/unread` returns `{ count }`, and each conversation summary includes `unreadCount`. `POST /api/negotiations/{id}/read` advances the signed-in member's read position through `{ throughSequence }` and returns `{ lastReadSequence }`. Apply the updated Marketplace schema before deploying this API: it adds the two participant read positions, marks existing history as read once, and preserves those positions on later runs.

`POST /api/listings/{id}/negotiations` starts an application or rate negotiation with `{ totalMinor, spotCount, note }`. Each member can start at most one conversation per listing. `GET /api/negotiations` lists the signed-in member's conversations; `GET /api/negotiations/{id}` returns the current offer, agreement, revision and timeline. Use `?before=<sequence>` to read older activity. Send `{ text }` to `/api/negotiations/{id}/messages`, or `{ totalMinor, spotCount, note, replacesOfferId }` to `/api/negotiations/{id}/offers`. `replacesOfferId` is the pending offer's ID when editing or countering, otherwise null. Send `{ action: "accept" | "decline" }` to `/api/negotiations/{id}/offers/{offerId}/decision`. Successful writes return the updated conversation; stale offers return HTTP 409. The inbox refreshes while visible.

Conversation responses include `fee: { rateBps, feeMinor, brandTotalMinor, creatorNetMinor }` for the current or accepted offer, or `null` otherwise. `rateBps` and `feeMinor` describe the fee for each side, in the listing currency. Deploy the API with this response before deploying the fee review UI. Fee estimates and the Premium preview do not require a database migration.

The conversation also returns `collaboration: null` until an offer is accepted, then `{ status, dueDate, deliveryUrl, revisionNote, version }`. Status is `in_progress`, `submitted`, `revision_requested`, or `approved`. In `POST /api/negotiations/{id}/collaboration`, send `{ action, version }` with `dueDate` (`set_deadline`, today or later in UTC, `YYYY-MM-DD`), `deliveryUrl` (`submit`, HTTPS without embedded credentials), or `note` (`request_revision`, required), as applicable. `approve` needs no extra field. For an undated listing, the brand can set the deadline before delivery or while a revision is pending. For a dated brand brief, `dueDate` is its fixed `endDate` and `set_deadline` returns HTTP 409. The brand can review only a submitted delivery. Actions return the updated conversation. The server rejects stale versions with HTTP 409 and does not fetch delivery links.

Sample campaign details cannot accept applications; they link to the live board instead. Demo posting and the explicitly opened [Demo inbox](messages.html?view=demo) still use browser-local data.

### My campaigns: offers and performance

In [My campaigns](my-campaigns.html), pick a campaign. **Offers** opens first and starts with those that need review. Each card shows the terms, creator profile details, audience ages and niches, and the available followers and 30-day reach by platform. Choose **Review offer** to open the same conversation in Messages, where fees, acceptance, and signing still work as before. **Performance** keeps the existing report and 30-day graphs for accepted collaborations. Post views are not unique reach.

Creators can save Instagram and TikTok profile links or YouTube channel links in **Your platforms**, or enter handles directly. The editor and campaign offers link to the public profile. Video links and shortened redirects are not profile links. Saving a link does not verify ownership or authorize data access.

Creators can add optional audience numbers in **Audience numbers** on their profile. Numbers are dated and marked as self-reported. Missing figures are not zero, and platform reach is not added together. Only the creator and the owners of brand campaigns they have made an offer to can see the numbers, including before acceptance. Discover and the public creators API do not expose them.

### Connected accounts

The creator's **Connected accounts** section authorizes read-only access through the official provider, then imports the available statistics. It does not replace a saved public profile link or a self-reported audience figure. Only the signed-in creator can see imported data. Use **Refresh** for a new snapshot or **Disconnect** to delete it from Kollabri. Grants and snapshots are encrypted in PostgreSQL; grants not verified for 21 days are removed. See the [social connection privacy notice](privacy.html).

| Provider | Imported data | Required setup |
| --- | --- | --- |
| [Instagram](https://developers.facebook.com/documentation/instagram-platform/insights) | Followers, post count, and the provider's total accounts reached for the previous 30 days where available | Instagram Login for a professional account, `instagram_business_basic` and `instagram_business_manage_insights`; Advanced Access for accounts outside the app's own testers |
| [YouTube](https://developers.google.com/youtube/analytics/reference/reports/query) | Subscribers when exposed, video count, and views for the available portion of the previous 30 days | Google web OAuth client, YouTube Data and Analytics APIs enabled, `youtube.readonly` and `yt-analytics.readonly` |
| [TikTok](https://developers.tiktok.com/doc/tiktok-api-v2-get-user-info) | Followers, total likes, and public video count | Login Kit, `user.info.basic`, `user.info.profile` and `user.info.stats` |

YouTube views and TikTok counts are not unique reach. A missing number is not zero. The first import runs after authorization; updates are on demand. Unconfigured providers show **Unavailable** and do not attempt network calls.

The API is scoped to the creator's current Kollabri session:

- `GET /api/creators/me/connections` returns `{ items }`, with one `{ platform, status, profileUrl, importedAt, metrics, hasConnection }` row per provider. Status is `unavailable`, `disconnected`, `connected`, or `reconnect`. Metrics are nullable counts: `{ followers, reach30d, views30d, likes, posts }`. No OAuth credentials or private provider identifiers are returned.
- `POST /api/creators/me/connections/{platform}/connect` returns `{ authorizationUrl }`. The provider returns `code` and `state` to `/api/creators/me/connections/{platform}/callback`, which redirects to the creator profile after validating the signed-in creator and the single-use browser state. Google also uses PKCE.
- `POST /api/creators/me/connections/{platform}/sync` returns the updated row. `DELETE /api/creators/me/connections/{platform}` removes the saved grant and statistics. Kollabri also requests revocation from Google and TikTok; for Instagram, revoke access in **Apps and websites** settings.

#### Configure OAuth on IIS

Before switching the API release, apply [the additive social connections schema](backend/creator-social-connections.sql) on the private database. Set `Social__PublicOrigin` to `https://kollabri.net` and `Social__KeyDirectory` to `C:\inetpub\kollabri-social-keys` on `KollabriApiPool`. Create the directory outside the web root and release directories, with access only for the app pool identity, SYSTEM and administrators. Kollabri protects its key ring with Windows DPAPI. Preserve the key directory across deployments; a key ring from another machine cannot be used without planning for DPAPI recovery.

On the VM, open IIS Manager as an administrator. In the server's **Configuration Editor**, select `system.applicationHost/applicationPools` and open `(Collection)` → `KollabriApiPool` → `environmentVariables`. Add or update one `name`/`value` entry per setting, then apply the changes. Enter the provider values only on the VM, not in a separate file, command history, or chat. See [.env.example](.env.example) for the setting names:

| Provider | IIS environment variable names | Authorized HTTPS redirect URI |
| --- | --- | --- |
| Instagram | `Social__Instagram__ClientId`, `Social__Instagram__ClientSecret` | `https://kollabri.net/api/creators/me/connections/instagram/callback` |
| YouTube | `Social__YouTube__ClientId`, `Social__YouTube__ClientSecret` | `https://kollabri.net/api/creators/me/connections/youtube/callback` |
| TikTok | `Social__TikTok__ClientKey`, `Social__TikTok__ClientSecret` | `https://kollabri.net/api/creators/me/connections/tiktok/callback` |

If the collection is not editable in IIS Manager, run this in an interactive, elevated Windows PowerShell window on the VM, once per provider. Enter the secret only at the hidden prompt. This uses the [IIS configuration API](https://learn.microsoft.com/en-us/iis/configuration/system.applicationhost/applicationpools/add/environmentvariables/) and does not print the credentials.

```powershell
$ErrorActionPreference = 'Stop'
Add-Type -Path "$env:SystemRoot\System32\inetsrv\Microsoft.Web.Administration.dll"
$idTypes = @{ Instagram = 'ClientId'; YouTube = 'ClientId'; TikTok = 'ClientKey' }
$provider = (Read-Host 'Provider (Instagram, YouTube, or TikTok)').Trim()
if (!$idTypes.ContainsKey($provider)) { throw 'Unknown provider.' }
$id = (Read-Host "$provider $($idTypes[$provider])").Trim()
if (!$id) { throw 'A client ID or key is required.' }
$secret = Read-Host "$provider client secret" -AsSecureString
$server = $null
try {
    if (!$secret.Length) { throw 'A client secret is required.' }
    $server = [Microsoft.Web.Administration.ServerManager]::new()
    $pool = $server.ApplicationPools['KollabriApiPool']
    if (!$pool) { throw 'KollabriApiPool was not found.' }
    $vars = $pool.GetCollection('environmentVariables')
    $values = @{
        "Social__${provider}__$($idTypes[$provider])" = $id
        "Social__${provider}__ClientSecret" = [System.Net.NetworkCredential]::new('', $secret).Password
    }
    foreach ($name in $values.Keys) {
        $entry = $vars | Where-Object { $_.GetAttributeValue('name') -eq $name }
        if ($entry) { $entry.SetAttributeValue('value', $values[$name]) }
        else {
            $entry = $vars.CreateElement('add')
            $entry.SetAttributeValue('name', $name)
            $entry.SetAttributeValue('value', $values[$name])
            [void]$vars.Add($entry)
        }
    }
    $server.CommitChanges()
    Write-Output "Saved the $provider settings."
}
finally {
    $secret.Dispose()
    if ($server) { $server.Dispose() }
    Remove-Variable values -ErrorAction SilentlyContinue
}
```

Register the redirect URI exactly in each app, use `https://kollabri.net/privacy` for its privacy notice and configure the app's support contact. Provide `https://kollabri.net/privacy` for Meta's data deletion instructions. Provider dashboards may require app verification or permitted test users before authorization works. Exclude the **URI Query** field from IIS request logs for this site before enabling the callbacks so that authorization codes are not recorded. Restart the API pool once settings are saved and verify each connection with an authorized test account. Never use production credentials or real creator tokens in tests.

### Campaign performance

The **Campaign performance trend** chart overlays any chosen set of collaborators for one metric at a time. Use the last 30 calendar days (UTC) to compare the same dates, or the first 30 days after each post to align by post age (Day 1 is the publication date). A day's value is the sum of changes for same-creator posts with readings on that day and the preceding day. Use the slider below the chart to select a day and see how many posts contributed; hovering or clicking the plot does not change the selection. Unmatched days remain gaps. Negative differences can occur when a platform corrects previously reported cumulative counts. Click trends use only posts with reported click counts on both days.

Brands can record cumulative counts manually with a publication date and an observation date (UTC). Saving the same URL under the same collaboration and observation date replaces only that day's reading. The publication date stays fixed after the first dated report, and an older reading does not replace a newer summary. Blank values are not reported; zero is a reported result. There is no automatic import, retroactive reconstruction of daily data, or click instrumentation. On a loopback preview, open `/my-campaigns?demo=1` to explore fictional performance figures without signing in; this does not call the reporting API or save data.

- `GET /api/listings?mine=true&role=brand&offset=<offset>` supplies the brand's open and closed briefs with pagination.
- Private `GET /api/creators/me` and `PUT /api/creators/me` return `channelMetrics` as `{ platform, followers, reach30d, reportedOn }[]`. On PUT, a supplied array replaces the reported figures; an empty array clears them. Omit the field to preserve figures for unchanged handles. Send one item per platform with a handle and at least one non-negative whole count. `reportedOn` is assigned by the server in UTC when the figures are added or updated.
- `GET /api/brand-dashboard/campaigns/{campaignId}/offers` is readable only by the campaign owner. It returns `{ items, currency, platform, productValueMinor, deliveryMode, compensationType, hasMore }`; each item includes `negotiationId`, `status`, `creator: { id, name, bio, offersUgc, niches, ageGroups, channels }`, and `offer: { totalMinor, spotCount, note }` or `null`. Channel counts and dates stay private until the creator sends an offer on this brief. Saving or inviting a creator alone does not reveal them. Use `view=your_turn` to show offers awaiting the brand and `offset` to page.
- `GET /api/brand-dashboard/campaigns/{campaignId}` returns the owned campaign with its status, the UTC report date (`asOf`), accepted collaborations (`creators`), and their posts. A post's `history` includes dated readings for both chart periods, plus the day preceding the rolling period.
- `PUT /api/brand-dashboard/campaigns/{campaignId}/posts` takes `creatorId` (the accepted negotiation ID), `postUrl`, `publishedOn`, `observedOn` (dates in `YYYY-MM-DD`), `views`, `likes`, `shares`, `hasLink`, and `linkClicks`. Metrics are nullable non-negative integers; `hasLink` is required. Only the authenticated campaign owner can read or write a report.
- `GET /api/shortlists?campaignId={campaignId}` follows the same audience rule and includes the brand's general shortlist. Omit `campaignId` to list saved profiles without private counts. `DELETE /api/shortlists/{creatorId}` removes only the general entry; include `campaignId` to remove the entry for that brief.

### Local development

The deployed PostgreSQL server is private (VNet-only). Use a disposable local PostgreSQL database for testing. Set `ConnectionStrings__KollabriDb` to the local connection string in the API process only. For tests that do not use avatar uploads, set `BlobStorage__ServiceUri` to `https://unused-for-marketplace.invalid`. Start the API with .NET 8:

```powershell
dotnet run --project backend\Kollabri.Api --urls http://127.0.0.1:5080
$env:KOLLABRI_TEST_API = 'http://127.0.0.1:5080'
node --test backend\tests\marketplace.test.mjs
```

Run the test command in a second terminal with Node.js 20.11+; it creates synthetic accounts, listings, conversations, and reports. To open the UI against that API, use a same-origin local server with the static files at `/`, extensionless page routes mapped to the corresponding HTML files, and `/api` forwarded to the API with the prefix stripped. `EnsureCreated()` bootstraps an empty database. For an existing database, apply [the Marketplace schema](backend/marketplace.sql), [the dashboard schema](backend/brand-dashboard.sql), [the creator channel metrics schema](backend/creator-channel-metrics.sql), and [the social connections schema](backend/creator-social-connections.sql).

Run `node --test backend\tests\dashboard-trend.test.mjs` to check daily trend calculation without a database.

Run `node --test backend\tests\creator-channel-links.test.mjs` to check profile link parsing without a database.

Run `dotnet run --project backend\tests\SocialProviderChecks` for read-only OAuth request and metric checks using synthetic provider responses.

Run `node --test backend\tests\profile-matching.test.mjs backend\tests\kollabri-growth.test.mjs` to check creator/brand matching, draft persistence, and collaboration helpers without a database. For standalone frontend testing with fictional data, run `python .\tools\local_dev_server.py --port 8735` and open [localhost:8735](http://localhost:8735/). The mock does not authorize real social accounts.

Open `/marketplace?preview=collaboration` on localhost, or go to **My campaigns** or **Messages** and select **Preview collaboration**. In Creator view, share one private HTTPS link and optionally attach an MP4 or WebM video up to 100 MB. In Brand view, watch the clip in the sheet or open the link, then approve it or give written feedback and select **Send for modifications**. The creator can resubmit an updated link and optional replacement clip in the same form. Each new submission replaces the previous clip, even if the new one is link-only. Final approval deletes the temporary copy and leaves the private link unchanged. The creator sees **Approved for posting** and publishes separately on the selected platform. The demo in **My campaigns** shows fictional reporting data, not figures for the private material.

The [local video review guide](index.html#how-video-review-works) explains the workflow. The simulation saves progress and, until approval or reset, the current video in IndexedDB for the same browser and localhost origin. It sends no files, API writes or real notifications to either party. Use sample material only. The hosting platform must restrict the external URL to the brand's account; the demo does not verify those permissions. Sharing real uploads between accounts would require a participant-authorized API and private media storage; no IIS or schema changes are needed for this preview.

## Known gaps

- **Social sync needs provider activation.** Each provider stays unavailable until its IIS settings and consent app are configured. Keep test and public OAuth access separate. Track provider approval and checkout in [issue #1](https://github.com/TeTeLicious18/kollabri.net/issues/1).
- **Static asset caching.** The shared navigation and Marketplace assets use versioned URLs. Update their version query strings when publishing changes to those assets. Unversioned assets may remain cached until the cache expires or the visitor hard-refreshes.
- **HTTP does not redirect to HTTPS yet.** Use [the HTTPS address](https://kollabri.net/), especially when signing in.
- **Signed-in sessions don't survive an app pool restart.** ASP.NET Core's Data Protection keys (used to protect the auth cookie) are only kept in memory/on-disk per app pool instance; every `KollabriApiPool` restart (including API deployments) invalidates all existing session cookies and signs everyone out. Fix by persisting the Data Protection keys (e.g. to a file path outside the app folder, or a blob container) and registering them explicitly in `Program.cs`.
- **Demo campaigns, Demo inbox, and Facebook handle persistence are browser-local.** Demo campaign creation and Demo inbox conversations store data in `localStorage`. Real Marketplace listings and negotiations use PostgreSQL. `facebookHandle` on `creators.html` remains in `localStorage`.

## Progress log

- **Marketplace dialogs and scrolling** (`css/style.css`, `css/spotlight.css`, `css/marketplace-inbox.css`, `marketplace.html`, `js/marketplace-ui.js`) — uses shared violet scrollbars where supported, centers dialogs with vertical scrolling when needed, and keeps fields within the dialog on narrow screens. The posting and offer forms use less vertical space on desktop. Form reveals no longer animate blur; the existing reduced-motion setting still disables animations.
- **Portfolio Media Kit & direct campaign invites, Brand Shortlists & Est. CPM comparator, Verified Reviews & Trust Badges, and UGC / Barter / Structured Briefs** (`js/kollabri-growth.js`, `js/profile-matching.js`, `creators.html`, `js/creators.js`, `creator-profile.html`, `js/creator-profile.js`, `brand-profile.html`, `js/brand-profile.js`, `discover.html`, `js/discover.js`, `brands.html`, `js/brands.js`, `my-campaigns.html`, `js/dashboard.js`, `marketplace.html`, `js/marketplace-ui.js`, `js/marketplace-campaigns.js`, `messages.html`, `js/inbox-collaboration.js`, `contract.html`, `js/contract.js`, `css/style.css`, `backend/Kollabri.Api/GrowthFeatures.cs`, `backend/Kollabri.Api/Marketplace.cs`, `backend/Kollabri.Api/CampaignDashboard.cs`, `backend/Kollabri.Api/Program.cs`, `backend/Kollabri.Api/Models/*`, `backend/Kollabri.Api/Data/KollabriDbContext.cs`, `backend/marketplace-growth.sql`, `backend/tests/kollabri-growth.test.mjs`, `tools/local_dev_server.py`):
  - **Portfolio Media Kit & real Campaign Invite (A):** Creators can toggle **Available for UGC-only projects** and manage up to 6 HTTPS portfolio samples on `/creators` (synced live with **View how people see you**). `/creator-profile` now displays a shareable Media Kit link button, portfolio showcase, live bookable Marketplace packages, and a real **Invite to a campaign** selector for signed-in brands (`POST /api/listings/{id}/invite`) that opens an active negotiation in `/messages`.
  - **Brand Shortlists & automatic CPM comparator (B):** Signed-in brands can save/remove creators from `/discover`, `/brands` suggestions, and `/creator-profile` (`GET`/`POST`/`DELETE /api/shortlists`). `My campaigns` now computes **Est. CPM** (`offer / reach30d * 1000`) automatically, highlights `Best Est. CPM`, adds offer sorting, and adds a **Shortlist & Compare** tab for side-by-side reach/rate/CPM comparison and one-click brief invitations.
  - **Verified Reviews & Trust Badges (C):** Mutual 1–5★ collaboration reviews (`POST /api/negotiations/{id}/reviews`) unlock exclusively after `CollaborationStatus == "approved"` inside `/messages` and feed automatic Trust Badges (`Verified Collabs`, `Top Rated`, `On-Time Delivery` / `On-Time Review`, `UGC Ready`, `Active Briefs`) on `/creator-profile`, `/brand-profile`, `/discover`, and `My campaigns`.
  - **UGC Mode, Barter & Structured Briefs to Contract (D):** Marketplace listings support `deliveryMode` (`creator_post`, `ugc_only`, `hybrid`), `compensationType` (`paid`, `barter_plus_fee`, `barter`), and structured brief fields (`briefHook`, `briefDos`, `briefDonts`, `briefMandatoryTags`, `usageRights`) that surface on Marketplace cards/dialogs, inside the `/messages` Collaboration review modal, and auto-populate deliverables, barter clauses, and organic usage-rights limits in the Romanian B2B Contract generator (`/contract`).
- **Public profile preview ("View how people see you") & live collaboration suggestions** (`brands.html`, `js/brands.js`, `creators.html`, `js/creators.js`, `brand-profile.html`, `js/brand-profile.js`, `creator-profile.html`, `js/creator-profile.js`, `js/profile-matching.js`, `js/site.js`, `js/auth.js`, `js/discover.js`, `js/discover-brands.js`, `css/style.css`, `backend/Kollabri.Api/Models/Brand.cs`, `backend/Kollabri.Api/Program.cs`, `backend/brand-profile.sql`, `backend/tests/profile-matching.test.mjs`, `tools/local_dev_server.py`):
  - Added an authenticated Brand Profile Editor on `/brands` (**My brand profile**) alongside `/creators` (**My creator profile**), backed by `GET`/`PUT /api/brands/me`, `POST /api/brands/me/photo`, `GET /api/brands/{id}`, and `GET /api/creators/{id}`.
  - Added role-gated **View how people see you** buttons on `/brands` (signed-in brands -> `/brand-profile?preview=me`) and `/creators` (signed-in creators -> `/creator-profile?preview=me`), merging saved profile data with live in-progress edits from `sessionStorage` and displaying a public-view return banner.
  - Added real-time **Creators you could collaborate with** (on `/brands`) and **Brands you could collaborate with** (on `/creators`) recommendation grids that score and rank counterparts immediately as niches, promotion/industry categories, platforms, and follower tiers are toggled.
- **Campaign applications** — creators can propose terms before applying. Brands compare offers and audience numbers in My campaigns, then use Messages to negotiate or accept. The form reuses existing negotiation records and requires no schema change.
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
  - The homepage uses the **Featured Spotlight** carousel for creators and brands, linking to the dedicated showcase profiles. The editorial catalogue remains separate.
- **Avatar uploads on Azure Blob Storage, and sign-in-aware navigation**:
  - Creators can now upload a profile photo on `creators.html`; it's stored in Azure Blob Storage and served through a backend proxy endpoint (see "Backend" → "Avatar photos") rather than a direct blob URL, since the storage account has no public network access.
  - Every page's nav now checks `GET /api/auth/me` (`js/site.js`, `setupAccountNav()`) and swaps the Log in / Sign up links for a **My Profile** menu (Complete my profile / Sign out) once signed in.
  - The sign-up form (`login.html`) now offers four role chips — **I'm a Creator**, **I work for a creator**, **I'm a Brand**, **I work for a brand** — the first two map to the creator account type and the last two to brand, same as before.
  - Added a subtle fixed dot-pattern background across the site (`css/style.css`).
  - The homepage keeps direct links to campaigns, Marketplace, Messages, and the brand workspace. Posting shortcuts are hidden for signed-in creators so they do not open the creator-rate form.
- **Site-wide glassmorphic showcase design, replayable animations, and unified Brand & Creator Messages hub** (`messages.html`, `js/messages.js`, plus updates across all 12 HTML pages, `js/site.js`, and `css/style.css`):
  - Unified the elevated glassmorphic visual language across **all 12 pages** (`index.html`, `brands.html`, `creators.html`, `discover.html`, `discover-brands.html`, `post-campaign.html`, `campaigns.html`, `campaign.html`, `creator-profile.html`, `brand-profile.html`, `messages.html`, and `login.html`) with frosted-glass navbar/footer accents, ambient radial hero orbs, pulsing eyebrow badges, gradient-highlighted headings, elevated glass form/filter shells, light-sheen creator/campaign cards, and a centered glass auth card on `login.html`.
  - Upgraded the homepage hero (`index.html`) with line-by-line blur-to-crisp kinetic typography and an animated gradient shimmer on *"brands and creators"*, and redesigned **For Brands** (`index.html` and `brands.html`) and **For Creators** (`index.html`) as two-column glass showcase cards with luminous top-border beam sweeps and 3D staggered interactive workflow cards.
  - Upgraded all three **How Kollabri works** sections (`index.html#how-it-works` split view, `brands.html#how-it-works`, and `creators.html#how-it-works`) with glassmorphic dual-tone shells, top laser border sweeps, connected glowing vertical timeline rails with step tags on the homepage, and 2×2 bento step cards with numeric watermarks and staggered 3D reveals on the Brand and Creator workspaces.
  - Upgraded `js/site.js` with bidirectional replayable scroll reveals across all pages, staggered above-the-fold entrance choreography on page open, kinetic inner-page heroes, and a `MutationObserver` for asynchronously unhidden panels (`#auth-required`, `#profile-content`, `#campaign-detail`, public profiles) and dynamic card grids so scrolling up/down or opening any page replays crisp entrance animations without boundary flicker.
  - Turned *"Keep all communication in one place"* (on `index.html` and `brands.html`) and creator inbox CTAs (on `index.html` and `creators.html`, plus navbar links) into links to `messages.html`, supporting both **Brand inbox** (`?role=brand`) and **Creator inbox** (`?role=creator`) views with three interactive folders: **Request messages** (accept to move into Messages or block), **Messages** (active chat composer + block option), and **Blocked** (unblock to restore).

- **My campaigns** (`my-campaigns.html`) — shows incoming creator offers, private audience figures, and performance for accepted collaborations. Includes dated per-post reporting and an interactive 30-day trend chart with multi-creator selection.
  - The day slider is independent of the plot; moving the mouse over the graph no longer changes the selected day.

## Deploy the site to IIS

There is no build step for the frontend. Publish `index.html`, `brands.html`, `creators.html`, `discover.html`, `discover-brands.html`, `creator-demo.html`, `creator-profile.html`, `brand-profile.html`, `post-campaign.html`, `campaigns.html`, `campaign.html`, `marketplace.html`, `my-campaigns.html`, `messages.html`, `contract.html`, `login.html`, `css/style.css`, `css/spotlight.css`, `css/creator-demo.css`, `css/marketplace-inbox.css`, `css/dashboard.css`, `css/contract.css`, `js/*.js`, `fonts/inter-variable.woff2`, `img/icons/*.svg`, and `img/illustrations/*.svg` from the same revision to the IIS site's physical directory, preserving the `css`, `js`, `fonts`, and `img` subdirectories. Back up existing versions of those files before replacing them. Do not copy the repository or `.git` to the web root.

Include `css/collaboration-preview.css` with the Marketplace page. The video demo only opens on loopback. Publish `privacy.html` with the connected accounts UI and use `/privacy` in the provider dashboards.

When a new page is incompatible with an earlier script, publish the new assets under separate names before replacing the HTML. Leave the old assets available for cached pages.

Make sure IIS has Static Content enabled (including MIME types for `.svg` and `.woff2`) and serves `index.html` as a default document. Install [IIS URL Rewrite 2.1](https://www.iis.net/downloads/microsoft/url-rewrite) before publishing [web.config](web.config) to the site's root, not to the `/api` application. The rules serve pages without `.html`, redirect old links without dropping query parameters, and leave the API, assets, and ACME requests alone. Do not rename the HTML files on disk.

Verify `/`, `/brands`, `/creators`, `/discover`, `/discover-brands`, `/creator-demo`, `/creator-profile`, `/brand-profile`, `/post-campaign`, `/campaigns`, `/campaign`, `/marketplace`, `/my-campaigns`, `/messages`, `/contract`, `/login`, `/img/icons/kollabri.svg`, `/css/style.css`, and `/fonts/inter-variable.woff2` return HTTP 200. `/dashboard` and `/dashboard.html` redirect to `/my-campaigns?view=performance` and retain the campaign query parameter. The workspace and contract pages are static; their account data remains protected by the API.

`kollabri.net` is registered through Azure App Service Domains. The Azure DNS zone's apex `A` alias points to the `vm-kollabri-web-ip` static public IP resource in Sweden Central. IIS uses the dedicated SNI binding `*:443:kollabri.net` with a Let's Encrypt certificate.

The [Azure hostname](https://kollabri.swedencentral.cloudapp.azure.com/) remains available with its own SNI binding and certificate. The IP URL uses a separate [Let's Encrypt IP certificate](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability/) on `*:443:` without SNI. Sign in again when switching addresses; session cookies are scoped to the original host.

The simple-acme task runs as `SYSTEM` daily and after VM startup; its IIS plugin updates each certificate's binding on renewal. Keep port 80 available for ACME HTTP-01, and check [API health over HTTPS](https://kollabri.net/api/health) after prolonged VM downtime. Port 443 is allowed only to the web VM. The private demo listener on `127.0.0.1:8443` is unchanged.

For the API, the VM needs the **.NET 8 SDK** and the **ASP.NET Core 8.0 Hosting Bundle** installed (the hosting bundle registers the ASP.NET Core Module with IIS; a plain IIS install doesn't have it). Publish `backend/Kollabri.Api` with `dotnet publish -c Release -o <folder>` and point the `/api` IIS Application (its own app pool, "No Managed Code") at that folder. Verify `/api/health` returns `{"status":"ok"}`.

Before publishing Marketplace, back up the database, then apply [the additive Marketplace schema](backend/marketplace.sql) to the existing database from the private network. Publish the API to a new directory and preserve the existing IIS configuration and app pool settings on the VM. Wait for `KollabriApiPool` to reach `Stopped` before switching `/api` to the new directory, then start it and verify `/api/health` and `/api/listings` before replacing the public frontend. Keep the previous API directory and static file backup for rollback. Verify application, offer and message delivery with temporary test accounts over HTTPS.

Apply the updated Marketplace schema before deploying the collaboration API. It adds nullable collaboration details and a version starting at `0`; existing accepted offers appear as in progress without changing their terms or history. After deployment, verify delivery, revision and approval in the same conversation from both test accounts.

Apply the same schema before deploying the dated brand brief API. It adds two nullable date columns without backfilling existing listings. Publish the updated Marketplace, Messages, and contract pages together with their versioned scripts; clients with an old posting form must reload to publish a new brand brief.

Before deploying the campaign workspace API, apply [the additive dashboard schema](backend/brand-dashboard.sql) and [the creator channel metrics schema](backend/creator-channel-metrics.sql) after the Marketplace schema on the private database. Then check that `/my-campaigns` loads, private reach is visible to the campaign owner before acceptance, and Performance can still record metrics for an accepted collaboration.

Before deploying profile editing, invitations, shortlists, reviews, or structured briefs, apply [the brand profile schema](backend/brand-profile.sql) and [the Marketplace growth schema](backend/marketplace-growth.sql) after the Marketplace and creator channel metrics schemas. The growth schema requires PostgreSQL 15 or newer (`NULLS NOT DISTINCT`). Deploy the API and frontend from the same revision; verify the member profile and Marketplace routes plus the invite and review flow with test accounts before switching public traffic.
