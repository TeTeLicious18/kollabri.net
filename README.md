# Kollabri

Kollabri is a marketplace for brand partnerships. Brands can discover content creators for their campaigns, and creators can find campaigns and express interest.

## Project status

The site is static HTML, CSS, and vanilla JS: a public landing page (`index.html`) and a creator profile page (`creators.html`). The application backend and PostgreSQL schema are not implemented yet, so profile data and social platform connections are not persisted or synced yet.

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

The merged [landing page](index.html), [creator profile page](creators.html), and [stylesheet](css/style.css) are the design reference for both contributors and their Copilot sessions: a dark purple theme (see the color tokens in `:root`), the Segoe UI/system font stack, rounded cards and pill-shaped chips, and smooth hover/scroll animations (see `.reveal` in the stylesheet and `js/site.js`). Reuse these tokens and components rather than creating a parallel theme. Keep public copy in plain English for brands and creators unless the team agrees to localize it.

If either contributor wants to change the visual direction or copy language, agree in the issue first and update the shared reference in the same pull request. Design decisions in the repo apply to both contributors regardless of who or which Copilot originally proposed them.

Never commit credentials or `.env` files. When the app needs environment variables, document their names with placeholder values in `.env.example`.

## Known gaps

- **Social platform connections are not live.** The "Connect" buttons on `creators.html` only show a status message; they do not call Instagram, YouTube, or TikTok. Real reach data requires registering an app with each platform, getting it approved (Meta App Review, Google OAuth verification, TikTok developer approval), choosing a backend stack to hold the OAuth flow, and storing tokens server-side (likely in PostgreSQL, never in the repo or client-side). Agree on scope and request/response shapes in an issue before starting this work.
- **The creator profile form does not persist data.** "Preview my profile" only renders a local summary in the browser; it does not submit anywhere yet.

## Deploy the site to IIS

There is no build step. Publish `index.html`, `creators.html`, `css/style.css`, `js/site.js`, and `js/creators.js` from the same `main` revision to the IIS site's physical directory, preserving the `css` and `js` subdirectories. Back up existing versions of those files before replacing them. Do not copy the repository or `.git` to the web root.

Make sure IIS has Static Content enabled and serves `index.html` as a default document. Verify `/`, `/creators.html`, `/css/style.css`, `/js/site.js`, and `/js/creators.js` return HTTP 200. The domain's DNS must point to the VM's static public IP, and IIS needs a valid HTTPS binding for `kollabri.me` before using the domain over HTTPS.
