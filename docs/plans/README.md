# Didactiq — LMS Architectural Remediation & Implementation Plans

Welcome to the modular implementation planning and execution directory for **Didactiq LMS**. 

Following the historical LMS-only decoupling milestone (tag `ui/lms-only-development`), this directory divides all LMS remediation bugs, schema discrepancies, unpersisted forms, and architectural gaps into discrete, reviewable engineering plans and tracks their live implementation progress. *(For subsequent Lean Dual-Engine Knowledge Store architecture and backend AI reactivation on `ai/enable-backend-ai-services`, see [`../knowledge_store/README.md`](../knowledge_store/README.md).)*

---

## 📊 Live Remediation Progress Dashboard

| Metric | Current Status |
| :--- | :--- |
| **Total Plans** | **22 Plans** (18 core + 3 checkpoints + 1 deferred Knowledge Store plan) |
| **Plans Completed** | **21 / 22** (`95.5%`) |
| **Plans Deferred** | **1 / 22** (`4.5%`) — *Plan 13.5 Knowledge Store Implementation* |
| **Plans In Progress** | **0 / 22** (`0%`) |
| **Plans Planned / Incomplete** | **0 / 22** (`0%`) |
| **Current Execution Target** | **Plan 13.5 deferred pending live AI wiring** |
| **Historical Milestone Snapshot** | Phases 0–9 LMS core complete; Plan 13.5 deferred after Nov 2026 backend/schema groundwork; Plan 14 Docker removal & config overhaul complete; Plan 15 provider-agnostic LLM gateway complete. |

---

## Plan Directory & Execution Dependency Graph

The remediation is organized into independent yet logically sequenced plan files:

```mermaid
flowchart TD
    subgraph Day 0: Observability & Developer Tooling
        P00["00: Full-Stack Logging, Tooling & Mock Data Purge<br/>(FE/BE loggers, _verify_enum_tooltips.py, purge mockChat.ts)"]
        P001["00.1: Client-Side Institute & Geographic Search<br/>(Cached directory & cascading State/District/City)"]
    end

    subgraph Foundation: Schema & Runtime Integrity
        P01["01: Database Schema Alignment<br/>(Portfolio columns, content_type 'Text' & migration)"]
        P02["02: Universal Enum Safety & UI Mapping<br/>(Dynamic dropdowns & pedagogical tooltips)"]
        P03["03: Class Archiving Lifecycle<br/>(isArchived property consistency)"]
    end

    subgraph Core Teacher Suite Persistence
        P04["04: Teacher Profile & Preferences<br/>(auth.users.user_metadata binding)"]
        P05["05: Student Roster & Portfolio<br/>(Full contact & custom field persistence)"]
        P06["06: Submissions Preview & Classroom Polish<br/>(Native 'Text' & text:// preview, institute edit)"]
    end

    subgraph Architecture: Student Experience
        P07["07: Student Portal & Self-Submission<br/>(Role routing & student views)"]
    end

    subgraph Future Enhancements
        P08["08: Extended LMS Modules<br/>(Announcements & Academic Calendar)"]
        P085["08.5: Universal Notifications Engine<br/>(Resend Batch & Bounce Alerts)"]
    end

    subgraph Phase 5: Containerization & Infrastructure Observability
        P09["09: Docker Containerization & Infrastructure Observability<br/>(Logger path fix, volume bind mounts, X-Request-ID proxying)"]
    end

    subgraph Phase 6: Granular Revalidation & Optimistic Roster
        P10["10: Multi-Component TTL & Granular Revalidation<br/>(Component stale list RPC)"]
        P11["11: Optimistic Student Roster & Background Invites<br/>(Instant card insert, loading animation overlay, non-blocking)"]
        P12["12: Frontend-Wide Optimistic Mutations & Blocking Progress<br/>(Attendance, Announcements, Grading, Archive/Rename & Upload Progress)"]
    end

    subgraph Phase 8: Concurrency & DevOps Optimization
        P13["13: Two-Tier Concurrent Pipeline & Guarded Edge Deployments<br/>(Parallel db_setup, deployed.json manifest, remote drift guardrails)"]
        P135["13.5: Knowledge Store Implementation (DEFERRED)<br/>(Tree index, ontology graph, evaluator, dual-engine RAG)"]
    end

    subgraph Phase 10: System Configuration Overhaul
        P14["14: System Overhaul — Remove Docker & Config SSOT<br/>(Concurrent dev, root .env, Pydantic Settings, CI/CD & CORS)"]
        P15["15: Provider-Agnostic LLM Gateway<br/>(LLM_* config, conditional OpenRouter headers, Edge deploy)"]
    end

    P00 -.-> P01
    P00 -.-> P02
    P00 -.-> P03
    P00 -.-> P09
    P001 -.-> P06
    P01 --> P05
    P01 --> P02
    P01 --> P06
    P03 --> P06
    P04 --> P06
    P04 -.-> P07
    P05 --> P07
    P05 --> P11
    P06 --> P07
    P07 --> P08
    P08 --> P085
    P085 -.-> P09
    P09 -.-> P10
    P10 -.-> P11
    P11 --> P12
    P09 -.-> P13
    P00 -.-> P13
    P13 -.-> P135
    P13 --> P14
    P09 -.-> P14
    P14 -.-> P135
    P14 --> P15
```

