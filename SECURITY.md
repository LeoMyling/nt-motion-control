# Security policy

## Supported version

Security fixes are provided for the latest release.

## Reporting a vulnerability

Please do not open a public issue for a suspected vulnerability. Use GitHub's
private vulnerability reporting for this repository:

https://github.com/LeoMyling/nt-motion-control/security/advisories/new

Include the affected version, browser/platform, reproduction steps, impact,
and any suggested mitigation. Avoid including camera captures, personal data,
credentials, or unrelated project files.

## Privacy model

Motion processing runs locally in the browser. The module contains no upload,
analytics, or telemetry path. Its expected network requests are limited to the
model and WASM URLs configured by the host website.
