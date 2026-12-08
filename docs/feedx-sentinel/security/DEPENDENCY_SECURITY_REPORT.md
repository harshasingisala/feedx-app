# FEEDX Project Sentinel — Software Supply Chain & Dependency Security Report

**Audit Date:** 2026-12-09  
**Source:** `package.json`, `package-lock.json`, `npm audit --json`  
**SBOM:** `docs/feedx-sentinel/security/SBOM.cdx.json` (**939** npm components, CycloneDX 1.5)

## 1. Vulnerability Summary (`npm audit`)
| Severity | Count | Runtime Reachability Assessment |
|---|---:|---|
| **Critical** | 2 | `cross-spawn`, `shell-quote` — **Dev/Build CLI only** (Expo CLI / Metro); not shipped in mobile runtime bundle. |
| **High** | 9 | 6 dev/build-time (`@xmldom/xmldom`, `brace-expansion`, `browserslist`, `js-yaml`, `ws`); 3 runtime-reachable (`@react-navigation/core` -> `query-string` -> `decode-uri-component`, `zod` — DoS on malformed input). |
| **Moderate** | 12 | Transitive build/runtime advisories; none known to expose credentials. |
| **Low** | 1 | Minor advisory. |
| **Total** | **24** | — |

## 2. Recommendations (No Unverified Blind Upgrades)
1. Do **not** run `npm audit fix --force` (which would break Expo SDK 58 / React Native 0.88 dependency pins).
2. Test `npm audit fix` (non-breaking semver updates for `decode-uri-component`, `zod`, `cross-spawn`, `shell-quote`, `ws`) in an isolated branch and verify with `npx tsc --noEmit` + Android build before merging.
3. Add `npm audit --audit-level=high` and CycloneDX SBOM generation to CI/CD.
