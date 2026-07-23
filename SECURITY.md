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

With the default runtime, Google MediaPipe Tasks Vision processes camera frames
locally in the browser. NT Motion Control's original code does not upload or
store camera frames and adds no analytics or telemetry. The browser fetches the
model and WASM assets from URLs configured by the host website.

Google states that MediaPipe Tasks APIs may send performance and utilization
metrics. Review the
[MediaPipe Privacy Notice](https://github.com/google-ai-edge/mediapipe#privacy-notice)
and provide any disclosure or consent required for your deployment. Host-site
code, alternate runtime implementations, and other dependencies remain outside
NT Motion Control's privacy boundary.
