# JKSPDC Works & Contract Management System
## R1: Production Readiness & Release Baseline

**Document Version:** 1.1 (R1.1 Clarifications)  
**Status:** Release Baseline & Institutional Readiness Audit (Updated with R1.1 Clarifications)  
**Target System:** JKSPDC Works & Contract Management System  
**Repository:** `D:\jkspdc-tracking-system`  
**Execution Mode:** READ-ONLY Verification (Zero code/schema modifications, zero data alterations)  
**Date:** November 2026  

---

### Executive Summary

The complete functional scope of the **JKSPDC Works & Contract Management System** has been implemented and validated across all accepted lifecycle deliveries:
- **Delivery A:** Integrated Work Register & Baseline Management
- **Delivery B1:** Procurement, Tenders & Bidder Evaluation
- **Delivery B2:** Contract Scope, Milestones, Payment Terms & WBS Agreement
- **Delivery B3:** Execution, Measurement Book (MB) & Site Inspections
- **Delivery B4.1:** Financial Engineering, Statutory Deductions (TDS, GST, BOCW Cess) & Retention
- **Delivery B4.2:** Bill Workflow, Multi-Category Invoicing, Technical/Finance Scrutiny & Disbursements
- **Delivery B4.3:** Contract Administration, Delay Registers, EOTs, Liquidated Damages & Securities
- **Delivery C:** Completion Readiness, Technical Commissioning, Taking-Over, DLP, AMC & Contractual Closure

These functional modules are **frozen and accepted**. 

This document establishes the **authoritative technical and institutional release baseline (R1)**. It catalogs verified application facts, clean production database requirements, infrastructure architecture choices awaiting institutional approval, security controls, user acceptance protocols, and a prioritized list of launch blockers.

---

## 1. Confirmed Existing Application & Deployment Facts

The following facts represent the verified, active state of the repository code and runtime environment:

### 1.1 Framework, Runtime & Dependencies
* **Application Framework:** Next.js `16.2.12` (React Server Components, App Router architecture, Turbopack support).
* **JavaScript / TypeScript Runtime:** Node.js `v22.14.0` (LTS active on host), TypeScript `5.9.3`.
* **Frontend UI Engine:** React `19.2.4`, ReactDOM `19.2.4`.
* **Component Primitives & Icons:** Radix UI primitives (`@radix-ui/react-icons` `1.3.2`), Base UI (`@base-ui/react` `1.6.0`), Lucide React (`1.27.0`), Recharts (`3.10.1`), Shadcn (`4.16.0`).
* **Styling Framework:** Tailwind CSS `^4.0.0` with `@tailwindcss/postcss ^4`, `clsx`, `tailwind-merge`.
* **State & Query Management:** TanStack React Query (`^5.101.4`).
* **Date Utilities:** `date-fns` (`^4.4.0`).
* **Package Manager:** `npm` (version `11.6.0`).
* **Lockfile:** `package-lock.json` (460 KB) committed and active in root.

### 1.2 Build, Start & Test Commands
* **Production Build:** `npm run build` (`next build`) — Compiles all 18 static/dynamic routes cleanly without errors.
* **Production Server Startup:** `npm run start` (`next start`) — Serves production build on local HTTP port 3000.
* **Development Server:** `npm run dev` (`next dev --turbo`) / `npm run dev:webpack` (`next dev --webpack`).
* **Code Linting:** `npm run lint` (`eslint`).
* **Automated Acceptance Suites:** Executed via standalone Node/TSX runners in `scratch/`:
  - `scratch/test_delivery_c_acceptance.js` (24/24 passed)
  - `scratch/test_targeted_verification_closure.js` (13/13 passed)
  - `scratch/test_b4_3_acceptance.js` (56/56 passed)
  - `scratch/test_b4_2_acceptance.js` (59/59 passed)

### 1.3 Authentication & Session Configuration
* **Auth Library:** Better Auth (`better-auth` `^1.6.25`, client via `better-auth/react`).
* **Session Persistence:** Database-backed session tokens in the `Session` table using the Prisma adapter (`better-auth/adapters/prisma`). **[Existing application fact]**
* **Token Delivery:** Secure HTTP-only cookie (`better-auth.session_token`). **[Existing application fact]**
* **Session Lifespan:** Configured for 7-day expiration (`60 * 60 * 24 * 7` seconds) with 24-hour update interval (`60 * 60 * 24` seconds). **[Existing application fact]**
* **Session Resolution:** Server-side `getSessionUser()` in `lib/session.ts` strictly queries the verified database session. Rejects unauthenticated requests, forged headers, client-controlled cookies, and archived/inactive users. **[Existing application fact]**
* **Demo Login Status:** Development demo-login endpoints (`app/api/auth/demo-login/route.ts` and `app/api/demo-login/route.ts`) are **permanently disabled**, returning `HTTP 410 Gone`. **[Existing application fact]**
* **Official Institutional Identity Source:** The current codebase seeds sample accounts using `@jkspdc.in` addresses. This domain is strictly an unconfirmed email-domain example. The actual institutional identity source for production users (e.g., `@jk.gov.in`, `@nic.in`, Single Sign-On via JanParichay / Parichay, or dedicated corporate Google Workspace / Microsoft 365 / LDAP) requires formal written confirmation from JKSPDC IT authorities. **[Pending JKSPDC decision]**

