# Security and Performance Review Checks

Used by the `SE` reviewer, and by `CS` or `QA` for the security half. Only walk the sections the diff touches.

## Start: a five-minute threat model
1. **Trust boundaries the diff crosses**: HTTP input, forms, uploads, webhooks, third-party APIs, queues, LLM output, and local values written by another process (env, CLI args, shared files, job payloads). Trust follows who wrote a value, not the channel that delivered it.
2. **Assets it touches**: credentials, PII, payment data, admin actions, money movement.
3. **STRIDE per boundary**: can someone spoof an identity, tamper with data, deny an action, read data they shouldn't, overwhelm it, or gain rights?
4. **Abuse case**: "how would I misuse this?" If the diff has no test for that, it's a finding.

## Checks by area
- **Input**: validated at the boundary with allowlists, lengths and ranges bounded, SQL parameterized, HTML output encoded, redirects validated (open redirect), server-side fetches of user URLs allowlisted with private IPs blocked (SSRF).
- **AuthN/AuthZ**: every protected endpoint checks the user; every resource access checks ownership or role (IDOR); admin routes verify the admin role; JWT signature, expiry, and issuer are checked; login and reset are rate limited with a shared store when there's more than one instance.
- **Secrets and data**: no secrets in code, logs, or commits; sensitive fields excluded from responses; no PII or tokens in logs; new PII has a stated purpose, retention, and deletion path.
- **Destructive paths**: a delete, move, or overwrite whose target comes from data must resolve symlinks first, then check an allowlisted root, minimum depth, and ownership. A shape check on the string is not enough.
- **Errors**: generic error bodies; no stack traces, SQL, or internals returned; fail closed.
- **Dependencies**: new packages are justified (does the stack already do this?), maintained, licensed, and not typosquats. Review the lockfile diff, not just the manifest. One upgrade per change. A bump needs a changelog read. No hand-edited lockfile.
- **LLM features**: model output is untrusted (never into `eval`, SQL, shell, `innerHTML`, or paths); permissions are enforced in code, not in the prompt; no secrets or other tenants' data in context; tool scope is limited and destructive tools need confirmation; tokens, rate, and loop depth are capped.

## OWASP Top 10:2025 (cite as `A05:2025`)
| # | Risk | Look for |
|---|---|---|
| A01 | Broken Access Control (incl. SSRF) | Missing auth or ownership checks; unvalidated outbound URLs |
| A02 | Security Misconfiguration | Wildcard CORS, disabled headers, debug on |
| A03 | Software Supply Chain Failures | Unreviewed new deps, install scripts, lockfile drift |
| A04 | Cryptographic Failures | Weak hashing (use bcrypt, scrypt, argon2), plaintext secrets |
| A05 | Injection | String-built SQL, shell, or HTML |
| A06 | Insecure Design | No threat model for a new boundary |
| A07 | Authentication Failures | No rate limit, weak sessions, non-`httpOnly` cookies |
| A08 | Software or Data Integrity Failures | Deserializing untrusted data, unsigned updates |
| A09 | Security Logging and Alerting Failures | Security events not logged, or secrets logged |
| A10 | Mishandling of Exceptional Conditions | Fail-open paths, swallowed errors |

## OWASP Top 10 for LLMs (cite as `LLM01`)
LLM01 Prompt Injection, LLM02 Sensitive Info Disclosure, LLM03 Supply Chain, LLM04 Data and Model Poisoning, LLM05 Improper Output Handling, LLM06 Excessive Agency, LLM07 System Prompt Leakage, LLM08 Vector and Embedding Weaknesses, LLM09 Misinformation, LLM10 Unbounded Consumption.

## Performance anti-patterns
| Pattern | Impact | Fix |
|---|---|---|
| N+1 queries (query in a loop) | DB load grows with rows | Join, include, or batch |
| Unbounded query or list endpoint | Memory and timeouts | Paginate with a limit and a stable order |
| New index with no query plan | Write cost, unproven gain | `EXPLAIN ANALYZE` before and after |
| Connection pool per request or module | Exhausts `max_connections` | One pool per process; a proxy for serverless |
| Cache key missing tenant, viewer, locale, or permissions | One user's data served to another (also a security bug) | Key on every input the response varies by |
| Cache with no eviction, TTL, or staleness window | Memory leak, stale data | Eviction plus one invalidation strategy |
| Caching what must be fresh (balances, permissions, stock at checkout) | Correctness bug | Don't cache it |
| Sync heavy work in a request handler or the UI thread | Latency, poor INP | Move it async, chunk it, or use a worker |
| Objects or functions created in render, passed to children | Re-render storms | Hoist them; memo only where a profile shows it's needed |
| Large new dependency in the client bundle | Slow load | Split, lazy-load, or drop it |

An "optimization" with no before and after numbers, or one that only wins by dropping needed work (validation, an `await`, freshness), is a finding. Neutral changes should be reverted, not kept.