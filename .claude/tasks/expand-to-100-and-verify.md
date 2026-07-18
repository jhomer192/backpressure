# Expand to 100 problems, improve rubrics, test all, polish README

## Requests (Jack, 2026-07-16, mid-turn)
1. Test all 50 problems and improve all their rubrics.
2. Make 50 more (→ 100 total).
3. Update README so a stranger can install easily.

## Plan
### A. Improve the 46 new rubrics (parallel review subagents)
- Gold standard: `lib/problems/url-shortener.ts` (calibrated) + discipline in `_template.ts`.
- Each agent owns a disjoint set of existing files; edits in place.
- Fix: criteria that name components → rewrite as properties; vague/unmeasurable
  criteria → sharpen; thin reference architectures / seniorAdditions / followUps → enrich.
- Constraint: weights still sum to 100, ≥2 dims, keep ids/keys stable.

### B. Author 50 new problems (parallel authoring subagents)
Roster (distinct from existing 50):
reddit, tiktok, spotify, twitch-chat, quora, whatsapp-e2e, stories-ephemeral,
auction-system, crypto-exchange, fraud-detection, subscription-billing,
inventory-management, shipping-tracking, gift-card-system, api-gateway,
service-discovery, distributed-tracing, log-aggregation, feature-flags,
ab-testing, webhook-delivery, pub-sub-system, id-generator, consensus-service,
secrets-manager, data-warehouse, etl-pipeline, change-data-capture, vector-search,
content-moderation, spam-filter, translation-service, image-search, captcha-service,
otp-service, password-manager, dns-service, cloud-gaming, screen-sharing,
fleet-management, flight-booking, weather-service, url-unfurl, qr-code-service,
backup-system, safe-browsing, matchmaking, multiplayer-game-server, e-signature,
job-board
- One file per problem against `_template.ts`; do NOT touch index.ts (Claude wires barrel).
- Property-based criteria, weights=100, 4 dims.

### C. Wire + validate
- Update `lib/problems/index.ts` barrel (grouped), `docs/PROBLEMS.md` roster.
- `npm run check-content` → 0 errors/0 warnings; `tsc`, `eslint`, `next build`.

### D. Test them all (`scripts/smoke-all.ts`)
- For each problem: build a fixed representative submission, run the REAL grader
  (Sonnet via provider), assert valid structured verdict + score in [0,100] +
  non-empty rationale. Limited concurrency + sequential retry (Agent SDK structured
  output is flaky under concurrency). Honest: proves pipeline+shape per problem,
  not rubric calibration.

### E. README
- Dead-simple install for a stranger (prereqs, `claude login`, clone, install, run).

## Commit discipline
Solo repo → straight to main, verbose messages, NO AI attribution.
