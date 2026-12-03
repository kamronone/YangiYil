# Architecture

Frontend: React + TypeScript + Vite + Tailwind (planned). Existing local HTML prototype retained until migration is validated.
Backend: FastAPI. PostgreSQL (separate Neon project, planned). Telegram and passkeys (planned).

## Security boundaries
- Secret Santa: private membership, unpredictable invitation tokens, atomic single draw, authenticated recipient lookup restricted to the current participant. Never return the full mapping to a regular client.
- Wish tree: private by default, explicit share mode and revocable links, moderation.
- Capsule: owner-only access and server-side release date in Asia/Tashkent. Never send unreleased content to the browser. Encryption at rest and authenticated media downloads required before launch.
- Advent: backend time decides availability. Local display is not authoritative.
- No sensitive payloads in logs or analytics. Rate limits and CSRF protections before release.

## Release gates
- Mobile and desktop tests, RU/UZ/EN coverage, authentication and authorization tests, persistence and backup checks, notification delivery, preview verification.
- No production deploy until the security gates are satisfied.
