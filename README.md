# Kollabri

Kollabri is a marketplace for brand partnerships. Brands can discover content creators for their campaigns, and creators can find campaigns and express interest.

## Project status

The public landing page is static HTML and CSS. The application and PostgreSQL schema are not implemented yet.

## First milestone

- Design a PostgreSQL schema for brands and creator profiles.
- Use the public landing page to introduce the platform to both audiences.
- Agree on the API contract before connecting the frontend to the database.

The planned hosting environment is an Azure Windows Server VM running IIS, with `kollabri.me` as the domain. Keep PostgreSQL private; only the application should connect to it.

## Working together

1. Pick a GitHub issue and agree on its scope before starting.
2. Update your local `main` and create a separate branch for the issue.
3. Open a pull request that links the issue and explains what changed and how you tested it.
4. Ask the other contributor to review the pull request before merging.

Both contributors can use Copilot in VS Code. Shared project guidance lives in [the Copilot instructions](.github/copilot-instructions.md). Record decisions in the issue or pull request so the other contributor can pick up the work without needing access to your chat.

### Shared design language

The merged [landing page](index.html) and [stylesheet](css/style.css) are the design reference for both contributors and their Copilot sessions. Reuse the color tokens in `:root`, the Segoe UI/system font stack, and the existing layout, button, and responsive patterns. Extend the shared styles rather than creating a parallel theme. Keep public copy in plain English for brands and creators unless the team agrees to localize it.

If either contributor wants to change the visual direction or copy language, agree in the issue first and update the shared reference in the same pull request. Design decisions in the repo apply to both contributors regardless of who or which Copilot originally proposed them.

Never commit credentials or `.env` files. When the app needs environment variables, document their names with placeholder values in `.env.example`.

## Deploy the landing page to IIS

There is no build step. Publish `index.html` and `css/style.css` from the same `main` revision to the IIS site's physical directory, preserving the `css` subdirectory. Back up existing versions of those files before replacing them. Do not copy the repository or `.git` to the web root.

Make sure IIS has Static Content enabled and serves `index.html` as a default document. Verify `/` and `/css/style.css` return HTTP 200. The domain's DNS must point to the VM's static public IP, and IIS needs a valid HTTPS binding for `kollabri.me` before using the domain over HTTPS.
