# HyperMail

A Falcon Miniapp email client for the Youdao Dictionary Pen X5.

HyperMail is built on the same app structure as [HyperFile](https://github.com/yizigezi/hyperfile), while keeping mail/network code isolated from UI code.

## Current status

The Falcon HTTP transport, Microsoft device-code sign-in and encrypted credential-store adapter are implemented. X5 runtime verification and Outlook Graph mailbox UI/features remain outstanding.

## UI resources

The compact dark-card UI follows HyperFile's Material 3-inspired layout. HyperFile itself uses raster icons rather than a Material Symbols font. HyperMail's `settings.png` (U+E8B8) and `arrow_back.png` (U+E5C4) are 48×48 transparent PNGs rasterized from Google Material Symbols Rounded v388 via the official Google Fonts API, using the codepoints from Google's [material-design-icons repository](https://github.com/google/material-design-icons/tree/master/variablefont). The source is Apache-2.0 licensed; the license and glyph-generation notice are included in `assets/icons/`. Only the two PNG glyphs are packaged: Falcon does not need to load a variable font or resolve ligatures. `aiot-cli` bundles the local icons through the page `/assets/icons/...` paths; no font or runtime dependency is added.

## Target runtime

- Falcon / QuickJS Miniapp
- ARMv7 Buildroot device
- Landscape 800×254 display

## Build

Install dependencies with `npm install`, then run `npm run build:prod`.

## Outlook setup

Register a public-client application in Microsoft Entra ID, enable public client flows, and configure the application Client ID in `src/config/mail.js`. Use OAuth 2.0 device authorization flow with delegated `Mail.Read` and `Mail.Send` permissions (plus `openid`, `profile` and `offline_access`). Do not embed a client secret in the Miniapp.

## Falcon HTTP transport

`src/services/http/falcon-request.js` exposes `request({ method, url, headers, body, timeout })` as a Promise. It adapts the Falcon SDK native `http` module, whose request runs asynchronously and accepts `method`, `url`, `headers`, `data` and a timeout in milliseconds. Responses expose `statusCode`, `headers`, parsed `data` when the response is JSON, and the original `rawData`. Non-2xx, network and timeout failures reject the Promise.

The native API evidence is in [the mirrored IoT Miniapp SDK HTTP binding](https://github.com/xu-haozhe/iot_miniapp_sdk_mirror/tree/master/jsapi/jsapi_http): `JSHttp.cpp` defines the Promise request API and option names; `JSHttpImpl.cpp` configures the HTTP client with a CA certificate and forwards the timeout. HyperFile's `hyperfile_http` module is an inbound file server, not an outbound request client, and is not used here. Confirm that the target X5 firmware registers the SDK module as `http` before relying on device networking; TLS verification is not disabled or overridden by this adapter.

The adapter is transport-only. OAuth and Graph callers continue to inject it as a request function; token acquisition, persistence and logging policy remain outside this module. Run its local checks with `npm run test:falcon-request`. X5 verification is still required for module availability, HTTPS/TLS, custom headers, form-encoded requests, timeout behavior and network failures.

## Microsoft account state

The home page uses a horizontal card shelf inspired by HyperFile. Microsoft sign-in is a separate `auth` page: it unlocks or creates the encrypted credential vault, starts OAuth 2.0 Device Authorization, shows the user code and verification URL, and polls with the Falcon page timer so polling pauses while the page is hidden. `TokenManager` restores saved credentials and refreshes access tokens through the injected request adapter. The token store delegates to the native `hyperCredential` QuickJS module. The native plugin stores only the refresh token and granted scopes in an encrypted file under `/userdisk`; access tokens remain in memory. The password is held only while the app is active and is cleared when the app is destroyed. Build the plugin with `bash native/build-credential-plugin-armv7.sh`; the resulting `libs/libjsapi_hypercredential.so` must be packaged with the Miniapp and registered by the target firmware. Do not treat the vault as verified until it has been tested on the X5.

Run local OAuth checks with `npm run test:oauth`. The test suite uses an injected fake credential provider; it does not exercise the native module or prove encryption compatibility on the device. Before relying on sign-in, manually verify on X5: availability and behavior of the `hyperCredential` native module; device-code display and authorization polling; vault unlock after relaunch; refresh-token rotation and revoked-token handling; HTTPS/TLS validation; and logout clearing the encrypted vault. These checks are not claimed as completed.

## License

See `LICENSE`.
