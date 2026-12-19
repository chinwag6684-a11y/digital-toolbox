# DigitalBox project instructions

These instructions apply to all work in this repository. Keep this file concise; update it when durable project rules change.

## Work efficiently

- First inspect `git status --short`. Preserve existing user changes and untracked files; never overwrite or clean them up unless explicitly asked.
- Read only the files needed for the task. Start with the relevant source/docs, then consult `DECISION_LOG.md` and `docs/ROADMAP.md` when a task touches product behavior, architecture, scope, or sequencing. Do not reread the full audit for unrelated UI or maintenance work.
- Before editing, state the concrete goal and identify the smallest safe change. Avoid broad rewrites, speculative abstractions, duplicate documentation, and repeating information already maintained elsewhere.
- Prefer existing project patterns and dependencies. Do not add dependencies, migrations, or new systems without a clear requirement.
- Do not run tests, builds, linters, or other verification commands unless the user asks. If asked, run the narrowest relevant checks and report the exact result.
- Do not commit, deploy, publish, contact others, or modify external services unless explicitly requested.
- Give concise progress updates for substantial tasks. At the end, summarize files changed, behavior, verification, and any remaining blocker.

## Project source of truth

- This repository is the DigitalBox React 19 + TypeScript + Vite application. **Express + MySQL is the chosen backend for production** (D-29 LOCKED MySQL only; Supabase overridden and archived); do not propose replacing it with Supabase without an explicit decision.
- `docs/DECISION_LOG.md` is the canonical record of locked and open product decisions. The root `DECISION_LOG.md` is a historical archive and explicitly points to `docs/`; consult it only when legacy mapping is relevant. If decision sources conflict, report the conflict and do not silently choose.
- `docs/ROADMAP.md` is the sequencing reference. `docs/DIGITALBOX_BACKEND_AUDIT.md`, `docs/PHASE_1_BACKEND_DESIGN.md`, and `docs/SUPABASE_SETUP_AND_VERIFICATION.md` describe the current backend assessment and plans. Treat plans as proposals, not authorization to implement.
- Preserve existing Ebook, Undangan & Desain, Website, and slug behavior unless the user explicitly asks to change it.
- `docs/BUSINESS_OVERVIEW.md` may be untracked. Preserve it and all other pre-existing user changes.

## Backend gates and locked decisions

- The backend audit found migrations `0001–0008` and `create-inquiry` written for Supabase but not verified against a real project. These are **arsip**; backend produksi adalah Express + MySQL via `server/src/`. MSW demo mode remains the active path until Express + MySQL host is configured.
- Do not create/link a Supabase project, handle Supabase credentials, apply Supabase migrations, deploy Supabase functions, or claim the real backend works unless the user explicitly requests that action and the required project access is available. Never ask the user to paste secrets into chat; use local secret handling instructions.
- Do not start Phase 1 implementation or create migration `0009+` until the Gerbang 0 prerequisites and schema-affecting owner decisions are satisfied. If the user asks for implementation before then, explain the specific blocker and complete any independent, safe preparation.
- Preserve locked decisions unless the owner explicitly supersedes them: D-08 Admin-only MVP, D-27 manual full payment without DP, D-28 separate order/payment/fulfillment/shipping/request statuses, and D-29 MySQL (production backend).
- Keep unresolved choices unresolved. In particular, do not silently decide K1/K3/K4/K5/K7 or convert recommendations into policy. Separate repository facts, technical recommendations, and owner decisions.
- Keep Phase 2+ concerns (orders, payments, storage, notifications, vendors/shipping, AI, subscriptions) out of Phase 1 implementation unless explicitly authorized.

## Implementation and documentation

- Make the smallest change that fully satisfies the request. Follow existing TypeScript, React, SQL, accessibility, and UI conventions in the repo.
- For schema work, inspect existing migrations and setup instructions first; preserve migration ordering, foreign keys, constraints, indexes, and RLS patterns. Never edit an already-applied migration to change deployed behavior; use a new forward migration when authorized.
- `server/src/schema.sql` is the full MySQL schema (new database). Migration `0009` adds payment_proofs + offer columns for **existing** databases only. Migration `0010` adds `order_details` and applies to both new and existing databases. Do not run `0009` against a fresh `schema.sql` database (columns already present).
- For docs-only requests, do not change code. For code requests, update docs only when needed to keep user-facing instructions or contracts accurate.
- Do not claim a feature, test, migration, security property, or deployment is complete unless it was actually verified. State when verification was not requested or could not be performed.
