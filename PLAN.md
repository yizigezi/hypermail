# HyperMail implementation plan

## PR-0 — project scaffold
- Establish Falcon Miniapp structure from HyperFile.
- Add initial inbox/settings UI and isolated service modules.
- Add OAuth device-code and Graph client boundaries.

## PR-1 — Falcon HTTP transport + Microsoft sign-in
- Validate Falcon request API on X5, including async behavior, headers, form body, timeout and TLS certificate validation.
- Implement device-code display and token polling.
- Add secure token storage/refresh handling; never log tokens.

## PR-2 — Outlook inbox
- Load inbox messages, paging, read/unread state and message detail.
- Handle Graph errors and network failure states.

## PR-3 — Compose and send
- Recipient/subject/body UI and send confirmation.
- Add sent-folder handling and basic validation.

## PR-4 — polish
- Account/settings, refresh, loading states, empty/error states and device testing.

## Compatibility constraints
- Target Youdao X5 landscape 800×254, ARMv7 Buildroot and QuickJS.
- Avoid Node.js APIs and blocking UI-thread network calls.
- Keep Graph/OAuth code independent of Falcon-specific transport.
