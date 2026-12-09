# Kollabri

Kollabri is a marketplace for brand partnerships. Brands can discover content creators for their campaigns, and creators can find campaigns and express interest.

## Project status

This repository is the starting point. The application, database schema, and local setup are not implemented yet.

## First milestone

- Design a PostgreSQL schema for brands and creator profiles.
- Build a public landing page that explains the platform to both audiences.
- Agree on the API contract before connecting the frontend to the database.

The planned hosting environment is an Azure Windows Server VM running IIS, with `kollabri.me` as the domain. Keep PostgreSQL private; only the application should connect to it.

## Working together

1. Pick a GitHub issue and agree on its scope before starting.
2. Update your local `main` and create a separate branch for the issue.
3. Open a pull request that links the issue and explains what changed and how you tested it.
4. Ask the other contributor to review the pull request before merging.

Both contributors can use Copilot in VS Code. Shared project guidance lives in [the Copilot instructions](.github/copilot-instructions.md). Record decisions in the issue or pull request so the other contributor can pick up the work without needing access to your chat.

Never commit credentials or `.env` files. When the app needs environment variables, document their names with placeholder values in `.env.example`.

## Progress log

- **Public landing page** (`index.html`, `css/style.css`) — static, framework-free, responsive page explaining Kollabri to brands and creators. Addresses issue #2. No auth or database access. Verified at desktop and mobile widths.
  - Hosted at `http://135.225.128.10/` pending DNS cutover to `kollabri.me`.
  - Future pages/components should reuse the existing design tokens and layout patterns in `css/style.css` (colors, spacing, container width, button/card styles) to keep the site visually consistent as new sections are added.
