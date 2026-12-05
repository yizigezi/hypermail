# Third-party notices

## HyperFile filesystem adapter and JSAPI binary

`src/utils/FileSystem/FileSystem.js` is adapted from
[yizigezi/hyperfile](https://github.com/yizigezi/hyperfile), revision
`e0f77eb438855e90ae8f9e3689f681beef1bbe75`, and is licensed under GPL-3.0.
The adapter prefers the runtime's native `fs` module and falls back to
HyperFile's `global.execShell` implementation. It is used only for diagnostic
logs; OAuth tokens remain in the native encrypted credential vault.

## Encrypted credential store and QuickJS bridge

`native/credential_plugin.c`, `native/credential_plugin.h`,
`native/credential_store.c`, and `native/credential_store.h` are based on
[yizigezi/hyperbili-pen](https://github.com/yizigezi/hyperbili-pen), revision
`afa909d86745d9645b0bf263ea0a79023dbb0770`, and are licensed under GPL-3.0.
The credential store encrypts the vault with AES-256-GCM and derives its key
from the user's vault password using PBKDF2-HMAC-SHA256. The QuickJS bridge
registers the `hyperCredential` module and performs cryptographic and file
operations on a native worker thread. The vault uses POSIX file APIs directly;
it does not use the JavaScript filesystem adapter.

## QuickJS header

`native/quickjs/quickjs.h` is the QuickJS header from the same
hyperbili-pen revision. It retains its upstream MIT license notice.

## OpenSSL build dependency

The ARMv7 credential plugin build downloads OpenSSL 3.5.4 and statically links
`libcrypto`; the OpenSSL source is not copied into this repository. OpenSSL
3.5.4 is distributed under Apache License 2.0. GPL-3.0 and Apache License 2.0
are compatible for distribution.

HyperMail declares GPL-3.0 in `package.json`. These components and their
licenses must remain identified when distributing the combined app and AMR
package. The native output is built by CI and included in the AMR; runtime
loading and ABI compatibility still require validation on the target device.
