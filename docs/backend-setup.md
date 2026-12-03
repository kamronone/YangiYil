# Backend 0.4.0 — development only

The PostgreSQL schema and API source are committed, not deployed. Neon project creation was rejected because the organization is Vercel-managed. Provision an isolated YangiYil database via the authorized integration before applying backend/migrations/001_initial.sql. Never use another project's database.

Set DATABASE_URL, TELEGRAM_BOT_TOKEN and CAPSULE_ENCRYPTION_KEY in server environment. Generate a stable Fernet key with `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` and securely back it up. Losing it makes capsules unreadable. Do not rotate without a migration.

Telegram initData is checked using the signed HMAC and five-minute validity. Sessions are opaque random bearer tokens stored as hashes. Capsule text is encrypted server-side and not returned before release. Santa assignments are generated atomically and each participant can read only their own recipient. The invitation token is returned once on creation.

Before any public deployment: verify dependencies, run unit and real PostgreSQL integration tests, implement rate limiting and request size limits, session replay mitigation and cleanup, key rotation/backup, least privilege DB role, CORS/same-origin routing, frontend integration, invitation revocation, wishlist updates and notifications. No passkey support, cloud media or sharing implemented yet. No live DB or API validation has been done.
