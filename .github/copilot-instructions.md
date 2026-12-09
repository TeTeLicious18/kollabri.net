# Kollabri project instructions

- Read the README and the relevant issue before implementing a change. Keep the work scoped to that issue.
- Use PostgreSQL for persistent data. Keep database connections and credentials server-side; never expose PostgreSQL publicly.
- The deployment target is Azure Windows Server with IIS. Document any deployment requirements a change introduces.
- The frontend stack is not chosen yet (plain HTML/CSS/JS so far). The backend is ASP.NET Core (C#), hosted under IIS at `/api`; see the README's "Backend" section before changing it.
- Follow the shared design language in the README. Use the merged `index.html` and `css/style.css` as the reference for visual style and public copy. Agree on changes to that direction before implementing them.
- When an issue changes both frontend and backend behavior, agree on request and response shapes before implementing either side.
- Add focused tests for new behavior once test tooling exists. In pull requests, describe what changed, how it was checked, and any follow-up work.
- Never commit secrets, real connection strings, or personal data in sample records.