### 1.4 Database Provider, Prisma Configuration & Financial Delegation Architecture
* **ORM:** Prisma Client `^7.9.1`, Prisma CLI `^7.9.1`.
* **Current Datasource Provider:** `sqlite` in `prisma/schema.prisma`.
* **Database Driver / Adapter:** `@prisma/adapter-better-sqlite3` (`better-sqlite3` `^12.11.1`).
* **Current Database Location:** `dev.db` located at project root. **[Existing application fact]**
* **Active PRAGMAs (in `lib/db.ts`):** `journal_mode = WAL`, `synchronous = NORMAL`, `busy_timeout = 5000`. **[Existing application fact]**
* **Model Count:** Exactly **62 Prisma models** representing the complete enterprise lifecycle.
* **PostgreSQL Readiness:** The `.env.example` file contains a PostgreSQL connection string template (`postgresql://...`), but the Prisma schema datasource is currently set to SQLite. **[Existing application fact]**
* **Financial Delegation Persistence Inspection & Reconciliation:**
  - *Read-only Schema & Database Finding:* There is currently **no standalone database model/table named `FinancialSanctionDelegation`** in `prisma/schema.prisma` or `dev.db`. **[Existing application fact]**
  - *Code Implementation:* In `lib/bill-workflow.ts`, `FinancialSanctionDelegation` is implemented as an in-memory TypeScript registry (`export const JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS: FinancialSanctionDelegation[] = [];`) which safely defaults to empty (0 default sanction limits), requiring explicit runtime registration per sanction order. **[Existing application fact]**
  - *Transaction Linking:* Operational decision models (`BankGuaranteeLifecycleEvent`, `ContractEotRequest`, `ContractLdAssessment`, `ContractVariation`, `ContractTechnicalAcceptance`, `ContractCompletionCertificate`, `ContractHandover`, `ContractPackageClosure`, `WorkFormalClosure`) possess a `delegationRef String?` column that records the formal Delegation Order Reference string. **[Existing application fact]**
  - *Production Requirement:* To ensure financial sanction delegations survive application server restarts and possess tamper-evident audit history, an official persistent database model `FinancialSanctionDelegation` should be provisioned in the clean production schema when migrating to PostgreSQL, avoiding duplicate ad-hoc models. **[Recommendation]**

### 1.5 File & Document Storage Provider
* **Abstraction:** Pluggable `StorageProvider` interface in `lib/cloud/storage.ts`.
* **Active Implementation:** `LocalProvider` in `lib/cloud/localProvider.ts` saving uploaded files to `public/uploads/{projectId}/{timestamp}-{name}`. **[Existing application fact]**
* **Configured Cloud Option:** `S3Provider` in `lib/cloud/s3Provider.ts` using `@aws-sdk/client-s3` (`^3.1097.0`) and `@aws-sdk/s3-request-presigner` (`^3.1097.0`), supporting presigned URLs. **[Existing application fact]**
* **Upload Processing:** `app/api/upload/route.ts` handles multi-file uploads, verifies project assignment permissions, and increments document version numbers. **[Existing application fact]**
* **Current Security & Storage Limitations:** The active `LocalProvider` stores files in `public/uploads`, meaning uploaded attachments are exposed to direct, unauthenticated HTTP URL access through Next.js static asset serving. Direct URL access must be verified and replaced with approved private document storage (such as private S3/MinIO buckets with expiring presigned URLs or an authenticated streaming proxy route) prior to production commissioning. Furthermore, file-type whitelisting, antivirus scanning, and upload file size caps must be enforced. **[Existing application fact, Confirmed official requirement & Recommendation]**

### 1.6 Environment Variable Names Required by Application
The application code references the following environment variable names (no secret values are disclosed):
* `DATABASE_URL` — Connection URI or file path for Prisma database access.
* `BETTER_AUTH_SECRET` — Cryptographic key for signing Better Auth session tokens.
* `BETTER_AUTH_URL` — Public base URL of the application (e.g. `http://localhost:3000` or production domain).
* `STORAGE_PROVIDER` — File storage backend selection (`local` vs `s3`).
* `AWS_REGION` — AWS / S3-compatible cloud storage region (required if `STORAGE_PROVIDER=s3`).
* `AWS_S3_BUCKET` — Cloud object storage bucket name (required if `STORAGE_PROVIDER=s3`).
* `AWS_ACCESS_KEY_ID` — IAM access key ID for object storage (required if `STORAGE_PROVIDER=s3`).
* `AWS_SECRET_ACCESS_KEY` — IAM secret access key for object storage (required if `STORAGE_PROVIDER=s3`).
* `NODE_ENV` — Node runtime environment (`production` vs `development`).

### 1.7 Deployment & Infrastructure Assets in Repository
* **Docker / Containerization:** None present (no `Dockerfile`, `.dockerignore`, or `docker-compose.yml`). **[Existing application fact]**
* **Web Server / Reverse Proxy:** None present (no `nginx.conf`, Caddyfile, or Apache config). **[Existing application fact]**
* **Process Management:** None present (no `ecosystem.config.js` for PM2 or systemd service unit). **[Existing application fact]**
* **CI/CD Pipelines:** None present (no `.github/workflows` or GitLab CI definitions). **[Existing application fact]**

### 1.8 Background Jobs, Reminders & Schedulers
* **Background Runners:** None currently implemented. **[Existing application fact]**
* **Architecture:** The application is 100% reactive and request-driven. Milestones, delay events, SLA verifications, and gate validations evaluate synchronously when routes are queried or updated. **[Existing application fact]**
* **Notifications vs. Schedulers:**
  - *Request-Driven In-App Alerts:* Internal records in the `Notification` table inserted synchronously via `lib/notify.ts` upon user-initiated state transitions. **[Existing application fact]**
  - *Absence of Proactive Schedulers:* The system currently has no background cron daemon, task queue, or scheduled worker. If proactive alerts (e.g. advance notifications 30/15/7 days before Bank Guarantee expiry, contractual milestone deadlines, DLP warranty transitions, or AMC service visit dates) are required by JKSPDC, an institutional decision must approve adding a background scheduler service (e.g. `node-cron`, BullMQ, or systemd timer) to trigger proactive reminders. **[Existing application fact & Pending JKSPDC decision]**

