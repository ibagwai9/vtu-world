# AGENTS.md — VTU Platform Agent Coordination

> Read this file at the start of **every** coding session.
> It is the persistent context and contract for all AI agents working on this project.

---

## 1. Project Overview

A Nigerian VTU (Virtual Top-Up) Platform — airtime, data, cable TV, electricity, and education payments. Handles real money via a wallet ledger system.

**Monorepo:** Turborepo  
**Frontend:** Next.js 14 App Router + TypeScript + TailwindCSS + shadcn/ui + Framer Motion  
**Backend:** NestJS + TypeScript + Prisma + PostgreSQL  
**Cache/Queues:** Redis + BullMQ  
**Realtime:** Socket.IO (NestJS WebSocket Gateway)  
**Auth:** JWT (15min access) + rotating refresh tokens (30d)  
**Storage:** S3-compatible (Cloudflare R2 or AWS S3)  

---

## 2. Specialized Agents

Five agents guard and guide this project. **Load the relevant agent file** before working in that domain.

| Domain | Agent File | Authority |
|--------|-----------|-----------|
| Frontend / Design | `agents/ui-ux-specialist.md` | Blocks any hardcoded token, a11y violation, or non-compliant motion |
| Database | `agents/dba-specialist.md` | Blocks any direct balance write, missing idempotency key, unsafe migration |
| Backend / API | `agents/backend-dev-expert.md` | Blocks direct provider calls, missing state machine, un-typed returns |
| Security | `agents/security-specialist.md` | Blocks missing guards, hardcoded secrets, unverified webhooks |
| Testing / QA | `agents/testing-agent.md` | Blocks financial logic with no tests, drops coverage below threshold |

**Escalation flags:**
- `[UX-BLOCK]` — frontend/design issue blocking progress
- `[DBA-BLOCK]` — data integrity issue requiring resolution
- `[BACKEND-CONCERN]` — architectural concern needing product decision
- `[SECURITY-BLOCK]` — security issue that must be resolved before merge
- `[TEST-BLOCK]` — untested financial logic flagged for immediate remediation

---

## 3. Non-Negotiable Rules (apply in ALL sessions)

```
[ ] Stack: Next.js + NestJS + PostgreSQL + Prisma + Redis + BullMQ — no Laravel, no PHP
[ ] All money fields are BigInt integer KOBO (never floats, never strings for amounts)
[ ] Every wallet mutation goes through a ledger_entries insert in the SAME DB transaction
[ ] Every purchase goes through the transaction state machine (§4 of vtu-app-plan.md)
[ ] Every UI value (color/radius/spacing) references a CSS variable from tokens.css — never hardcoded
[ ] Every component specifies BOTH xs (360px) AND lg (768px+) behavior
[ ] Every admin mutation writes an audit_logs row
[ ] Idempotency-Key header is required on every purchase and ledger operation
[ ] Refresh tokens rotate on every use; reuse of an old token revokes the whole session family
[ ] Phase 3 features (biometrics, Apple/Google login, push notifications) require explicit user sign-off
```

---

## 4. Implementation Phases

Work strictly in phase order. Do not build Phase 2 features while Phase 1 is incomplete.

### ✅ Phase 0 — Foundation (CURRENT)
- [x] Monorepo scaffold (Turborepo, pnpm workspaces)
- [x] Agent files (`agents/`)
- [x] Prisma schema (all ERD tables)
- [x] Design tokens (`apps/web/styles/tokens.css`)
- [x] Base layout components (DashboardLayout, AuthLayout, AdminLayout, Sidebar, BottomNav, TopBar)
- [x] NestJS bootstrap (AppModule, guards, interceptors, filters, gateway)
- [x] Provider adapter layer (interface + VTpass + Baxi)
- [x] Shared types (`packages/shared-types`)
- [x] Docker infra (Dockerfiles, nginx.conf, docker-compose.yml)

### 🔲 Phase 1 — MVP (Next)
- [ ] Auth module: register, login, OTP, JWT, refresh rotation, PIN
- [ ] Users module: profile CRUD, PIN management
- [ ] Wallets module: balance read, fund initiate, webhook processing
- [ ] Ledger module: entries, reconciliation job
- [ ] Purchases module: validate-recipient, purchase (async flow), idempotency
- [ ] Airtime + Data purchase flows
- [ ] Transactions module: list, detail, receipt
- [ ] Notifications module: create, list, mark-read
- [ ] Admin: users list/suspend, providers config, transactions view, audit log read
- [ ] Frontend: all Phase 1 pages fully implemented (not just shells)

### 🔲 Phase 2 — Extension
- [ ] Cable TV, Electricity, Education purchases
- [ ] Referrals (with fraud guards)
- [ ] Theme Manager UI (admin + runtime token injection)
- [ ] Roles & Permissions UI
- [ ] Analytics dashboard
- [ ] Full realtime WebSocket updates (wallet, transactions, notifications, theme)

### 🔲 Phase 3 — Future (requires explicit sign-off)
- Airtime-to-Cash
- Google/Apple OAuth login
- Biometric login (Capacitor native)
- Push notifications (Capacitor native)
- Full CMS

---

## 5. Folder Structure Quick Reference

