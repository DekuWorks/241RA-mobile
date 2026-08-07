# App Store Connect — status

App: **241 Runners** (`org.runners241.app`) · ASC App ID: **6752970863**  
Version: **1.0.1** · Attached build: **169** · State: **WAITING_FOR_REVIEW**  
Review submission: `1bb2d8c0-a31c-4444-bae6-f3cf831070eb` (submitted 2026-08-07)

Demo login (App Review only): `dekuworks1@gmail.com` / `marcus2025`  
API host: `https://two41runners-api.onrender.com`

---

## Rejection that this cycle fixed (Aug 6, 2026 — build 166)

Reviewed on **iPad Air 11-inch (M3) / iPadOS 26.6**.

1. **Guideline 2.1 — ATT**  
   Binary included App Tracking Transparency, but the prompt never appeared. Apple asked for a recording *or* to stop claiming tracking.

2. **Guideline 2.1 — Information Needed**  
   Apple asked where missing-person data is sourced, how credibility is checked, and whether there is a law-enforcement partnership.

---

## What we shipped in build 169

| Item | Status |
|---|---|
| Remove ATT (`expo-tracking-transparency`, plugin, `NSUserTrackingUsageDescription`, CocoaPod) | ✅ |
| App Privacy / `NSPrivacyTracking` = false (no tracking declared) | ✅ |
| Resolution Center reply (ATT + data answers) | ✅ posted |
| App Review notes updated for build 169 | ✅ |
| New black App Store icon (opaque RGB 1024, no alpha) | ✅ in binary assets |
| EAS production build **1.0.1 (169)** | ✅ |
| Build attached + submitted for review | ✅ **WAITING_FOR_REVIEW** |

Prior rejection submission `e33b7093-…` was cancelled/completed; new submission `1bb2d8c0-…` is live.

Sources:
- `store-assets/APP_REVIEW_REPLY.txt`
- `store-assets/APP_REVIEW_INFORMATION.txt`
- Build: https://expo.dev/accounts/241-runners-awareness/projects/241runners/builds/e23e7d75-ff5f-4b57-a6da-0644253c546a

---

## Your remaining steps (optional / monitoring)

Nothing required to get back into review — already submitted.

Optional checks in ASC UI:
1. [App Store Connect → 241 Runners → 1.0.1](https://appstoreconnect.apple.com/apps/6752970863) — confirm build **169** and **Waiting for Review**
2. Resolution Center — confirm the Aug 7 reply is visible
3. Apps list header icon may lag until Apple refreshes cache / first approval (version build icon comes from IPA)

Local changes are **not committed** (per request). When ready: commit ATT removal + icon + store-assets updates in `241RA-mobile`.