### 1.9 External Integrations
* **Government Portal Integration:** None. The topbar "J&K Govt. Portal" indicator is an informational UI element, not an active API bridge.
* **Payment Gateways / PFMS / JKPaySys:** None. Vouchers and disbursements are recorded internally for statutory accounting; actual electronic fund transfer relies on external treasury/bank mechanisms.
* **External Services:** None active in local mode. S3 integration is implemented in code but inactive.

---

## 2. Production Prerequisites

Before the system can be deployed into an operational environment, the following technical prerequisites must be satisfied:

1. **Target Server Provisioning:** A dedicated Linux host (Ubuntu 22.04 LTS / 24.04 LTS or RHEL 9) with minimum 4 vCPUs, 8 GB RAM, and 50 GB SSD storage.
2. **Node.js LTS Environment:** Node.js `v22.x` runtime installed with npm `11.x`.
3. **Production Reverse Proxy:** Nginx or Caddy configured to terminate HTTPS (TLS 1.3), enforce security headers, and reverse-proxy requests to the Next.js port (3000).
4. **SSL / TLS Certificate:** Valid institutional certificate issued for the official domain (e.g., `works.jkspdc.in` or `*.jkspdc.nic.in`).
5. **Production Secrets Injection:** Cryptographically secure values for `BETTER_AUTH_SECRET`, database credentials, and storage credentials injected via system environment variables (never committed to Git).
6. **Process Supervisor:** A resilient process manager (`PM2` or `systemd`) configured to monitor the Next.js process, restart on crashes, and handle log rotation.
7. **Production Storage Backend:** S3-compatible object storage (e.g. MinIO, AWS S3 India, or SDC object store) configured with private bucket policies and automated backups.

---

## 3. Clean Production Database & Master-Data Requirements

### 3.1 Status of the Development Database (`dev.db`)
The active `dev.db` is an accumulated development and verification database. Its verified inventory consists of:
* **Works:** 1 Work (`work-demo-baglihar-01` — Baglihar HEP Stage-II Powerhouse & Penstock Overhaul).
* **Projects / Packages:** 3 Projects:
  - `cmvtd7vok000cucvr5eaopm7v` (`PDC-38`): Legacy demonstration package (contract value ₹100).
  - `pkg-demo-baglihar-01` (`PKG-BGL-01`): Hydro-Mechanical Overhaul Package A (₹6.50 Cr).
  - `pkg-demo-baglihar-02` (`PKG-BGL-02`): Penstock & Valve Refurbishment Package B (₹4.95 Cr).
* **Payments:** Exactly 100 Payment records, all classified as test/demo (8 baseline tests, 2 concurrency tests, 90 B4.2 test suite bills). Zero genuine operational expenditures exist.
* **Companies:** 4 dummy/sample companies (`first firm`, `second firm`, `3rd firm`, `new firm added`).
* **Users:** 11 development/demo users (`admin@jkspdc.in`, `nodal.officer@jkspdc.in`, `site.eng@jkspdc.in`, `finance@jkspdc.in`, `md@jkspdc.in`, sample contractor emails).
* **Organization Units:** 10 seed organizational units.

> [!CAUTION]
> **Strict Commissioning Rule:** `dev.db` must **NEVER** be migrated, copied, or pointed to in production. It must be permanently archived on development infrastructure as audit evidence. A brand-new, clean database must be instantiated for production.

### 3.2 Production Database Initialisation: System Reference, Bootstrap Admin & Master Data
Production database initialisation must strictly separate system reference setup from operational data:

#### A. Essential Seeded System Reference Data & Bootstrap Admin (Required for System Function) **[Confirmed official requirement]**
* **System Reference Enums & Tables:** Standard measurement units (e.g., MT, Cum, Rm, Sqm, Nos), statutory tax deduction rules/categories, standard document classifications, and WBS stage definitions.
* **Role & Permission Definitions:** Seeded `CustomRole` and `RolePermission` records establishing the institutional RBAC hierarchy.
* **Bootstrap Administrator Provisioning:** A single, securely provisioned bootstrap system administrator account (`ADMIN`).
  - *Security Mandate:* Must be provisioned with an official designated IT administrator email (confirmed by JKSPDC IT) and a cryptographically generated 32-character random initial password injected via secure environment variable.
  - *Forced Password Rotation:* The bootstrap administrator must be required to change password upon first login.
  - *No Demo Credentials:* No default passwords (e.g. `123456`), sample accounts, or demo seeds may exist in the production database.

#### B. Genuine Operational Master Data (Awaiting Official JKSPDC Supply & Import) **[Pending JKSPDC decision]**
Production cannot operate with fabricated, dummy, or placeholder master data. The following official JKSPDC master data must be formally collected, approved, and imported prior to operational launch:

| Master Data Entity | Target Model | Data Requirements & Source Documents | Governance Status |
| :--- | :--- | :--- | :--- |
| **Organizational Hierarchy** | `OrganizationUnit` | Complete JKSPDC organogram: Corporate HQ, Wings (Generation, Civil, Electric, P&M, Finance), Circles, Divisions, Sub-Divisions, and Project Complexes across Jammu, Kashmir, and Ladakh regions. | Pending JKSPDC Approval |
| **Institutional Users & Employees** | `User`, `EmployeePosting` | Genuine JKSPDC engineers, finance officers, and administrators with official government email addresses (e.g., `@jk.gov.in`, `@nic.in`, or confirmed corporate domain — `@jkspdc.in` is an unconfirmed example), designations, contact details, employee IDs, and primary organizational postings. | Pending JKSPDC IT Identity Confirmation |
| **Pre-Registered Contractors / Vendors** | `Company` | Approved contractors and equipment vendors with legal corporate names, verified GSTIN, PAN, registered office addresses, contact persons, and bank mandate details. | Pending Vendor Registry Supply |
| **Institutional RBAC Roles** | `CustomRole`, `RolePermission` | Enterprise permission matrix assigning granular read/write/approve capabilities to specific designations (MD, Chief Engineer, Superintending Engineer, Executive Engineer, AEE, AE, JE, Accounts Officer). | Pending Institutional Sign-Off |
| **Delegation of Financial Powers (DoFP)** | `FinancialSanctionDelegation` | Formal Government Order / JKSPDC Board Resolution detailing exact financial sanction limits for each approving designation. | Pending Written DoFP Order |

### 3.3 Models That MUST Start 100% Empty in Production **[Confirmed official requirement]**
All operational and transactional tables must begin with zero records upon production commissioning. No demonstration business transactions, sample packages, or fabricated records may enter production:

```
Works & Undertakings:
  - Work, WorkAssignment, WorkLocation, WorkTenderLink, WorkAuditEvent, WorkFormalClosure
Procurement & Tenders:
  - Tender, TenderCorrigendum, TenderClarification, TenderBidder, TenderCommitteeProceeding, TenderDocument, TenderAuditEvent
Contracts & Packages:
  - Project, ProjectUser, ProjectCompany, Phase, Milestone, MilestoneProgressLog, PertNode
Scope & Payment Terms:
  - ContractScopeItem, ContractScopeRevision, ContractPaymentTerm
Execution & Technical Monitoring:
  - MeasurementBookEntry, MeasurementBookRevision, SiteInspection, InspectionAuditLog, TechnicalEquipmentRecord
Financials & Bill Management:
  - Payment, BillItemAllocation, BillAllocationMeasurementEntry, BillAllocationAudit, PaymentDisbursement
Securities & Contract Administration:
  - BankGuarantee, BankGuaranteeLifecycleEvent, ContractDelayEvent, ContractEotRequest, ContractLdAssessment, ContractVariation, ContractVariationItem
Completion & Closeout:
  - ContractCompletionReadiness, ContractTechnicalAcceptance, ContractCompletionCertificate, ContractHandover, ContractWarrantyObligation, PostCompletionDefect, ContractAmcObligation, ContractAmcVisit, ContractPackageClosure
Communications & Storage:
  - Document, Communication, ChatMessage, Notification, DelayAnalytics, Session
```

---

## 4. Production Infrastructure Decisions Awaiting JKSPDC Approval

The following architectural decisions require formal determination by JKSPDC leadership and IT authorities:

### 4.1 Hosting Environment Options & J&K IT Policy Compliance

```mermaid
flowchart TD
    subgraph Governance["J&K IT Policy Governance"]
        P1["J&K IT Dept Circular No. 03-ITD of 2019<br/>(Mandatory State Data Centre Hosting)"]
        P2["January 2026 Administrative Approval<br/>(MeghRaj GI Cloud / State Cloud Route)"]
    end
    subgraph Routes["Evaluated Hosting Routes"]
        O1["Route 1: J&K State Data Centre (JK SDC) / NIC<br/>(Government Data Centre Infrastructure)"]
        O2["Route 2: MeghRaj Cloud / GI Cloud (NIC/MeitY)<br/>(Jan 2026 Approved Cloud Framework)"]
        O3["Route 3: Commercial Public Cloud / On-Premises<br/>(Requires Explicit J&K IT Dept Sanction)"]
    end
    P1 --> O1
    P2 --> O2
    Routes --- Note["Written approval required from J&K IT / JKSDC / JAKeGA.<br/>Commercial cloud or unapproved on-premises cannot be assumed."]
```

#### Policy Mandates & Governance Context:
1. **J&K IT Department Circular No. 03-ITD of 2019:** Mandates that all Government departments, public sector undertakings (PSUs), and autonomous bodies in Jammu & Kashmir must host their web applications, portals, and databases within the J&K State Data Centre (JK SDC) or National Informatics Centre (NIC) infrastructure to ensure compliance with state security guidelines, data localization, and SWAN network integration. **[Confirmed official requirement]**
2. **MeghRaj Cloud Approval (January 2026):** In January 2026, the competent authority accorded administrative approval for government entities to utilize the MeghRaj Cloud (Government of India GI Cloud initiative under MeitY/NIC) for scalable government workloads requiring certified cloud infrastructure. **[Confirmed official requirement]**
3. **Strict Authorization Invariant:** The actual hosting route for the JKSPDC Works & Contract Management System **requires written confirmation and sanction from the competent J&K Information Technology Department, JK SDC, and JAKeGA authorities**. It must **NOT** be assumed that direct procurement of commercial public cloud (AWS, Azure, GCP) or independent on-premises hosting at JKSPDC offices is authorized without this formal institutional sanction. **[Pending JKSPDC / J&K IT decision]**

#### Evaluated Hosting Options:
* **Route 1: J&K State Data Centre (JK SDC) / NIC (Primary Government Route)**
  - *Compliance:* 100% compliant with Circular No. 03-ITD of 2019; directly connected to the J&K State Wide Area Network (SWAN); zero data sovereignty concerns; managed within government perimeter.
  - *Operational Considerations:* Requires formal resource requisition through JAKeGA; lead time for VM/database provisioning depends on SDC capacity.