---

## Master Implementation & Progress Tracker

| Plan File | Scope & Title | Phase | Priority | Status | Progress | Verification Status | Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| [**`00-enum-tooltip-audit-tooling.md`**](./00-enum-tooltip-audit-tooling.md) | Developer Tooling, Enum Verification, Full-Stack Logging & Mock Data Purge | Phase 0 | `TOOLING` | 🟢 **COMPLETED** | `5/5` (`100%`) | 🟢 Verified | Foundation: establishes `./logs/` streaming, Vite HMR, and `mockChat.ts` purge. |
| [**`00.1-client-side-institute-geographic-search.md`**](./00.1-client-side-institute-geographic-search.md) | Client-Side Institute & Cascading Geographic Search | Phase 0 | `UX/PERF` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Replaces 5 round-trip RPCs with client cache & 780-district static hierarchy. |
| [**`01-database-schema-alignment.md`**](./01-database-schema-alignment.md) | Database Schema Alignment, Portfolio Migration & `content_type` `'Text'` | Phase 1 | `CRITICAL` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Adds portfolio columns to `class_students`, adds `'Text'` to enum, relaxes validator. |
| [**`02-instruction-type-enum-safety.md`**](./02-instruction-type-enum-safety.md) | Universal Database Enum Safety & Dynamic UI Mapping | Phase 1 | `CRITICAL` | 🟢 **COMPLETED** | `3/3` (`100%`) | 🟢 Verified | Dynamic `Constants.public.Enums` dropdowns, multiselects, and `enumTooltips.ts`. |
| [**`02.x-checkpoint-1.md`**](./02.x-checkpoint-1.md) | Post-Implementation Verification Report (Plans 00–02) | Phase 1 | `AUDIT` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | All automated and manual checks passed (2026-09-15). |
| [**`03-class-archiving-lifecycle.md`**](./03-class-archiving-lifecycle.md) | Class Archiving Lifecycle & State Standardization | Phase 2 | `HIGH` | 🟢 **COMPLETED** | `3/3` (`100%`) | 🟢 Verified | Standardizes `isArchived` (client) and `is_archived` (database) across hooks and sidebar. |
| [**`04-teacher-profile-preferences.md`**](./04-teacher-profile-preferences.md) | Teacher Profile & Teaching Preferences Persistence | Phase 2 | `LOW` | 🟢 **COMPLETED** | `3/3` (`100%`) | 🟢 Verified | Binds settings modals to `user_metadata` and configurable `lateAttendanceWeight`. |
| [**`05-student-roster-portfolio-persistence.md`**](./05-student-roster-portfolio-persistence.md) | Student Roster & Portfolio Persistence | Phase 2 | `CRITICAL` | 🟢 **COMPLETED** | `3/3` (`100%`) | 🟢 Verified | Full CRUD for contact, parent, and accommodation fields in `studentService.ts`. |
| [**`06-submissions-materials-preview.md`**](./06-submissions-materials-preview.md) | Submission Previews, Native 'Text' Uploads, Edit Mode Polish & State Hygiene | Phase 2 | `MEDIUM` | 🟢 **COMPLETED** | `3/3` (`100%`) | 🟢 Verified | Polymorphic preview reader, native text turn-in, institute edit mode, report card state. |
| [**`06.x-checkpoint-2.md`**](./06.x-checkpoint-2.md) | Post-Implementation Verification Report (Plans 03–06) | Phase 2 | `AUDIT` | 🟢 **COMPLETED** | `3/3` (`100%`) | 🟢 Verified | Phase 2 checkpoint passed (2026-09-16). |
| [**`07-student-portal-architecture.md`**](./07-student-portal-architecture.md) | Dedicated Student Portal, Student RLS Overhaul & Role-Based Routing | Phase 3 | `ARCHITECTURAL` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Student RLS overhaul, role router in `App.tsx`, `StudentApp.tsx`, self-turn-in modal. |
| [**`08-extended-lms-modules.md`**](./08-extended-lms-modules.md) | Extended LMS Modules: Announcements & Academic Calendar | Phase 4 | `FUTURE` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Class announcements schema & UI feed; interactive calendar aggregating `due_at`. |
| [**`08.5-classroom-notifications-resend.md`**](./08.5-classroom-notifications-resend.md) | Universal Classroom Notifications, Resend Delivery Engine & Bounce Tracking | Phase 4 | `FUTURE` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Multi-event Resend batch engine, `public.notification_logs`, bounce alerts to teacher. |
| [**`08.x-checkpoint-3.md`**](./08.x-checkpoint-3.md) | Post-Implementation Verification Report (Final Checkpoint) | Phase 4 | `AUDIT` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Final remediation checkpoint passed (2026-09-16). |
| [**`09-docker-containerization-observability.md`**](./09-docker-containerization-observability.md) | Docker Containerization, Logger Alignment & Infrastructure Observability | Phase 5 | `CRITICAL` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Historical; superseded by Plan 14 (Docker scaffolding removed). |
| [**`10-local-storage-ttl-revalidation.md`**](./10-local-storage-ttl-revalidation.md) | Multi-Component TTL & Granular Database Revalidation Engine | Phase 6 | `HIGH` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Decouples TTL & modified_at, granular component stale list RPC, student role support. |
| [**`11-optimistic-student-invite.md`**](./11-optimistic-student-invite.md) | Optimistic Student Roster Enrolment & Background Invitation Flow | Phase 7 | `HIGH` | 🟢 **COMPLETED** | `3/3` (`100%`) | 🟢 Verified | Instant roster card injection, loading animation overlay, non-blocking background promise. |
| [**`12-optimistic-mutations-and-blocking-progress.md`**](./12-optimistic-mutations-and-blocking-progress.md) | Frontend-Wide Optimistic Mutations & Blocking Progress Indicators | Phase 7 | `HIGH` | 🟢 **COMPLETED** | `3/3` (`100%`) | 🟢 Verified | Optimistic attendance, announcements, rubric grading, class ops & blocking upload/auth progress bars. |
| [**`13-concurrent-pipeline-guarded-edge-deployments.md`**](./13-concurrent-pipeline-guarded-edge-deployments.md) | Two-Tier Concurrent Pipeline & Guarded Edge Functions Deployment | Phase 8 | `DEVOPS/PERF` | 🟢 **COMPLETED** | `4/4` (`100%`) | 🟢 Verified | Two-tier concurrent db_setup (21s), deployed.json manifest tracking, remote drift guardrails. |
| [**`13.5-knowledge-store-implementation.md`**](./13.5-knowledge-store-implementation.md) | Knowledge Store Implementation & Verification (relocated from `docs/knowledge_store/`) | Phase 8 | `AI/RAG` | ⚫ **DEFERRED** | `17/23` (`73.9%`) | ⚫ Deferred | Created 2026-11-07; deferred pending Plan 14 & live AI wiring. |
| [**`14-system-overhaul-remove-docker.md`**](./14-system-overhaul-remove-docker.md) | System Configuration Overhaul (Remove Docker, Root `.env` SSOT, CI/CD & CORS) | Phase 10 | `INFRA` | 🟢 **COMPLETED** | `9/9` (`100%`) | 🟢 Verified | Phases 1–6 and all follow-ups complete; 11 Edge Functions synced via `--use-api`. |
| [**`15-provider-agnostic-llm-gateway.md`**](./15-provider-agnostic-llm-gateway.md) | Provider-Agnostic LLM Gateway (Backend & Edge Functions) | Phase 10 | `AI/INFRA` | 🟢 **COMPLETED** | `8/8` (`100%`) | 🟢 Verified | `LLM_*` config with `OPENROUTER_*` fallbacks; 11 Edge Functions deployed via `--use-api`. |

