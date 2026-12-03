# Security review 1.0.1 — source review, not certification

Implemented changes:
- Telegram HMAC login replay prevention using the validated signature as unique key, within the same transaction as session creation. Reopen Mini App for new signed data if a login was already used.
- Shared database-backed fixed-minute request budgets on five authentication routes; global per route, not per IP. This limits work but can be exhausted by an attacker. Add trusted edge per-client limits and bot protection before public release.
- 15-minute recent authentication requirement for admin endpoints, passkey creation/removal and revocation of other sessions. Legacy sessions without authenticated_at cannot perform these actions. Sign in again when necessary.
- 32 KiB API request body limit for mutation methods, generic validation errors, no-store response headers.
- CSP, restricted browser permissions, Telegram web frame allowlist. Actual Mini App embedding and WebAuthn compatibility require browser testing.
- Explicit cleanup command for expired sessions, challenges, replays and rate buckets. Not scheduled or run.
- No live database modification, secrets, real notifications or production deployment.

Remaining release blockers: apply 001–004 on isolated development database; run unit/build and actual PostgreSQL tests (including concurrent replay and draw, authorization across accounts, WebAuthn verification); test Telegram origin and CSP in browsers; confirm trusted HTTPS routing; per-client abuse controls and request timeouts; security logs without payloads; reviewed dependency lockfiles and vulnerability scan; backup and key rotation/recovery; user data deletion/retention policy; load test and independent security review. Existing local demo is not secure storage. No claim of comprehensive audit or verified security.