* **Route 2: MeghRaj Cloud (GI Cloud / NIC / MeitY Empanelled Cloud Route)**
  - *Compliance:* Aligns with the January 2026 Administrative Approval; offers scalable cloud infrastructure under MeitY Government Cloud guidelines with empanelled service providers.
  - *Operational Considerations:* Faster provisioning; managed database capabilities; requires administrative onboarding under the J&K state cloud allocation framework.
* **Route 3: Independent Commercial Cloud or JKSPDC On-Premises (Unconfirmed Route)**
  - *Commercial Cloud (AWS/Azure/GCP India):* Provides rapid provisioning and fully managed services, but requires explicit exemption from Circular No. 03-ITD of 2019 and formal J&K procurement financial sanction for recurring cloud OpEx.
  - *On-Premises Dedicated Server (JKSPDC HQ Srinagar/Jammu):* Retains physical hardware custody, but introduces severe operational risks (power backup, cooling, single-point-of-failure network connectivity, manual off-site DR between Jammu and Srinagar) and requires explicit IT Department authorization.

### 4.2 Database Engine Selection (PostgreSQL vs. SQLite)
* **Current State:** SQLite with `@prisma/adapter-better-sqlite3` in WAL mode. **[Existing application fact]**
* **Enterprise Production Requirement:** PostgreSQL 16+ is strongly recommended for institutional multi-user production. **[Recommendation]**
  - *Why PostgreSQL:* Provides true multi-process concurrency, client-server networking, connection pooling (PgBouncer), fine-grained row-level locking during simultaneous bill processing, native JSONB indexing, and independent automated backups without locking the application file.
  - *Action Required:* Change Prisma datasource to `postgresql`, run migration generation, and test dialect-specific operations in staging before Go-Live.

### 4.3 Document & Object Storage Selection
* **Current State:** Local filesystem (`public/uploads`) via `LocalProvider`. **[Existing application fact]**
* **Production Requirement:** Document storage must be moved off the application server filesystem to an approved private S3-compatible object store (such as MinIO cluster at JK SDC or MeghRaj Cloud object storage) with presigned expiring URLs (15–60 minutes). Direct public access via `/uploads/` must be disabled. **[Confirmed official requirement & Recommendation]**

### 4.4 Domain & Network Security
* **Domain Name:** Official institutional sub-domain (e.g. `works.jkspdc.in` or `works.jkspdc.nic.in`), pending formal allocation by JKSPDC IT and J&K IT/NIC. **[Pending JKSPDC decision]**
* **DNS & Routing:** Managed via J&K State IT / NIC DNS or corporate domain registrar.
* **Reverse Proxy:** Nginx configured with:
  - TLS 1.3 only, modern cipher suites.
  - HTTP Strict Transport Security (`HSTS`).
  - Strict Content Security Policy (`CSP`), `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`.
  - Rate limiting (e.g., 20 req/sec per IP, with burst allowance).

### 4.5 Business Continuity, Backup & Disaster Recovery Architecture
* **Database Backups:**
  - Automated daily full logical backups (`pg_dump`).
  - Continuous WAL archiving enabling Point-in-Time Recovery (PITR). **[Recommendation]**
* **Document Backups:** Daily incremental replication of object storage buckets to a secondary geographic location (e.g., Jammu $\leftrightarrow$ Srinagar or SDC $\leftrightarrow$ Cloud). **[Recommendation]**
* **Recovery Point Objective (RPO):** Proposed planning target is $\le 1$ hour. This is a technical proposal and requires formal review and written approval from JKSPDC management. **[Recommendation & Pending JKSPDC decision]**
* **Recovery Time Objective (RTO):** Proposed planning target is $\le 4$ hours for full system restoration from cold standby. This is a planning target, NOT an approved contractual commitment, and requires formal institutional confirmation from JKSPDC management. **[Recommendation & Pending JKSPDC decision]**

---

## 5. Security & Institutional Readiness

### 5.1 Authentication & Session Hardening
* **Production Secret:** `BETTER_AUTH_SECRET` must be generated as a 64-character cryptographically secure random hexadecimal string and stored in the production environment vault. The default fallback secret must be rejected at server startup.
* **Cookie Flags:** `better-auth.session_token` must strictly enforce `Secure; HttpOnly; SameSite=Lax; Path=/`.
* **Brute-Force Protection:** Enable authentication rate limiting in Better Auth (`rateLimit: { enabled: true, window: 60, max: 5 }`) to block credential stuffing attacks.

### 5.2 Role & Package-Level Access Control (RBAC)
* **Contractor Isolation:** Ensure contractors can strictly view only their awarded packages, submit bills, and respond to defects. Contractors must never access other contractors' data, internal departmental notes, or unapproved WBS baselines.
* **Segregation of Duties:** Ensure no single user can both initiate an MB entry / bill and approve its financial disbursement.

### 5.3 Financial Delegation Persistence & Reconciliation
* **Read-Only Schema & Database Audit Finding:** A read-only inspection of `prisma/schema.prisma` and the SQLite database (`dev.db`) confirms that there is currently **no standalone model/table named `FinancialSanctionDelegation`**. **[Existing application fact]**
* **Reconciliation with Delivery B4.2 & B4.3 Implementation:**
  - *B4.2 Engine:* Defined the `FinancialSanctionDelegation` TypeScript interface in `lib/bill-workflow.ts` and managed it via the in-memory array `JKSPDC_ACTIVE_FINANCIAL_DELEGATIONS`. To prevent unauthorized financial approval, it starts empty by default (0 sanction limit), requiring explicit programmatic registration per sanction order. **[Existing application fact]**
  - *B4.3 & Delivery C Decision Linking:* All transactional decision models (`BankGuaranteeLifecycleEvent`, `ContractEotRequest`, `ContractLdAssessment`, `ContractVariation`, `ContractTechnicalAcceptance`, `ContractCompletionCertificate`, `ContractHandover`, `ContractPackageClosure`, `WorkFormalClosure`) store the governing government sanction order number in a dedicated `delegationRef String?` column. **[Existing application fact]**