---

## Phase-by-Phase Execution Milestones

### Phase 0: Developer Tooling, Observability & Data Performance
- [x] **Plan 00**: Implement `scripts/_verify_enum_tooltips.py`, `frontend/src/lib/logger.ts`, `backend/src/lib/logger.py`, and delete `mockChat.ts`.
- [x] **Plan 00.1**: Implement `frontend/src/data/geography.ts` and `frontend/src/services/instituteService.ts`.

### Phase 1: Database Schema & Enum Runtime Integrity
- [x] **Plan 01**: Apply schema migration for portfolio columns, `content_type` `'Text'`, and regenerate types via `_generate_types.py`.
- [x] **Plan 02**: Eliminate hardcoded enum literals in `ClassDetails.tsx` and create `frontend/src/utils/enumTooltips.ts`.

### Phase 2: Core Teacher Suite Lifecycle & Portfolio Persistence
- [x] **Plan 03**: Align `isArchived` across `useClassOperations.ts`, `classService.ts`, and `Sidebar.tsx`.
- [x] **Plan 04**: Connect `AccountModals.tsx` to `AuthContext.updateUserMetadata` and wire late attendance weight.
- [x] **Plan 05**: Enable full portfolio CRUD in `studentService.ts` and unblock persistence gate in `StudentRegister.tsx`.
- [x] **Plan 06**: Implement polymorphic previews in `MaterialPreviewModal.tsx`, institute edit mode, and calculation fixes.

