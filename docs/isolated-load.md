# Isolated load test

The separate CI workflow uses fresh local PostgreSQL, synthetic accounts and in-process ASGI HTTP requests. It does not access Vercel, Neon, Telegram or real users. Three waves of 100, 250 and 500 virtual players start simultaneously; synchronous worker concurrency is limited to 32. Each player reads a tree, starts a quiz, submits ten answers, repeats the final answer and reads the result. Larger waves use multiple trees because each tree supports at most 100 participants.

Reports include actual in-flight peak, completion count, throughput, latency percentiles, HTTP failures and database result uniqueness. These are local handler/database measurements, not a guarantee of production serverless capacity or network performance. No production load test is performed.

The application uses a process-local pool capped at 12 connections, with independent acquisition and release worker limiters. Reports now include pool size and cumulative queued acquisitions. This does not cap the aggregate number of connections across Vercel instances; a pooled Neon endpoint is still important for production scale.

Quiz intermediate answers now use a tree key-share lock plus a participant progress row lock, retaining exclusive tree locks at game start and final first-answer insertion. Retry answers use a retry-row lock. This preserves the 100-participant cap and serializes duplicate answers without unnecessarily serializing different participants. Ranking uses a single join to retry results.
