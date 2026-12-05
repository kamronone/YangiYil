# YangiYil Serverless Lab

Isolated experimental bot and Mini App using Telegram Serverless SDK and SQLite.
No production data, credentials, routes, or deployment configuration are shared with YangiYil.
Do not run these commands against YangiYil202Bot. Enable Serverless on a separate test bot in BotFather and use its CLI login. Use CLI 0.2.0 or a compatible documented release. Review `tgcloud status` before `tgcloud push`; review `tgcloud migrate --dry-run` before applying the isolated schema. Configure the test bot Mini App URL to the address returned by the CLI.
The test page reads and increments a per-user counter, capped at ten, through a platform-verified endpoint.
The SDK runtime and client behavior still require a real test bot and Telegram client. Do not move production PostgreSQL or change its webhook.