### Phase 3: Dedicated Student Experience & Role-Based Routing
- [x] **Plan 07**: Overhaul PostgreSQL RLS for enrolled students, implement `App.tsx` role routing, `StudentApp.tsx`, and `StudentTurnInModal.tsx`.

### Phase 4: Extended LMS Modules & Universal Notifications
- [x] **Plan 08**: Implement `public.announcements` schema, teacher composer, student notice feed, and `CalendarView.tsx`.
- [x] **Plan 08.5**: Implement `public.notification_logs`, Resend batch Edge Functions (`notify-announcement`, `notify-material`, `notify-submission`), and `resend-webhook` bounce alert handler.

### Phase 5: Containerization & Infrastructure Observability
- [x] **Plan 09**: Implement dynamic logs path in `backend/src/lib/logger.py` & `frontend/vite.config.ts`, pre-allocate `/app/logs` in Dockerfiles, bind `./logs` in compose dev configuration, inject `X-Request-ID` in Nginx, and update `.env.example`.

### Phase 6: Client Persistence & Database Synchronization
- [x] **Plan 10**: Robust Local Storage TTL & Conditional Database Revalidation Engine (`updated_at` triggers on relevant tables, `get_workspace_last_modified` RPC, TTL/modified_at separation in client cache, and lifecycle revalidation on reload/network recovery).

