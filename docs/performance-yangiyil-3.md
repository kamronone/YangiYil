# Performance and release validation

Baseline CI at 7b18fe13: 153 frontend tests and 3 PNG tests passed; backend, disposable PostgreSQL and dependency audits passed. TypeScript blocked the build on Postcards and SimpleHome. The next commit fixes these compiler errors, debounces PNG encoding by 250 ms, lazy-loads ornament collection, defers initial daily activity by 1.2 s and avoids invalidating unrelated pending reads. The visit write uses one insert rather than two. Only explicitly allowlisted anonymous story JPEGs can use a 24-hour public cache; private API responses and signed invitation photos remain no-store. Signed photo handler uses synchronous connection context instead of treating async generator as sync iterator. Existing JS/CSS budgets and lossless PNG optimizer remain unchanged.

Measure final gzip assets and real startup time on Telegram iOS/Android before calling performance verified. Do not infer speedup percentages from implementation alone.
