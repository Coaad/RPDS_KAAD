# RDPS_KAAD Extension — Threat Model
**Version**: 1.0.0 | **Architect**: KAAD (King Aksharaditya Deolia) | **Date**: 2026-03-23

---

## 1. System Overview

```
[Browser Page World]  ←──────── window.ethereum hook ──────────────┐
        │                                                            │
  Content Script (IIFE)                                      Web3 Sniffer
        │ chrome.runtime.sendMessage                               │
        ▼                                                           │
[Background Service Worker]  ──fetch──▶  [FastAPI Backend :8000]   │
        │                                        │                  │
  chrome.storage.session               /analyze-extension          │
  chrome.notifications                 /feedback                   │
        │                                                           │
  Extension Popup                                            [Page DOM]
```

### Trust Boundaries
| Boundary | Description |
|---|---|
| **TB-1** Page ↔ Content Script | Content script can read DOM but not page JS |
| **TB-2** Content Script ↔ Background | `chrome.runtime` messaging only; no shared memory |
| **TB-3** Background ↔ Backend | HTTP fetch; backend on localhost (dev) or HTTPS (prod) |
| **TB-4** Page ↔ Injected Sniffer | `window.postMessage` with validated `__RDPS_SOURCE__` field |

---

## 2. STRIDE Threat Analysis

### S — Spoofing

| # | Threat | Component | Mitigation |
|---|---|---|---|
| S-1 | Malicious page fakes `__RDPS_SOURCE__` postMessage | Web3 Sniffer | `event.source !== window` check + unique `__RDPS_SOURCE__` key; spoofed messages are no-ops — they only trigger a backend scan, never grant permissions |
| S-2 | MITM on HTTP backend in dev | Background → Backend | Production must use HTTPS (Cloud Run TLS); local dev is loopback-only |

### T — Tampering

| # | Threat | Component | Mitigation |
|---|---|---|---|
| T-1 | Page modifies `window.ethereum` after hook | Web3 Sniffer | Hook is installed at `document_start` (earliest point); subsequent overwrites don't affect the already-installed proxy |
| T-2 | Attacker replaces vendor/three.min.js | Extension distribution | Chrome Web Store performs code review + CRC check on submitted ZIPs; `web_accessible_resources` doesn't expose vendor to modification |

### R — Repudiation

| # | Threat | Component | Mitigation |
|---|---|---|---|
| R-1 | Feedback submissions could be forged | `/api/v1/feedback` | Rate-limit endpoint (future: add API key or extension ID header); all entries are append-only JSONL with timestamp |

### I — Information Disclosure

| # | Threat | Component | Mitigation |
|---|---|---|---|
| I-1 | Full page URLs sent to backend | Content Script → Background | URLs are only sent when heuristic score ≥ 8; they are never stored server-side beyond the access log; no cookies or auth tokens included |
| I-2 | Feedback comment contains PII | Popup → Backend → JSONL | User-facing label says "optional"; comment field is capped at 512 chars; no identity is collected |
| I-3 | Tab state leaks between origins | chrome.storage.session | Keyed by `tab_{tabId}` — tabs can only query their own ID; session storage cleared on browser close |

### D — Denial of Service

| # | Threat | Component | Mitigation |
|---|---|---|---|
| D-1 | Extension floods backend | Content Script | `MIN_SCAN_INTERVAL_MS = 1500` rate limit; heuristic threshold gates backend calls |
| D-2 | High-entropy URL storms backend | Content Script | AbortController timeout (3 sec); falls back to local heuristic score on failure |

### E — Elevation of Privilege

| # | Threat | Component | Mitigation |
|---|---|---|---|
| E-1 | Content script XSS escalation | Overlay DOM | Overlay is `pointerEvents: none` by default; blocker only activates on threat; no `innerHTML` with user data |
| E-2 | Web3 hook grants attacker control of eth.request | Web3 Sniffer | The hook only **intercepts and observes** — it always calls `originalRequest(args)` after posting. It cannot modify transaction parameters |
| E-3 | Extension acquires excessive permissions | manifest.json | Uses minimum required: `storage`, `activeTab`, `scripting`, `notifications`. No `webRequest`, no `history`, no clipboard |

---

## 3. Data Flow & Storage

| Data | Storage | Retention | Sensitivity |
|---|---|---|---|
| Scanned URL | `chrome.storage.session` (tab state) | Browser session only | Medium |
| Risk score + verdict | `chrome.storage.session` | Browser session only | Low |
| Feedback label + comment | Backend JSONL file (`feedback_log.jsonl`) | Persistent (server) | Low-Medium |
| Model files (CNN, Tree) | Backend filesystem | Persistent | High (model IP) |

---

## 4. Mitigations Summary

- **No remote code execution**: All JavaScript is bundled at build time; no `eval()` or dynamic imports at runtime.
- **CSP-compliant**: Content script uses no inline event handlers. Background service worker has its own isolated context.
- **Principle of Least Privilege**: Extension requests only 4 permissions; no broad host permissions beyond the API endpoint.
- **Fail-safe**: If the backend is unreachable, the extension falls back to local heuristic scoring — it never silently passes a URL.
- **No telemetry**: Zero external analytics, tracking, or third-party SDKs included.

---

## 5. Remaining Risk & Future Hardening

| Item | Priority | Action |
|---|---|---|
| Add API key header to backend calls | Medium | Generate unique key on install, stored in `chrome.storage.local`; backend validates |
| Rate-limit `/feedback` endpoint | Medium | Add IP-based rate limit (10 req/min max) |
| Switch dev backend to HTTPS | High | Use a self-signed cert locally; enforce HTTPS in production Cloud Run |
| Sub-resource Integrity for vendor/three.min.js | Low | Add SHA-256 hash verification in build pipeline |