### Phase 7: Optimistic Roster & Universal Mutations
- [x] **Plan 11**: Optimistic Student Roster Enrolment & Background Invitation Flow (instant card insert, non-blocking invitation dispatch, visual pending badges).
- [x] **Plan 12**: Frontend-Wide Optimistic Mutations & Blocking Progress Indicators (optimistic attendance, rubric grading, class operations, announcements, and blocking upload/auth progress bars).

### Phase 8: Concurrency, DevOps & Deferred AI Implementation
- [x] **Plan 13**: Two-Tier Concurrent Pipeline & Guarded Edge Functions Deployment (parallelized post-migration workers in `db_setup.py`, tracked manifest `deployed.json`, out-of-band remote drift protection, and bounded function deployment concurrency).
- [ ] **Plan 13.5 (⚫ Deferred)**: Knowledge Store Implementation & Verification ([`13.5-knowledge-store-implementation.md`](./13.5-knowledge-store-implementation.md)). Phases 1–4 SQL schema and backend services implemented; CD release, DB triggers, frontend AI wiring, and SSE streaming deferred.

### Phase 9: Comprehensive End-to-End System Verification
- [x] **E2E Testing Matrix**: Persistent local E2E verification matrix ([`../tests/plan-e2e-testing.md`](../tests/plan-e2e-testing.md)). Full verification of multi-role authentication, class lifecycle, roster, materials, submissions, manual grading, attendance, template creation, calendar sync, and audit logs.

### Phase 10: System Configuration Overhaul
- [x] **Plan 14**: Remove Docker scaffolding, align local ports (`:3000`/`:3001`) with `make dev` (`pnpx concurrently`), prune redundant scripts/`Makefile` targets, consolidate root `.env` with `backend/src/lib/config.py`, trim `supabase/config.toml`, harden CI/CD & CORS, align docs, delete duplicate `.env` files, patch remaining `8000`→`3001` fallbacks, and reconcile all 11 Edge Functions via `--use-api`.
- [x] **Plan 15**: Decouple backend (`config.py`, `llm.py`, services/router) and Edge Functions (`documentExtractor.ts` + 3 callers) from hardcoded OpenRouter config into provider-agnostic `LLM_*` settings with `OPENROUTER_*` fallbacks, conditional OpenRouter headers, updated templates/micro-docs, and deployed all 11 Edge Functions.

---

## Status Legend & Tracking Conventions

- 🔴 **INCOMPLETE / PLANNED**: Design drafted or approved, awaiting execution.
- 🟡 **IN PROGRESS**: Code changes actively being implemented or verified.
- ⚫ **DEFERRED**: Left off intentionally to be returned to after other tasks are completed.
- 🟢 **COMPLETED**: Implemented, verified, and documented in `docs/systems/` where cross-cutting architecture or schemas changed.

---

## Revision & Review Workflow

1. Each plan can be inspected, debated, and revised individually.
2. Once a plan is marked `Approved`, its code modifications can be executed and verified with zero side-effects on adjacent plans.
3. Every step adheres strictly to the repository's universal rules in [`../../AGENTS.md`](../../AGENTS.md):
   - Zero modifications to generated `db.ts` or `db.py`.
   - Simplification and elimination of redundant tables or states.
   - Build and lint verification (`make lint-frontend && make build-frontend`, `make lint-backend`) before marking any step complete.
   - Macro-documentation maintenance (`docs/systems/`) only when altering cross-cutting architecture, schemas, or end-to-end workflows.
