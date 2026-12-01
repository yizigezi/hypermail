# HyperMail

A Falcon Miniapp email client for the Youdao Dictionary Pen X5.

HyperMail is built on the same app structure as [HyperFile](https://github.com/yizigezi/hyperfile), while keeping mail/network code isolated from UI code.

## Current status

Initial project scaffold. The UI and service interfaces are being established; Outlook sign-in and Graph API integration will be implemented incrementally.

## Target runtime

- Falcon / QuickJS Miniapp
- ARMv7 Buildroot device
- Landscape 800×254 display

## Build

Install dependencies with `npm install`, then run `npm run build:prod`.

## Outlook setup

Register a public-client application in Microsoft Entra ID and configure the application Client ID in `src/config/mail.js`. Use OAuth 2.0 device authorization flow and delegated Microsoft Graph permissions. Do not embed a client secret in the Miniapp.

## License

See `LICENSE`.
