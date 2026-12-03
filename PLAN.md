# HyperMail implementation plan

## PR-0 — project scaffold
- Establish Falcon Miniapp structure from HyperFile.
- Add initial inbox/settings UI and isolated service modules.
- Add OAuth device-code and Graph client boundaries.

## PR-1 — Falcon HTTP transport
- Connect the shared request adapter to the SDK's asynchronous native `http` module.
- Keep OAuth and Graph code transport-injected; do not add sign-in or token storage in this change.
- Verify module availability, HTTPS/TLS, headers, form body, timeout and error handling on an X5.

## PR-2 — Microsoft authentication
- Implement device authorization, token restoration, access-token refresh and login state.
- Token persistence currently uses the HyperFile-style userdisk JSON store; it is not encrypted and is not production-safe for refresh tokens.
- Replace it with a verified secure credential store before production use.

## PR-3 — Outlook inbox
- Load inbox messages, paging, read/unread state and message detail.
- Handle Graph errors and network failure states.

## PR-4 — Compose and send
- Recipient/subject/body UI and send confirmation.
- Add sent-folder handling and basic validation.

## PR-5 — polish
- Account/settings, refresh, loading states, empty/error states and device testing.

## Compatibility constraints
- Target Youdao X5 landscape 800×254, ARMv7 Buildroot and QuickJS.
- Avoid Node.js APIs and blocking UI-thread network calls.
- Keep Graph/OAuth code independent of Falcon-specific transport.
