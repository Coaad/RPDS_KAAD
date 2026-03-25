# RDPS_KAAD Technical Architecture (Cyber-Sentinel)

## Diagram Description

```mermaid
flowchart LR
  U[User on Any Webpage] --> CS[Chrome Content Script\nRDPS_KAAD]
  CS --> MD[Micro-Detail Engine\nDOM + URL + Wallet Signals]
  MD --> FB[Fetch Bridge\nPOST /api/v1/analyze-extension\nFallback: /api/v1/analyze]
  FB --> API[FastAPI Backend\nFeature + ML Scoring]
  API --> FB
  FB --> EM[Emotion Matrix Mapper\nRisk 0-100 -> Guardian/Analysis/Crisis]
  EM --> R3D[Three.js Overlay + 3D Robot]
  R3D --> UX[On-Screen Security Guidance\nRun-to-Target + Blocker]
```

## Component Responsibilities

1. Content Script Layer
- Injects a transparent full-screen WebGL canvas using Three.js.
- Hosts a low-poly robot with state animation controllers.
- Intercepts high-signal DOM events (`click`, `submit`, `focusin`) and wallet RPC hooks.

2. Purple Team Micro-Detail Engine
- Executes checks in this order:
  - Capture event context and target element
  - Detect `@` / `%40` in current URL
  - Compute hostname entropy + typosquatting distance to known Web3 brands
  - Parse wallet request selectors for approval-risk signatures (`approve`, `setApprovalForAll`, `permit`)
  - Build threat payload and send to FastAPI

3. Backend Bridge
- Sends JSON payload with `urls[]`, `micro_details`, and check sequence metadata.
- Primary endpoint: `POST /api/v1/analyze-extension`.
- Compatible fallback: `POST /api/v1/analyze` (already present in this repo).

4. Emotion Matrix + Reaction Engine
- `0-34` -> Guardian: idle protection posture.
- `35-69` -> Analysis: scan-spin posture.
- `70-100` -> Crisis: red-alert posture + optional physical blocker.
- Robot moves to the suspicious UI coordinate (`x, y`) so the user gets contextual warning.

## Data Contract (Suggested)

```json
{
  "urls": ["https://example.com/sign"],
  "micro_details": {
    "trigger": "wallet_request",
    "page_url": "https://example.com/sign",
    "url_has_at_symbol": false,
    "hostname_entropy": 3.92,
    "typosquat": {
      "score": 18,
      "closest_brand": "metamask",
      "distance": 2
    },
    "wallet": {
      "method": "eth_sendTransaction",
      "selector": "0x095ea7b3",
      "signature_name": "approve(address,uint256)",
      "is_approval_signature": true,
      "is_unlimited_approval": true
    },
    "heuristic_risk": 78
  },
  "check_sequence": [
    "capture_dom_event_context",
    "url_at_symbol_detection",
    "typosquatting_entropy_and_brand_distance",
    "wallet_approval_signature_detection",
    "send_micro_details_to_backend",
    "map_score_to_emotion_and_react"
  ],
  "source": "rdps_kaad_extension"
}
```