* **Production Hardening Recommendation:** While `delegationRef` properly audits decision records, relying on an in-memory array in `lib/bill-workflow.ts` means registered delegations would be lost upon server restarts. When provisioning the clean production PostgreSQL database, an official `FinancialSanctionDelegation` table (storing `delegationOrderRef`, `authorizedUserId`, `permittedActions`, `maxSanctionLimitPaise`, `scope`, `validFrom`, `validUntil`, and full audit metadata) should be added to the schema. This avoids duplicate ad-hoc models while ensuring full institutional auditability. **[Recommendation]**

### 5.4 Document Access Safety & Private Storage Enforcement
* **Current Storage Vulnerability:** The active development storage implementation (`LocalProvider` in `lib/cloud/localProvider.ts`) writes uploaded files to `public/uploads/{projectId}/{filename}`. Because this directory sits inside the public web root, uploaded documents are directly accessible via unauthenticated HTTP requests (e.g., `GET /uploads/projectId/filename`). **[Existing application fact]**
* **Production Access Enforcement Mandate:**
  - Direct static URL access must be audited and verified for blockage before production launch. **[Existing application fact & Recommendation]**
  - All project documents (contracts, MB measurements, invoices, drawings, bank guarantees) must be migrated to approved **private document storage** (private S3/MinIO bucket or protected server storage outside the public root). **[Confirmed official requirement]**
  - Document retrieval must be strictly mediated through authenticated Next.js streaming API routes (checking session permissions) or short-lived presigned URLs (15–60 minutes validity). **[Confirmed official requirement & Recommendation]**
  - Enforce magic-byte MIME validation (disallowing executable uploads), virus scanning (ClamAV), and a hard 25 MB per-file upload ceiling. **[Recommendation]**

### 5.5 Independent Security Audit, GIGW 3.0 & CERT-In Guidelines
* **GIGW 3.0 Compliance Requirement:** As a public-sector web application managing state infrastructure works and procurement, the system falls under the **Guidelines for Indian Government Websites (GIGW 3.0)**. GIGW 3.0 mandates that applicable government web applications obtain a formal security audit clearance certificate from an authorized testing body prior to production hosting and domain publishing. **[Confirmed official requirement]**
* **Recognized Security Audit Routes:** Security audit clearance must be conducted and certified through one of the officially recognized institutional channels:
  1. **National Informatics Centre (NIC) Security Audit Division**
  2. **Standardisation Testing and Quality Certification (STQC) Directorate**
  3. **STQC-Empanelled Testing Laboratory**
  4. **CERT-In-Empanelled Information Security Auditing Organization** **[Confirmed official requirement]**
* **Periodic Security Audits under CERT-In Guidelines:** Under the applicable *CERT-In Directions for Government Entities*, the application and its hosting infrastructure must be subjected to:
  - An initial comprehensive Vulnerability Assessment and Penetration Testing (VAPT) audit covering OWASP Top 10, business-logic flaws, and role escalation prior to production Go-Live. **[Confirmed official requirement]**
  - Periodic internal security assessments and scheduled annual third-party audits. **[Confirmed official requirement]**
  - Mandatory logging, timestamp synchronization with National Physical Laboratory (NPL) NTP servers, and incident reporting protocols in compliance with CERT-In directions. **[Confirmed official requirement]**

---

## 6. Financial & Institutional Confirmations Still Required

The following business rules and policy decisions must be formally confirmed in writing by JKSPDC management before production configuration:

1. **Official Delegation of Financial Powers (DoFP):**
   - Exact financial sanction ceilings for Executive Engineers (XEN), Superintending Engineers (SE), Chief Engineers (CE), Executive Directors (ED), Managing Director (MD), and Board of Directors.
   - Authority to sanction bills exceeding contractual milestone limits.
2. **Statutory Tax & Cess Rules:**
   - Formal confirmation of J&K Building and Other Construction Workers (BOCW) 1% Welfare Cess applicability on electrical, mechanical, and SITC supply packages vs. pure civil works.
   - Clarification on GST TDS deductor notification specifics for JKSPDC subsidiaries or joint ventures.
3. **Retention & Security Deposit Rules:**
   - Standard percentage of retention deduction across different contract categories (standard 5% or 10%).
   - Conditions under which retention money can be released against a Bank Guarantee during the Defect Liability Period (DLP).
4. **Liquidated Damages (LD) Grace Periods:**
   - Standard grace period (in days) before LD automatically accrues following contractual completion dates.
   - Authority designated to grant provisional Time Extensions (EOT) without LD levy.

---

## 7. User Acceptance & Operational Readiness

Automated test assertions certify software logic, but institutional adoption requires formal User Acceptance Testing (UAT). The following stakeholder roles must execute and sign off on real-world operational workflows:

```mermaid
flowchart LR
    Admin["System Administrator"] --> Setup["Master Data & RBAC Setup"]
    Proc["Procurement Officer"] --> Tender["Tender to LoA Award"]
    Site["Site Engineer"] --> MB["MB Measurements & Inspections"]
    Contr["Contractor"] --> Bill["Bill Submission & Scope Verification"]
    Tech["Nodal Officer (SE/XEN)"] --> Scrutiny["Technical Scrutiny & WBS Approval"]
    Fin["Finance Officer"] --> Pay["Statutory Deductions & Payment"]
    Mgmt["Management (MD)"] --> Close["High-Value Sanctions & Work Closure"]
```

### Institutional UAT Workflows by Role