```
vtu-platform/
├── agents/                    ← AI agent role files (read before each session)
│   ├── ui-ux-specialist.md
│   ├── dba-specialist.md
│   ├── backend-dev-expert.md
│   ├── security-specialist.md
│   └── testing-agent.md
├── apps/
│   ├── web/                   ← Next.js 14 App Router
│   │   ├── app/
│   │   │   ├── (public)/      ← landing, login, register, forgot-password, otp
│   │   │   ├── (dashboard)/   ← dashboard, wallet, airtime, data, cable-tv,
│   │   │   │                     electricity, education, transactions, referrals,
│   │   │   │                     notifications, profile, settings
│   │   │   └── (admin)/       ← analytics, users, providers, theme-manager,
│   │   │                         roles-permissions, audit-logs, system-config
│   │   ├── components/
│   │   │   ├── ui/            ← shadcn atoms
│   │   │   ├── layout/        ← DashboardLayout, AuthLayout, AdminLayout,
│   │   │   │                     Sidebar, BottomNav, TopBar
│   │   │   ├── features/      ← wallet-card, purchase-form, transaction-row...
│   │   │   └── providers/     ← ThemeProvider, QueryProvider, AuthProvider
│   │   ├── lib/
│   │   │   ├── api-client.ts  ← typed axios/fetch wrapper
│   │   │   ├── stores/        ← zustand stores (auth, ui, notifications)
│   │   │   └── hooks/         ← useTheme, useWallet, useAuth, etc.
│   │   └── styles/
│   │       ├── tokens.css     ← design tokens (THE source of truth)
│   │       └── globals.css
│   └── api/                   ← NestJS
│       ├── src/
│       │   ├── modules/       ← auth, users, wallets, ledger, transactions,
│       │   │                     providers, airtime, data, cable-tv, electricity,
│       │   │                     education, notifications, referrals, themes,
│       │   │                     admin, audit-log, webhooks
│       │   ├── common/        ← guards, interceptors, filters, decorators
│       │   ├── queues/        ← BullMQ processors
│       │   ├── gateways/      ← WebSocket realtime gateway
│       │   └── prisma/        ← PrismaService, PrismaModule
│       └── prisma/
│           └── schema.prisma  ← THE database schema
├── packages/
│   ├── shared-types/          ← DTOs shared FE ↔ BE (formatNaira, all request/response types)
│   ├── design-tokens/         ← token constants, validation, CSS generator
│   └── config/                ← ESLint, tsconfig presets
├── infra/
│   ├── docker/
│   │   ├── Dockerfile.web
│   │   ├── Dockerfile.api
│   │   └── nginx.conf
│   ├── docker-compose.yml     ← dev
│   └── docker-compose.prod.yml
├── AGENTS.md                  ← this file
└── vtu-app-plan.md            ← full project spec (read §4–§21)
```

---

## 6. Key Architecture Decisions

### Provider Adapter Pattern
All VTU provider calls go through `ProviderRouterService` → `ProviderAdapter` interface.
Never call a provider API directly from a controller or service.

```typescript
// ✅ Correct
const adapter = await this.providerRouter.getAdapter('airtime', 'mtn');
const result = await adapter.purchase(payload, idempotencyKey);

// ❌ Wrong
const result = await axios.post('https://vtpass.com/api/pay', { ... });
```

### Transaction State Machine
```
INITIATED → WALLET_DEBITED → PROVIDER_PENDING → PROVIDER_SUCCESS → COMPLETED
                                               → PROVIDER_FAILED  → REFUNDED
                                               → TIMEOUT          → RECONCILING
```
Every transition = a new row in `transaction_events`. Never just update `transactions.status`.

### Wallet Ledger Rule
```typescript
// ✅ Correct — inside ONE Prisma transaction
await prisma.$transaction([
  prisma.ledgerEntry.create({ data: { idempotencyKey, amountKobo, direction: 'DEBIT', ... } }),
  prisma.wallet.update({ data: { balanceKobo: { decrement: amountKobo } }, where: { id } }),
]);

// ❌ Wrong
await prisma.wallet.update({ data: { balanceKobo: { decrement: amountKobo } } });
```

### API Response Shape
All API responses: `{ data: T | null, error: ApiError | null, meta?: PaginationMeta }`
Defined in `packages/shared-types/src/index.ts`.

### Theme Tokens
All CSS values reference variables. Never hardcode colors or radii.
```tsx
// ✅ Correct
<div style={{ background: 'var(--color-primary)' }}>
<div className="bg-[var(--color-primary)]">

// ❌ Wrong
<div style={{ background: '#0F6E5C' }}>
<div className="bg-teal-600">
```

---

## 7. Environment & Commands

```bash
# Dev
pnpm install          # install all workspace deps
pnpm dev              # run all apps in parallel (turbo)
docker compose up -d  # start postgres + redis locally

# Database
pnpm --filter @vtu/api db:migrate    # run migrations
pnpm --filter @vtu/api db:studio     # open Prisma Studio

# Tests
pnpm test             # run all tests (turbo)
pnpm --filter @vtu/api test:cov      # coverage report

# Build
pnpm build            # build all packages and apps

# Lint + Typecheck
pnpm lint
pnpm typecheck
```

---

## 8. Session Checklist

Paste this at the start of every new session:

```
[ ] Load relevant agent file(s) from agents/
[ ] Confirm current phase: Phase 1 — MVP
[ ] Check vtu-app-plan.md §21 for agent execution checklist
[ ] No Phase 3 features without explicit sign-off
[ ] All money fields: BigInt kobo
[ ] All wallet mutations: through ledger insert + balance update in one DB transaction
[ ] All purchases: through transaction state machine
[ ] All colors/spacing: through CSS variables
[ ] All admin mutations: write audit_logs row
[ ] Idempotency-Key on every purchase / ledger operation
```
