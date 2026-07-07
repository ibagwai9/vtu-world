# Nigerian VTU Platform — Implementation Framework

> Version 1.0 · For use as a project brief with a CLI-based coding agent (e.g. Claude Code, Cursor CLI, Aider)

---

## 0. How To Use This File

Feed this file to your CLI agent as the persistent project context (e.g. `CLAUDE.md`, `AGENTS.md`, or pass it as `-f framework.md`). It is structured so an agent can work through it **top to bottom, phase by phase**, without needing the original unstructured prompt.

Recommended workflow with a CLI agent:

1. Point the agent at this file and say: *"Read this framework. Confirm the tech stack in §2, then scaffold the folder structure in §5 exactly as specified. Do not write feature code yet."*
2. Once scaffolding is confirmed, work top-to-bottom through §20 (Implementation Phases), one phase per session/commit.
3. Treat every `## Deliverable` section as a spec the agent must satisfy before moving to the next phase — this mirrors the "design before code" intent of the original brief.
4. Re-paste §21 (Agent Execution Checklist) at the start of each new session to re-anchor context.

---

## 1. Critique of the Original Directive

The original prompt (preserved in spirit throughout this document) is unusually thorough for a single prompt, but it has real weaknesses as an *instruction set for an agent to execute*. Flagging these up front so you know what's been changed and why:

**1. Mixed backend stack ("Laravel or NestJS") is a contradiction, not a choice.** An agent given an "or" will either pick arbitrarily per file or stall asking for clarification. Laravel (PHP) and NestJS (TypeScript) imply different ORMs, different auth libraries, different deployment images, different folder conventions — you cannot design one architecture that serves both. **Fix: this framework commits to NestJS.** Rationale in §2.

**2. 20 "deliverables" with no dependency order.** The original lists them as a flat bullet list (diagram, folder structure, ERD, API spec...) with no indication of which depends on which. An agent will either do them in listed order (fine, coincidentally) or in whatever order it feels like. **Fix: §20 gives an explicit phase order with dependencies.**

**3. No acceptance criteria anywhere.** "Premium," "world-class," "beautiful," "no clutter" are not testable. An agent (or a human reviewer) has no way to know when a deliverable is "done." **Fix: each deliverable below ends with concrete, checkable output (a file, a schema, a token list) rather than an adjective.**

**4. Scope is unbounded for a v1.** The page list includes referrals, airtime-to-cash, biometrics, Google/Apple login, push notifications, and a full CMS — all in the *first* build. This guarantees an agent either produces shallow stubs everywhere or burns unlimited time. **Fix: §20 splits this into MVP / Phase 2 / Phase 3, and marks explicitly-future items as out of scope for v1 (the original prompt itself says "future" for some of these — this framework just makes it consistent and enforced).**

**5. "No rebuild required" theme system + CSS variables is under-specified.** Runtime theme switching without rebuilds is a real, solvable constraint (CSS custom properties injected at runtime, stored server-side), but the original doesn't say *how themes persist, who can see draft vs. active themes, or how a bad theme is rolled back*. **Fix: §9 specifies the actual mechanism.**

**6. Security section lists controls but not a threat model.** "Fraud detection hooks" and "device tracking" next to a VTU platform (real money, real telco/utility APIs, chargeback risk) needs a threat model, not a checklist. **Fix: §14 adds the specific abuse cases this platform must defend against (wallet top-up fraud, provider API abuse, PIN brute-force, referral fraud).**

**7. No mention of provider integration reality.** This is a VTU platform — its entire value proposition is reselling airtime/data/electricity/cable from upstream providers (e.g. VTpass, Baxi, Reloadly-style APIs). The original spec never mentions provider abstraction, webhook handling for async provider responses, or reconciliation when a provider charges the platform but the user's purchase fails. **This is the single biggest functional gap** — get this wrong and the whole platform is unreliable. **Fix: §4 and §6 explicitly model a Provider Adapter layer and a transaction state machine.**