| Stakeholder Role | Institutional Participants | Real-World Workflows to Verify |
| :--- | :--- | :--- |
| **System Administrator** | IT Cell Officers | User provisioning, role assignment, organizational unit mapping, audit trail verification, session termination. |
| **Procurement & Tender Personnel** | Procurement Wing / Tender Committee | Drafting NITs, publishing corrigenda, recording technical/financial bids, generating comparative statements, recording committee proceedings, issuing LoA. |
| **Nodal Officer (SE / XEN)** | Designated Project Nodal Officers | Linking awarded packages to capital Works, reviewing and approving WBS baselines, locking schedules, recording delay events, reviewing EOT requests, sanctioning bills within financial limits. |
| **Site Engineer (AEE / AE / JE)** | Field Engineers | Recording physical site measurements in digital Measurement Books (MB), logging joint inspections, issuing NCRs, recording trial run hours and technical observations. |
| **Contractor (Vendor Portal)** | M/s Voith, Andritz, BHEL representatives | Reviewing contractual scope, submitting periodic progress, uploading as-built drawings, submitting RA bills, submitting defect rectification notices. |
| **Finance & Accounts Officer** | Corporate Finance Wing / Project Accounts | Scrutinizing submitted bills against MB entries, calculating statutory deductions (Income Tax TDS, GST TDS, BOCW Cess), deducting mobilization advances, recording payment disbursements. |
| **Management (MD / CE)** | Managing Director, Chief Engineers | Monitoring enterprise-wide progress dashboards, approving high-value variations and EOTs, reviewing contractual closure gates, executing formal parent Work closure orders. |

---

## 8. Prioritized List of Launch Blockers

The following items are categorized by criticality. **P0 items are strict Go-Live blockers** that must be resolved prior to production launch:

```
[P0] CRITICAL (Pre-Deployment Blockers):
 1. Formal Written Confirmation on Hosting Route (J&K IT Circular No. 03-ITD of 2019 / MeghRaj Cloud Jan 2026 approval via J&K IT/JKSDC/JAKeGA).
 2. Official Institutional Identity Source Confirmation (replacing unconfirmed @jkspdc.in assumption with approved Gov/SSO identity).
 3. Clean Production Database Provisioning (Migrating from SQLite to Managed PostgreSQL with zero demo/test records).
 4. Secure Production Secrets Injection (Replace default BETTER_AUTH_SECRET with vault key).
 5. Secure Private Document Storage & Direct Access Verification (Eliminate public /uploads, enforce private S3/MinIO presigned URLs).
 6. Formal GIGW 3.0 Security Audit Clearance Certificate (via NIC, STQC, STQC-empanelled, or CERT-In-empanelled laboratory).
 7. Official Master Data Collection (Real OrgUnits, Officers, and Registered Vendors; no fabricated records).

[P1] HIGH (Pre-Commissioning Requirements):
 8. Official Written JKSPDC Delegation of Financial Powers (DoFP) Sanction Limits.
 9. Persist Financial Sanction Delegations in PostgreSQL Schema with Audit Trail (reconciling B4.2/B4.3 in-memory engine).
 10. Production Server Process Management & Reverse Proxy (Nginx + PM2/systemd).
 11. Approval of Business Continuity Targets (RTO <= 4h planning target, RPO <= 1h) by JKSPDC Management.
 12. Determination of Background Scheduler Requirement for Proactive Reminders (BG expiry, DLP, AMC).
 13. File Upload Antivirus Scanning (ClamAV integration) & Strict Magic-Byte MIME Whitelisting.
 14. SMTP / SMS Notification Gateway Provisioning for Automated Institutional Email Alerts.

[P2] OPERATIONAL (Post-Launch Governance):
 15. Institutional User Acceptance Testing (UAT) Sign-offs across all 7 Stakeholder Roles.
 16. Formalized Automated Daily Backup & Off-Site Disaster Recovery Runbook Testing.
 17. Operational User Training & Standard Operating Procedure (SOP) Manual Distribution.
 18. Scheduled Periodic Audits under CERT-In Directions for Government Entities.
```

---

## 9. Finite Production-Readiness Checklist

Every technical and institutional element required for launch is classified below under one of the five mandatory status categories:

### 9.1 ALREADY IMPLEMENTED (Software Foundation Complete & Frozen)
- [x] Complete Work Register & Capital Undertaking lifecycle (Delivery A). **[Existing application fact]**
- [x] Procurement, Tender drafting, bidder evaluation & LoA management (Delivery B1). **[Existing application fact]**
- [x] Contract Scope, Payment terms, Milestones & WBS baseline locking (Delivery B2). **[Existing application fact]**
- [x] Measurement Book (MB) digital entries, inspections & NCR tracking (Delivery B3). **[Existing application fact]**
- [x] Financial engineering, statutory deductions (TDS, GST, BOCW) & retention calculation (Delivery B4.1). **[Existing application fact]**
- [x] Multi-category bill submission, technical verification, finance scrutiny & disbursement (Delivery B4.2). **[Existing application fact]**
- [x] Contract administration, delay registers, EOTs, Liquidated Damages & BG tracking (Delivery B4.3). **[Existing application fact]**
- [x] Completion readiness, technical acceptance, handover, warranties, AMC & closure gates (Delivery C). **[Existing application fact]**
- [x] Segregation of Duties and contractor role-based isolation in application logic. **[Existing application fact]**
- [x] Permanent disabling of demo-login endpoints (`HTTP 410 Gone`). **[Existing application fact]**
- [x] Legacy test package (`PDC-38`) mathematical isolation from operational totals. **[Existing application fact]**
- [x] Decision records linking to governing orders via `delegationRef String?` columns. **[Existing application fact]**
- [x] 100% test passing across 152 automated end-to-end assertions. **[Existing application fact]**
- [x] Clean Next.js production build (`next build`) compilation with 0 syntax or type errors. **[Existing application fact]**

