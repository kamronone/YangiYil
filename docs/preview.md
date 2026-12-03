# Preview deployment

Team: kamronone's projects (Hobby). Intended project: yangiyil-preview. Source: develop; root directory frontend; framework Vite; Node 22; output dist; build npm test && npm run build. The default main branch remains the initial prototype. Do not promote a preview to production. No secrets are needed for the local-only frontend preview.

The first Vercel deployment request returned GitHub API rate limit 429; no project or deployment was returned by subsequent list requests. Retry once the provider allows requests. For a manual import, use Vercel's New Project UI and choose the same repository and root directory; select develop for a Preview deployment without publishing main. Do not enter real capsule content in the local demo.

Neon project creation was rejected because the organization is Vercel-managed. Provision a separate database through Vercel Storage before running the migration. No existing database should be reused.
