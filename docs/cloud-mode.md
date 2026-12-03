# Cloud mode 0.6.0

Separate cloud UI, same-origin API client, signed Telegram initData login, in-memory access token, explicit refresh, wishes, encrypted capsule requests, Santa invite codes and wishlist, advent progress. Closing the cloud screen discards the local token; session expires server-side after 12 hours. Logout requests server revocation, and clears local state even if network fails. No secrets or cloud responses are stored in localStorage or service-worker cache.

Development: run FastAPI on 127.0.0.1:8000 and Vite in frontend. Vite proxies /api. Deploying frontend alone does not expose the backend. Production must route /api to configured FastAPI on same origin. Configure Telegram bot and Mini App URL, isolated PostgreSQL, migration, encryption key. Never use the demo for confidential data. No automatic migration from demo. No passkeys yet.

Unverified: build, live Telegram login, DB and API integration, end-to-end tests. Before public release: rate limits, replay mitigation, session cleanup, request size limits, real authorization/concurrency tests, key backup and rotation, deployment configuration.