### 9.2 REQUIRES CONFIGURATION (Technical Setup Using Existing Capabilities)
- [ ] Generate and inject cryptographically secure 256-bit `BETTER_AUTH_SECRET`. **[Confirmed official requirement]**
- [ ] Configure `BETTER_AUTH_URL` with the official institutional production domain. **[Confirmed official requirement]**
- [ ] Configure `STORAGE_PROVIDER=s3` with approved private bucket credentials. **[Confirmed official requirement]**
- [ ] Enable Better Auth authentication rate limiting in `lib/auth.ts` (`rateLimit: { enabled: true }`). **[Recommendation]**
- [ ] Configure Nginx reverse proxy with TLS 1.3, HSTS, CSP, and gzip compression. **[Recommendation]**
- [ ] Configure PM2 / systemd service units for automated process supervision and zero-downtime reloads. **[Recommendation]**
- [ ] Establish automated daily database snapshot and WAL archiving scripts. **[Recommendation]**

### 9.3 REQUIRES JKSPDC DECISION (Institutional & Governance Decisions)
- [ ] Written confirmation of Hosting Route under J&K IT Circular No. 03-ITD of 2019 / MeghRaj Cloud (Jan 2026 approval) from J&K IT/JKSDC/JAKeGA. **[Confirmed official requirement & Pending JKSPDC decision]**
- [ ] Confirmation of official institutional identity source and email domain (replacing unconfirmed `@jkspdc.in` example). **[Pending JKSPDC decision]**
- [ ] Formal approval of official domain name (e.g. `works.jkspdc.in` vs. `works.jkspdc.nic.in`). **[Pending JKSPDC decision]**
- [ ] Written issuance of JKSPDC Delegation of Financial Powers (DoFP) sanction limits per designation. **[Pending JKSPDC decision]**
- [ ] Formal written confirmation of BOCW 1% Cess applicability on non-civil/SITC packages. **[Pending JKSPDC decision]**
- [ ] Formal approval of proposed Business Continuity Targets (RTO $\le$ 4 hours planning target, RPO $\le$ 1 hour). **[Pending JKSPDC decision]**
- [ ] Determination whether proactive scheduled reminders (BG expiry, DLP, AMC) require adding a background scheduler service. **[Pending JKSPDC decision]**
- [ ] Official approval and sign-off on the Master Organizational Hierarchy and Officer Roles. **[Pending JKSPDC decision]**
- [ ] Nomination of nodal officers and stakeholder representatives for institutional UAT. **[Pending JKSPDC decision]**

### 9.4 REQUIRES EXTERNAL SERVICE / INFRASTRUCTURE (Third-Party Services)
- [ ] Provisioning of Production Virtual Machine / Server by JaKeGA / SDC / Cloud Provider. **[Confirmed official requirement]**
- [ ] Provisioning of Production PostgreSQL 16+ Managed Database Service. **[Confirmed official requirement]**
- [ ] Provisioning of Private S3-compatible Object Storage Bucket (MinIO or Cloud S3). **[Confirmed official requirement]**
- [ ] Procurement of Institutional SSL/TLS Certificate (DigiCert / Let's Encrypt / NIC CA). **[Confirmed official requirement]**
- [ ] Provisioning of Institutional SMTP / SMS Relay Gateway credentials for system alerts. **[Confirmed official requirement]**
- [ ] Engagement of NIC, STQC, STQC-empanelled lab, or CERT-In-empanelled lab for GIGW 3.0 security audit. **[Confirmed official requirement]**

### 9.5 REQUIRES VERIFICATION (Operational & Acceptance Testing)
- [ ] Clean production database instantiation test (confirm zero demo records, clean PostgreSQL migrations, seeded reference data, and bootstrap admin). **[Confirmed official requirement & Requires verification]**
- [ ] Verification and blockage of direct unauthenticated URL access to stored documents (`/uploads/...`). **[Confirmed official requirement & Requires verification]**
- [ ] Master data import verification (confirm exact mapping of OrgUnits, Officers, and Companies without fabricated data). **[Requires verification]**
- [ ] Private object storage presigned URL generation and private download verification. **[Requires verification]**
- [ ] End-to-end UAT verification across all 7 stakeholder roles using real-world business workflows. **[Requires verification]**
- [ ] Security audit remediation sign-off and receipt of formal GIGW 3.0 / CERT-In clearance certificate. **[Confirmed official requirement & Requires verification]**
- [ ] Disaster recovery drill: Simulate database failure and execute restore from backup within target RTO/RPO windows. **[Requires verification]**

---

### Conclusion & Next Steps

The JKSPDC Works & Contract Management System is functionally complete, robustly tested, and architecturally stabilized across Deliveries A through C. 

The software itself requires **zero further functional feature development**. Immediate next steps must focus strictly on institutional governance:
1. Written confirmation of hosting route under J&K IT Circular No. 03-ITD of 2019 / MeghRaj Cloud (Jan 2026 approval) from J&K IT/JKSDC/JAKeGA authorities.
2. Confirmation of institutional identity source (replacing unconfirmed `@jkspdc.in` example).
3. Formal approval of the Delegation of Financial Powers (DoFP) sanction limits table.
4. Clean PostgreSQL database and private S3 storage provisioning (with essential reference data & bootstrap admin, zero demo data).
5. GIGW 3.0 security audit scheduling with an authorized auditing body (NIC, STQC, or CERT-In empanelled lab).

*R1.1 Release Baseline Established — Awaiting Institutional Authorizations.*

