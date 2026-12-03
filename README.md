# YangiYil 2027

New Year platform: Secret Santa, Wish Tree, Advent calendar, Time Capsule.

## Current status
`index.html` is a standalone local prototype (UZ/RU/EN). It uses browser storage; all Santa assignments are visible to the local organizer and capsule contents are not securely locked. Do not enter confidential data. No cloud sync, authentication, Telegram integration or database is active.

## Backend development
Python 3.12 recommended.
```sh
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
python -m pytest backend/tests
python -m uvicorn backend.main:app --reload
```
Health endpoint: http://127.0.0.1:8000/health

The backend currently exposes health only. Pure domain functions have tests and are not connected to public routes.

## Next
Migrate the UI to React/TypeScript; add authenticated API, isolated PostgreSQL database, membership authorization and private assignments, server-controlled capsule opening and notifications. Test before deploying. Work on develop; main is the initial prototype.
