# Kollabri

Kollabri is a marketplace for brand partnerships. Brands can discover content creators for their campaigns, and creators can find campaigns and express interest.

## Project status

The site is static HTML, CSS, and vanilla JS: a public landing page (`index.html`), a creator profile page (`creators.html`), and a brand-facing creator discovery page (`discover.html`). The application backend and PostgreSQL schema are not implemented yet, so profile data, the creator catalogue, and social platform connections are not persisted or synced yet — `discover.html` renders a hardcoded sample catalogue in `js/discover.js` until the API and database exist.

## First milestone

- Design a PostgreSQL schema for brands and creator profiles.
- Use the public landing page and creator profile page to introduce the platform to both audiences.
- Agree on the API contract before connecting the frontend to the database.
- Integrate real reach data from Instagram, YouTube, and TikTok (tracked separately; see "Known gaps" below).

The planned hosting environment is an Azure Windows Server VM running IIS, with `kollabri.me` as the domain. Keep PostgreSQL private; only the application should connect to it.

## Working together

1. Pick a GitHub issue and agree on its scope before starting.
2. Update your local `main` and create a separate branch for the issue.
3. Open a pull request that links the issue and explains what changed and how you tested it.
4. Ask the other contributor to review the pull request before merging.

Both contributors can use Copilot in VS Code. Shared project guidance lives in [the Copilot instructions](.github/copilot-instructions.md). Record decisions in the issue or pull request so the other contributor can pick up the work without needing access to your chat.

### Shared design language

The merged [landing page](index.html), [creator profile page](creators.html), and [stylesheet](css/style.css) are the design reference for both contributors and their Copilot sessions: a dark purple theme (see the color tokens in `:root`), the self-hosted Inter font, rounded cards and pill-shaped chips, and smooth hover/scroll animations (see `.reveal` in the stylesheet and `js/site.js`). Reuse these tokens and components rather than creating a parallel theme. Keep public copy in plain English for brands and creators unless the team agrees to localize it.

If either contributor wants to change the visual direction or copy language, agree in the issue first and update the shared reference in the same pull request. Design decisions in the repo apply to both contributors regardless of who or which Copilot originally proposed them.

Never commit credentials or `.env` files. When the app needs environment variables, document their names with placeholder values in `.env.example`.

### Third-party assets

- **Font:** [Inter](https://rsms.me/inter/) (`fonts/inter-variable.woff2`), SIL Open Font License 1.1. Self-hosted so visitor requests never leave our server, unlike linking to a Google Fonts CDN.
- **Platform icons:** [Simple Icons](https://simpleicons.org/) (`img/icons/*.svg`), CC0 1.0 (public domain). These are community-made glyphs that reference Instagram, YouTube, and TikTok; they are not the platforms' official trademarked logo files. Do not substitute official brand assets downloaded from each platform's press/brand page without first checking its current brand guidelines.

## Known gaps

- **Social platform connections are not live.** The "Connect" buttons on `creators.html` only show a status message; they do not call Instagram, YouTube, or TikTok. Real reach data requires registering an app with each platform, getting it approved (Meta App Review, Google OAuth verification, TikTok developer approval), choosing a backend stack to hold the OAuth flow, and storing tokens server-side (likely in PostgreSQL, never in the repo or client-side). Agree on scope and request/response shapes in an issue before starting this work (tracked in issue #4).
- **The creator profile form does not persist data.** "Preview my profile" only renders a local summary in the browser, including the uploaded profile photo; nothing is uploaded or submitted anywhere yet.
- **The creator discovery catalogue is hardcoded.** `discover.html`'s niche and audience-size filters run against a fixed sample list in `js/discover.js`. It does not read real creator profiles yet — that needs the PostgreSQL schema and an API so profiles saved on `creators.html` actually appear here.

## Progress log

- **Public landing page** (`index.html`, `css/style.css`) — static, framework-free, responsive page explaining Kollabri to brands and creators. Addresses issue #2. No auth or database access. Verified at desktop and mobile widths.
  - Hosted at `http://135.225.128.10/` pending DNS cutover to `kollabri.me`.
  - Future pages/components should reuse the existing design tokens and layout patterns in `css/style.css` (colors, spacing, container width, button/card styles) to keep the site visually consistent as new sections are added.
- **Discover creators page** (`discover.html`, `js/discover.js`, plus additions to `css/style.css`) — brand-facing page linked from the "Discover creators by niche and audience" item on the landing page and the main nav. Two single-select filter groups (Niche, Audience size) built from the existing `.chip`/`.chip-group` styles filter a grid of creator cards (`.creator-card`) shown below. Creator data is a hardcoded sample array in `js/discover.js` (see "Known gaps") since there's no backend yet. Verified at desktop and mobile widths; matches the dark-purple theme and Inter font from the shared design language below.
- **Niche list update** — the niche options are now alphabetized and shared identically between the discover filters (`discover.html`) and the creator profile form (`creators.html`), with five categories added: Automotive, Books & Literature, DIY & Crafts, Home & Decor, and Photography. Added one sample creator per new niche in `js/discover.js` so every filter option returns a result.

## Deploy the site to IIS

There is no build step. Publish `index.html`, `creators.html`, `discover.html`, `css/style.css`, `js/site.js`, `js/creators.js`, `js/discover.js`, `fonts/inter-variable.woff2`, and `img/icons/*.svg` from the same `main` revision to the IIS site's physical directory, preserving the `css`, `js`, `fonts`, and `img` subdirectories. Back up existing versions of those files before replacing them. Do not copy the repository or `.git` to the web root.

Make sure IIS has Static Content enabled (including a MIME type for `.woff2`) and serves `index.html` as a default document. Verify `/`, `/creators.html`, `/discover.html`, `/css/style.css`, `/js/site.js`, `/js/creators.js`, `/js/discover.js`, and `/fonts/inter-variable.woff2` return HTTP 200. The domain's DNS must point to the VM's static public IP, and IIS needs a valid HTTPS binding for `kollabri.me` before using the domain over HTTPS.