**8. Nothing about money handling / ledger integrity.** A wallet-based fintech app needs double-entry-style ledger integrity (no wallet balance should ever be a single mutable integer with no audit trail) and idempotency on funding/spending. **Fix: §6 schema includes a ledger table, not just a** `balance` **column.**

**9. Compliance is absent.** Nigerian fintech-adjacent products normally need to consider CBN guidelines, KYC/BVN-tier limits, and NDPR (Nigeria's data protection regulation) — not legal advice, but an architecture that ignores this will need a rewrite later. **Fix: noted in §14 and §20 as a non-technical dependency to flag to a real compliance/legal reviewer before launch — this framework does not give legal advice and you should get that from a qualified professional.**

**10. No testing or CI strategy tied to the money-moving parts specifically.** "Testing strategy" was one bullet. For a wallet/payments app, provider-integration tests and reconciliation tests matter more than UI snapshot tests. **Fix: §18 prioritizes accordingly.**

Everything below is the corrected, executable version.

---

## 2. Tech Stack Decision (Deliverable: Architecture Diagram, part 1)


| Layer                | Choice                                                                                                                                                    | Why                                                                                                                                                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend             | **Next.js 14+ (App Router), TypeScript, TailwindCSS, shadcn/ui, Framer Motion**                                                                           | Matches original spec; App Router gives server components for fast first paint on mobile networks common in NG.                                                                                                                   |
| Backend              | **NestJS (TypeScript)** — not Laravel                                                                                                                     | One language across the stack (agent context efficiency, shared types/DTOs between FE/BE), first-class WebSocket/queue support (needed for async provider webhooks), mature dependency-injection for swappable provider adapters. |
| Database             | **PostgreSQL**                                                                                                                                            | As specified. Strong support for JSONB (provider payloads), row-level constraints (ledger integrity).                                                                                                                             |
| ORM                  | **Prisma**                                                                                                                                                | Type-safe, migration-friendly, pairs naturally with NestJS + TS.                                                                                                                                                                  |
| Cache/Queues         | **Redis** (cache) + **BullMQ** (job queues, on Redis)                                                                                                     | Provider calls, receipt generation, and reconciliation jobs need queues, not just request/response.                                                                                                                               |
| Auth                 | **JWT (short-lived access) + rotating refresh tokens**, stored in httpOnly cookies on web, secure storage on APK                                          | As specified.                                                                                                                                                                                                                     |
| Storage              | **S3-compatible (e.g. Cloudflare R2 or AWS S3)**                                                                                                          | Receipts, logos, theme assets.                                                                                                                                                                                                    |
| Realtime             | **WebSockets (Socket.IO) via NestJS gateway**                                                                                                             | Wallet balance updates, notification center, transaction status.                                                                                                                                                                  |
| Deployment           | **Docker Compose (staging) → Docker + Nginx reverse proxy (production)**, images pushed to a registry, deployed via CI                                    | As specified.                                                                                                                                                                                                                     |
| Mobile packaging     | **Capacitor wrapping the Next.js PWA build**                                                                                                              | As specified.                                                                                                                                                                                                                     |
| Provider integration | **Adapter pattern** — one interface (`ProviderAdapter`), multiple implementations (VTpass-style, Baxi-style, etc.), selected per-service via admin config | New — closes the biggest gap in the original spec (see §1.7).                                                                                                                                                                     |


### High-Level Architecture Diagram (textual/mermaid)

```mermaid
graph TD
  subgraph Client
    A[Next.js PWA / Capacitor APK]
  end
  subgraph Edge
    B[Nginx Reverse Proxy]
  end
  subgraph App Tier
    C[NestJS API]
    D[NestJS WebSocket Gateway]
    E[BullMQ Workers]
  end
  subgraph Data Tier
    F[(PostgreSQL)]
    G[(Redis)]
    H[(S3-compatible Storage)]
  end
  subgraph External
    I[VTU Provider APIs]
    J[Payment/Funding Gateway]
  end

  A -->|HTTPS| B --> C
  A <-->|WSS| B --> D
  C --> F
  C --> G
  C --> H
  C -->|enqueue| E
  E --> I
  E --> F
  C --> J
  I -->|webhook| B

```



---

## 3. Folder Structure (Deliverable 2)

### Monorepo layout (recommended: Turborepo or Nx)

```
vtu-platform/
├── apps/
│   ├── web/                        # Next.js app (PWA + source for Capacitor)
│   │   ├── app/
│   │   │   ├── (public)/           # landing, login, register, forgot-password, otp
│   │   │   ├── (dashboard)/        # authenticated user shell
│   │   │   │   ├── dashboard/
│   │   │   │   ├── wallet/
│   │   │   │   ├── airtime/
│   │   │   │   ├── data/
│   │   │   │   ├── cable-tv/
│   │   │   │   ├── electricity/
│   │   │   │   ├── education/
│   │   │   │   ├── transactions/
│   │   │   │   ├── referrals/
│   │   │   │   ├── notifications/
│   │   │   │   ├── profile/
│   │   │   │   └── settings/
│   │   │   ├── (admin)/            # role-gated admin shell
│   │   │   │   ├── analytics/
│   │   │   │   ├── users/
│   │   │   │   ├── providers/
│   │   │   │   ├── theme-manager/
│   │   │   │   ├── roles-permissions/
│   │   │   │   ├── audit-logs/
│   │   │   │   └── system-config/
│   │   │   └── layout.tsx
│   │   ├── components/
│   │   │   ├── ui/                 # shadcn primitives (atoms)
│   │   │   ├── layout/             # sidebar, bottom-nav, drawers, shells (molecules)
│   │   │   └── features/           # wallet-card, transaction-row, etc. (organisms)
│   │   ├── lib/
│   │   │   ├── api-client.ts
│   │   │   ├── theme/
│   │   │   ├── stores/             # zustand stores
│   │   │   └── hooks/
│   │   ├── styles/
│   │   │   └── tokens.css          # CSS variable design tokens (§9)
│   │   ├── capacitor.config.ts
│   │   └── public/manifest.json    # PWA manifest
│   │
│   └── api/                        # NestJS app
│       ├── src/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── users/
│       │   │   ├── wallets/
│       │   │   ├── ledger/
│       │   │   ├── transactions/
│       │   │   ├── providers/      # adapter interface + concrete adapters
│       │   │   │   ├── provider.interface.ts
│       │   │   │   ├── adapters/
│       │   │   │   └── provider-router.service.ts
│       │   │   ├── airtime/
│       │   │   ├── data/
│       │   │   ├── cable-tv/
│       │   │   ├── electricity/
│       │   │   ├── education/
│       │   │   ├── notifications/
│       │   │   ├── referrals/
│       │   │   ├── themes/
│       │   │   ├── admin/
│       │   │   ├── audit-log/
│       │   │   └── webhooks/
│       │   ├── common/
│       │   │   ├── guards/         # jwt, roles, rate-limit
│       │   │   ├── interceptors/
│       │   │   ├── filters/
│       │   │   └── decorators/
│       │   ├── queues/             # BullMQ processors
│       │   ├── gateways/           # WebSocket gateway
│       │   └── main.ts
│       └── prisma/
│           ├── schema.prisma
│           └── migrations/
│
├── packages/
│   ├── shared-types/               # DTOs shared FE <-> BE
│   ├── design-tokens/              # generated tokens (JSON -> CSS vars)
│   └── config/                     # eslint, tsconfig, prettier presets
│
├── infra/
│   ├── docker/
│   │   ├── Dockerfile.web
│   │   ├── Dockerfile.api
│   │   └── nginx.conf
│   ├── docker-compose.yml
│   └── docker-compose.prod.yml
│
└── turbo.json

```

---

## 4. Provider Adapter Layer (closes the gap in §1.7)

```
ProviderAdapter (interface)
 ├─ validateRecipient(service, identifier) -> { valid, meta }
 ├─ getPlans(service) -> Plan[]
 ├─ purchase(service, payload, idempotencyKey) -> { providerRef, status: 'pending'|'success'|'failed' }
 └─ handleWebhook(rawPayload) -> normalizedResult

ProviderRouterService
 - reads active provider per service type from admin config (DB, cached in Redis)
 - falls back to secondary provider if primary times out (configurable)

```

**Transaction state machine (every purchase goes through this — this is what prevents "customer charged, no airtime delivered" bugs):**

```
INITIATED → WALLET_DEBITED → PROVIDER_PENDING → { PROVIDER_SUCCESS → COMPLETED }
                                                 { PROVIDER_FAILED  → REFUNDED   }
                                                 { TIMEOUT          → RECONCILING → (resolved by webhook or manual review) }

```

Every state transition is written to an **append-only transaction_events table** (not just updating a status column) so support/finance can reconstruct exactly what happened to any transaction.

---

## 5. Database Schema / ERD (Deliverable 3)

```mermaid
erDiagram
  USERS ||--o{ WALLETS : has
  USERS ||--o{ TRANSACTIONS : makes
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ AUDIT_LOGS : triggers
  USERS ||--o{ REFERRALS : refers
  USERS }o--|| ROLES : assigned
  ROLES ||--o{ PERMISSIONS : grants
  WALLETS ||--o{ LEDGER_ENTRIES : records
  TRANSACTIONS ||--o{ TRANSACTION_EVENTS : logs
  TRANSACTIONS }o--|| PROVIDERS : routed_via
  TRANSACTIONS }o--|| PRODUCTS : purchases
  PROVIDERS ||--o{ PRODUCTS : offers
  THEMES ||--o{ THEME_VERSIONS : has

  USERS {
    uuid id PK
    string phone UK
    string email UK
    string password_hash
    string pin_hash
    string kyc_tier
    timestamp created_at
  }
  WALLETS {
    uuid id PK
    uuid user_id FK
    bigint balance_kobo
    string currency
    timestamp updated_at
  }
  LEDGER_ENTRIES {
    uuid id PK
    uuid wallet_id FK
    bigint amount_kobo
    string direction "credit|debit"
    string reason
    uuid reference_transaction_id
    string idempotency_key UK
    timestamp created_at
  }
  TRANSACTIONS {
    uuid id PK
    uuid user_id FK
    uuid product_id FK
    uuid provider_id FK
    string service_type "airtime|data|cable|electricity|education"
    bigint amount_kobo
    string status
    string provider_reference
    string idempotency_key UK
    timestamp created_at
  }
  TRANSACTION_EVENTS {
    uuid id PK
    uuid transaction_id FK
    string from_status
    string to_status
    jsonb metadata
    timestamp created_at
  }
  PROVIDERS {
    uuid id PK
    string name
    string type
    boolean is_active
    jsonb config
  }
  PRODUCTS {
    uuid id PK
    uuid provider_id FK
    string service_type
    string name
    bigint price_kobo
    boolean is_active
  }
  ROLES {
    uuid id PK
    string name
  }
  PERMISSIONS {
    uuid id PK
    string key
  }
  THEMES {
    uuid id PK
    string name
    boolean is_active
  }
  THEME_VERSIONS {
    uuid id PK
    uuid theme_id FK
    jsonb tokens
    boolean is_draft
    timestamp created_at
  }
  NOTIFICATIONS {
    uuid id PK
    uuid user_id FK
    string title
    string body
    boolean read
    timestamp created_at
  }
  AUDIT_LOGS {
    uuid id PK
    uuid user_id FK
    string action
    jsonb metadata
    timestamp created_at
  }
  REFERRALS {
    uuid id PK
    uuid referrer_id FK
    uuid referred_id FK
    string status
    bigint reward_kobo
  }

```



**Key integrity rules an agent must enforce:**

- `wallets.balance_kobo` is **never** written directly by application code — it is a materialized value recalculated/verified against the sum of `ledger_entries`, or updated only inside the same DB transaction that inserts the corresponding ledger entry.
- All money fields are integers in kobo (never floats).
- `idempotency_key` is unique and required on every ledger entry and transaction — retried requests (e.g. flaky provider callbacks) must never double-charge or double-credit.

---

## 6. API Specification (Deliverable 4)

Base path: `/api/v1`. All responses: `{ data, error, meta }`. Auth via `Authorization: Bearer <token>`.

```
Auth
  POST   /auth/register
  POST   /auth/login
  POST   /auth/otp/request
  POST   /auth/otp/verify
  POST   /auth/refresh
  POST   /auth/logout
  POST   /auth/password/forgot
  POST   /auth/password/reset

Users
  GET    /users/me
  PATCH  /users/me
  POST   /users/me/pin
  PATCH  /users/me/pin

Wallet
  GET    /wallet
  POST   /wallet/fund/initiate
  POST   /wallet/fund/webhook        (payment gateway -> platform)
  GET    /wallet/ledger

Catalog
  GET    /providers
  GET    /products?service_type=

Purchases (airtime, data, cable-tv, electricity, education share this shape)
  POST   /purchases/validate-recipient
  POST   /purchases                  (idempotency-key header required)
  GET    /purchases/:id

Transactions
  GET    /transactions
  GET    /transactions/:id
  GET    /transactions/:id/receipt

Webhooks (provider -> platform, signature-verified)
  POST   /webhooks/providers/:providerId

Notifications
  GET    /notifications
  PATCH  /notifications/:id/read

Referrals
  GET    /referrals
  GET    /referrals/code

Admin — Users
  GET    /admin/users
  PATCH  /admin/users/:id/status

Admin — Providers & Products
  GET/POST/PATCH  /admin/providers
  GET/POST/PATCH  /admin/products

Admin — Themes
  GET    /admin/themes
  POST   /admin/themes
  POST   /admin/themes/:id/versions        (draft a new token set)
  POST   /admin/themes/:id/activate        (atomic swap, no rebuild)

Admin — Roles & Permissions
  GET/POST/PATCH  /admin/roles
  GET/POST/PATCH  /admin/permissions

Admin — Analytics & Audit
  GET    /admin/analytics/overview
  GET    /admin/audit-logs

```

---

## 7. Authentication Flow (Deliverable 5)

```
Register → phone OTP verify → set password + PIN → (optional) enter referral code → session issued
Login → password check → step-up OTP if new device → JWT (15 min) + refresh token (30 days, rotated) issued
Sensitive actions (wallet spend, PIN change, provider payout) → require PIN re-entry, independent of session token
Device tracking → each refresh token bound to a device fingerprint; admin/user can view + revoke active sessions

```

- Access tokens: 15-minute expiry, stateless JWT.
- Refresh tokens: stored hashed in DB, rotated on every use (reuse of an old refresh token revokes the whole session family — standard breach detection).
- PIN: separate from password, hashed (Argon2), rate-limited attempts, lock after N failures with cool-down.

---

## 8. Theme Architecture (Deliverable 6) — "no rebuild" mechanism, explained

1. Design tokens live as rows in `theme_versions.tokens` (JSONB: color, radius, font, logo URL).
2. On app boot, the client fetches the **active** theme's tokens once and writes them as CSS custom properties on `:root` (`--color-primary`, `--radius-button`, etc.) — every Tailwind/shadcn class references these variables, never a hardcoded value.
3. Admin "Theme Manager" edits create a new **draft** `theme_version` — live preview renders it client-side without touching other users.
4. "Activate" flips `is_active` atomically and broadcasts a WebSocket event so already-open sessions pick up the new tokens live, no redeploy, no logout.
5. Previous versions are kept (never deleted) so activation can be rolled back instantly by re-activating an older version.

---

## 9. Design Tokens (Deliverable 8)

```css
:root {
  /* Color — chosen for trust/finance/speed, WCAG AA verified */
  --color-primary: #0F6E5C;      /* deep teal-green: trust + money without being a cliché blue bank */
  --color-secondary: #0B3B33;
  --color-accent: #F2B705;       /* warm gold accent for CTAs/highlights */
  --color-success: #1E9E5A;
  --color-danger: #DC2626;
  --color-warning: #D97706;
  --color-info: #2563EB;
  --color-bg: #F7F9F8;
  --color-surface: #FFFFFF;
  --color-border: #E4E8E7;
  --color-muted: #6B7280;
  --color-text: #111827;

  /* Dark mode overrides */
  --color-bg-dark: #0B0F0E;
  --color-surface-dark: #131A18;
  --color-border-dark: #22302C;
  --color-text-dark: #F3F4F6;

  /* Typography */
  --font-family-base: 'Inter', system-ui, sans-serif;
  --font-family-display: 'Manrope', system-ui, sans-serif;

  /* Radius (theme-editable) */
  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-lg: 22px;
  --radius-full: 999px;

  /* Spacing scale */
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 24px; --space-6: 32px; --space-7: 48px; --space-8: 64px;

  /* Shadows (soft, per spec) */
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.04);
  --shadow-md: 0 4px 16px rgba(0,0,0,0.06);
  --shadow-lg: 0 12px 32px rgba(0,0,0,0.08);
}

```

Contrast check: `#0F6E5C` on `#FFFFFF` ≈ 4.9:1 (passes AA for normal text); `#F2B705` used only for accents/large text/icons, not body copy on white, per WCAG guidance for lower-contrast gold tones.

---

## 10. Responsive Layout System (Deliverable 9)


| Breakpoint | Width       | Layout behavior                                                                |
| ---------- | ----------- | ------------------------------------------------------------------------------ |
| `xs`       | 360–389px   | Single column, bottom nav, FAB for primary action, 16px gutters                |
| `sm`       | 390–411px   | Same as xs, slightly larger touch targets                                      |
| `md`       | 412–767px   | Same pattern, this is the primary Android target width                         |
| `lg`       | 768–1023px  | Tablet: bottom nav replaced by collapsed left rail, 2-column dashboard grid    |
| `xl`       | 1024–1279px | Full left sidebar (collapsible), 2–3 column grids, hover states enabled        |
| `2xl`      | 1280–1439px | Sidebar + content + optional right context panel                               |
| `3xl`      | 1440–1919px | Max content width capped (e.g. 1440px), centered, generous margins             |
| `4xl`      | 1920px+     | Same capped content width — never stretch cards edge-to-edge on large monitors |


Rule for the agent: **every component's spec must declare its** `xs` **and** `lg` **behavior explicitly** — no component ships with only a desktop layout that "happens to" reflow.

---

## 11. Navigation Flow (Deliverable 10)

**Mobile:** Bottom nav (Home, Services, Transactions, Wallet, Profile) + slide-in drawer for secondary items (Settings, Support, Referrals, Notifications) + FAB on Home for "Quick Top-Up."

**Desktop:** Persistent left sidebar with sections (Overview / Services / Account / Admin-if-authorized), collapsible to icon-only rail, top bar with search + notifications + theme toggle + profile menu.

```mermaid
graph LR
  Landing --> Login
  Landing --> Register --> OTP --> Onboarding --> Dashboard
  Login --> OTP2[Step-up OTP if new device] --> Dashboard
  Dashboard --> Wallet
  Dashboard --> Airtime & Data & Cable & Electricity & Education
  Dashboard --> Transactions
  Dashboard --> Referrals
  Dashboard --> Notifications
  Dashboard --> Settings
  Settings --> Profile & Security & ThemePref
  Dashboard -->|if role=admin| AdminDashboard
  AdminDashboard --> Analytics & Users & Providers & ThemeManager & Roles & AuditLogs & SystemConfig

```



---

## 12. Component Library / Design System Inventory (Deliverable 11)

Atomic layering, all built once in `apps/web/components/ui` on top of shadcn/ui primitives:

- **Atoms:** Button, Input, Badge, Avatar, Switch, Checkbox, Radio, Skeleton, Spinner, Icon
- **Molecules:** FormField, StatCard, TransactionRow, PlanCard, ProviderTile, ToastMessage, EmptyState, ErrorState
- **Organisms:** Sidebar, BottomNav, TopBar, WalletCard, PurchaseSheet (bottom sheet flow), ReceiptView, ThemeEditorPanel, DataTable (resizable, desktop only)
- **Templates:** AuthLayout, DashboardLayout, AdminLayout

Rule: no page component may define raw Tailwind color/spacing values inline — everything routes through the tokens in §9.

---

## 13. Motion Guidelines (Deliverable 13, condensed)


| Interaction                 | Motion                                                 |
| --------------------------- | ------------------------------------------------------ |
| Page transition             | 200ms fade + 8px slide, `ease-out`                     |
| Bottom sheet open           | Spring, slide up from 100% translateY                  |
| Button press                | Scale to 0.97 on press, spring back                    |
| Card entrance (list)        | Stagger 40ms per item, fade + 8px rise                 |
| Success (purchase complete) | Checkmark draw-in, 400ms, then auto-dismiss after 1.5s |
| Skeleton → content          | Cross-fade, never a layout jump                        |


---

## 14. Security Architecture & Threat Model (Deliverable 14, expanded per §1.6/1.9)

**Specific abuse cases this platform must defend against:**

1. **Wallet top-up fraud** — fake/duplicate payment webhooks crediting a wallet without real funds → mitigated by signature-verified webhooks + idempotency keys + reconciliation job comparing gateway settlement reports to ledger daily.
2. **PIN brute-force** — mitigated by rate limiting + exponential lockout + Argon2 hashing.
3. **Provider API abuse / arbitrage** — a compromised account rapidly draining stock-limited discounted products → mitigated by per-user velocity limits on purchases.
4. **Referral fraud** — self-referral or fake accounts farming referral rewards → mitigated by device-fingerprint + phone-uniqueness checks before reward payout, and delayed (not instant) reward crediting.
5. **Session hijacking** — mitigated by refresh-token rotation + reuse detection (§7).

**Standard controls (as originally listed, retained):** CSRF protection, output-encoded rendering (XSS), parameterized queries via Prisma (SQLi), rate limiting per-IP and per-account, encrypted PIN storage, password hashing (Argon2), audit logs on all admin and money-moving actions, login history + device list visible to the user.

**Compliance note (not legal advice):** a Nigerian wallet/VTU product will likely need to consider CBN licensing/partnership requirements, tiered KYC limits, and NDPR data-handling obligations before public launch. This framework flags it as a **required non-technical workstream** — get sign-off from a qualified Nigerian fintech-compliance lawyer before processing real customer funds.

---

## 15. State Management Strategy (Deliverable 18)

- **Server state** (wallet balance, transactions, catalog): React Query — handles caching, refetch-on-focus, optimistic updates for purchase flows.
- **Client/UI state** (drawer open, theme-editor draft, multi-step form progress): Zustand.
- **Auth/session state:** dedicated Zustand store, hydrated from httpOnly cookie via a `/auth/me` call on boot; never stored in localStorage.
- Context API reserved only for genuinely static, rarely-changing values (e.g. current theme tokens object once resolved).

---

## 16. Deployment Architecture (Deliverable 15)

```
Dev:      docker-compose (web + api + postgres + redis) on localhost
Staging:  same images, deployed to a single VPS/small cluster, seeded data, real provider sandbox credentials
Prod:     Dockerized web + api behind Nginx (TLS termination, gzip, rate limiting at edge)
          Postgres managed instance (backups + PITR enabled)
          Redis managed instance
          BullMQ workers as a separate scaled Docker service (independent from API pods)
          S3-compatible bucket, CDN in front of static/theme assets
CI/CD:    On merge to main -> lint + typecheck + unit tests + build images -> push to registry -> deploy staging automatically -> prod deploy manual/gated

```

---

## 17. Testing Strategy (Deliverable 19, money-flow prioritized per §1.10)

Priority order (highest value first, not the usual pyramid-first order):

1. **Ledger/wallet integrity tests** — property-based tests asserting balance always equals sum of ledger entries; concurrency tests for double-spend prevention.
2. **Provider adapter contract tests** — mocked provider responses for success/timeout/failure/duplicate-webhook, asserting the transaction state machine (§4) always lands in a terminal, reconciled state.
3. **Auth/security tests** — refresh rotation/reuse detection, PIN lockout, rate limits.
4. **API integration tests** (Nest + Supertest) per module.
5. **Component tests** (React Testing Library) for purchase flows and forms.
6. **E2E** (Playwright) for the critical path only: register → fund wallet → buy airtime → see receipt.
7. Visual regression only for the design-system components, not every page.

---

## 18. Admin Architecture (Deliverable 17)

Role-based access control (RBAC), not hardcoded `is_admin` boolean:

- `roles` (Super Admin, Support, Finance, Content Editor, ...) each with a set of `permissions` (granular: `providers.write`, `users.suspend`, `themes.activate`, `audit.read`, ...).
- Every admin action writes an `audit_logs` row (`who, what, before/after diff, when`) — no admin mutation is exempt.
- Theme Manager, Provider config, and System Config are all **draft → preview → activate** flows (never directly-live edits), matching §8's pattern.

---

## 19. Accessibility & PWA/Capacitor Notes

- WCAG AA: verified contrast (see §9), all interactive elements keyboard-reachable and screen-reader labeled, focus rings always visible (never `outline: none` without a replacement).
- PWA manifest: name, icons, theme_color bound to the *active* theme's primary color, `display: standalone`.
- Capacitor: status bar color synced to active theme, native splash screen, hardware back-button mapped to in-app navigation stack (not just browser history), offline banner + queued-request retry for purchases made with a flaky connection.

---

## 20. Feature Roadmap / Implementation Phases (Deliverable 20 + fixes §1.4)

### Phase 0 — Foundation (must complete before any feature work)

Monorepo scaffold (§3), Prisma schema (§5), auth module (§7), design tokens + theme runtime (§8–9), base layout shells (mobile bottom-nav + desktop sidebar).

### Phase 1 — MVP (launchable core)

Wallet + fund flow + ledger, Airtime purchase, Data purchase, Transactions list + receipt, Notifications (in-app only), Profile + Settings, Basic Admin (users, providers, transactions view, audit log read).

### Phase 2

Cable TV, Electricity, Education, Referrals (with fraud guards from §14), Theme Manager UI (admin-facing), Roles & Permissions UI, Analytics dashboard, Realtime WebSocket updates for wallet/notifications.

### Phase 3 (explicitly out of scope for v1, matches original prompt's own "future" tags)

Airtime-to-Cash, Google/Apple login, biometric login, push notifications (native), camera/contacts permissions, full CMS.

An agent should refuse to silently build Phase 3 items while "just finishing" Phase 1 work — flag it back to the user instead.

---

## 21. Agent Execution Checklist

Paste this at the start of a session to re-anchor a CLI agent:

```
[ ] Confirm stack: Next.js + NestJS + PostgreSQL + Prisma + Redis + BullMQ (no Laravel)
[ ] Do not write feature code until folder structure (§3) and schema (§5) exist
[ ] All money fields are integer kobo; no floats
[ ] Every wallet mutation goes through a ledger_entries insert in the same DB transaction
[ ] Every purchase goes through the transaction state machine (§4), not a bare status field
[ ] Every UI value (color/radius/spacing) references a CSS variable from §9, never hardcoded
[ ] Every component spec states both its xs and lg behavior (§10)
[ ] Every admin mutation writes an audit_logs row
[ ] Current phase = check §20 before adding any new feature
[ ] Do not implement Phase 3 items without explicit user sign-off

```

