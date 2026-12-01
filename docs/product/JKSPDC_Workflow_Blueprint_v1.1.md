# JKSPDC Works & Contract Management System
## Master Workflow & Implementation Blueprint — Version 1.1

**Document status:** Corrected implementation baseline for controlled development  
**Prepared:** 5 November 2026  
**Organisation:** Jammu & Kashmir State Power Development Corporation Limited (JKSPDC)  
**Repository:** `D:\jkspdc-tracking-system`  
**Related documents:**  
- `docs/product/JKSPDC_Product_Definition_v1.0.md`  
- `docs/product/JKSPDC_Agent_Usage_Guide.md`

---

## Document authority and use

This document is the implementation-level interpretation of the JKSPDC Product Definition Document (PDD). It is intended to guide implementation agents and developers. It is not an approved JKSPDC procurement manual, delegation-of-powers document, statutory financial rulebook, records-retention schedule, or statement of official procedure.

Use the labels below throughout this document:

- **[EXISTING / REPORTED]** — reported by the repository audits or prior inspection. Verify against the current branch before relying on it.
- **[PRODUCT REQUIREMENT]** — required by the PDD and user requirements.
- **[DESIGN DECISION]** — the selected product/technical design for implementation.
- **[CONFIRM WITH JKSPDC]** — must remain configurable or informational until an authorised JKSPDC source confirms it.
- **[DEFERRED]** — deliberately outside the current delivery. Do not implement early.

### Fixed development rule

The goal is to complete the existing JKSPDC application into one integrated Works and Contract Management System. Do not replace it with a new application. Reuse functioning modules and preserve existing data, identifiers, files, user assignments, EWS fields, and useful behaviour.

This blueprint is the single workflow and implementation reference. Do not create additional competing architecture documents. New suggestions go into a short deferred-issues list unless they are necessary to satisfy an acceptance criterion or address a material security/data-integrity problem.

---

# 1. Product outcome

JKSPDC requires one work-centred system to register, administer, and monitor works from initial identification through approvals, procurement (where applicable), contract/package award, execution, finance, completion, and post-completion obligations.

The product must support:

- Hydropower and power-station works.
- Civil construction, repairs, and maintenance.
- Electrical and mechanical works, including equipment supply and SITC.
- Transmission, substations, and related infrastructure.
- IT, networking, and telecom works.
- Operations, maintenance, and AMC.
- Departmental/internal works that may have no tender or contractor.
- Mixed-discipline and multi-location works.

The platform is internal-first and contractor-friendly. JKSPDC staff must be able to record documents and events received physically or through official channels. Contractor portal participation is optional and must never be falsely implied when an officer enters a record on a contractor's behalf.

## 1.1 Product success test

An authorised JKSPDC officer must be able to create and find a Work, identify its owning unit and responsible employees, record approval references, connect relevant tender/procurement information, link one or more awarded contract packages, and navigate to the existing package execution workspace. As later deliveries are implemented, the same Work Detail must connect execution, inspection, correspondence, bills, payment, delays, completion, and post-completion obligations.

A departmental work must be valid without tender, contractor, LOA, contract package, or physical asset.

## 1.2 Non-goals

The initial product is not a full ERP, Enterprise Asset Management (EAM), GIS, e-procurement replacement, HR system, or financial accounting system. Do not introduce an arbitrary workflow designer, predictive AI, new infrastructure, or a technology-stack rewrite as a prerequisite for the core product.

---

# 2. Core domain concepts and relationship rules

The words **Work**, **Tender**, and **Contract/Package** refer to different business records. Do not use them interchangeably in the UI or database design.

## 2.1 Work — the JKSPDC undertaking

A Work is the business requirement or undertaking: what JKSPDC intends to do and why. A Work may exist before any tender or award. It is the principal record in the new Work Register and Work Detail.

Examples:
- Upgrade hydraulic powerpack systems at BHEP-I gates.
- Chenani Circular Road improvement.
- Installation of an EWS across multiple hydro facilities.
- Network or telecom upgrade at corporate offices.
- Internal departmental repair or maintenance activity.

A Work is not an asset, a contractor, or an awarded contract.

## 2.2 Tender — the procurement exercise

A Tender is a procurement event/record. It may cover one Work or several Works. It may lead to one or multiple awarded contract packages, or may be cancelled/retendered without award.

A tender record may contain NIT/tender reference, description, procurement method/category, publication date, bid dates, status, estimated value, and references to procurement documents. Detailed bid/evaluation workflows are Delivery B, not Delivery A.

## 2.3 Contract / Work Package — the awarded arrangement

The existing `Project` model is the compatibility starting point for the Contract/Package concept. Repository audits report that it represents an awarded contract/work order and contains contractual fields such as LOA, contractor, contract value, work type, WBS, phases, payments, and securities.

**[DESIGN DECISION]** Preserve the database model name `Project` in Delivery A. In product terminology, explain it as **Contract / Package (existing Project record)**. Do not rename the Prisma model, database table, IDs, API routes, or all existing UI in this delivery.

For Delivery A, a `Project`/Contract Package belongs to one parent Work when linked. It may remain unlinked temporarily for legacy compatibility. One Work can have multiple Projects/packages. A package can cover multiple locations/assets; package-to-location/asset mapping is a later capability.

Do not assume that one package belongs to multiple distinct Works unless an actual JKSPDC case requires it. The known EWS example can be represented as a procurement exercise associated with multiple Works, followed by project-wise packages linked to their respective Works.

## 2.4 Programme / Scheme — optional higher-level grouping

A Programme/Scheme may group multiple Works, funding, or a coordinated initiative. It is optional and not required for ordinary Work creation.

**[DEFERRED]** Do not add a dead-end Programme model in Delivery A unless the first approved use case requires Programme create/list/link functionality. The EWS multi-project arrangement must remain supported in the target design; implement Programme management in a later delivery with a usable workflow, not merely an unused table.

## 2.5 Organisation, employee, and responsibility concepts

Keep these distinct:

- **User/Employee:** a JKSPDC employee account; use the existing internal-user records.
- **Company:** an external firm/contractor.
- **Company representative:** a user acting for a company.
- **OrganizationUnit:** an official unit, such as a wing, circle, division, office, or other confirmed level.
- **EmployeePosting:** where an employee is officially posted, based on an order/effective dates where recorded.
- **WorkAssignment:** the employee's responsibility on a Work.
- **ProjectUser:** the employee's responsibility on one Contract/Package.
- **ProjectCompany:** the firm/consortium relationship for a Contract/Package.

An employee may be posted to one unit and assigned to Works owned by another unit. One employee can have multiple Work and Project assignments and different roles on different records.

## 2.6 Asset and Work Location

An **Asset/Facility** is a reusable JKSPDC facility, for example a power station, stage, dam, powerhouse, surge shaft, switchyard, substation, office, or transmission facility.

A **Work Location** is the place/site where a particular Work is performed. One Work can have multiple locations. A location entry must not be presented as a reusable Asset master unless it is actually linked to one.

**[DESIGN DECISION]** Delivery A may store simple Work-specific locations. Do not claim that a reusable Asset master or full Asset Management system exists until implemented. Reusable Assets/Facilities and package-to-multiple-location/asset relationships are a later, explicit capability.

## 2.7 Relationship summary

| Relationship | Cardinality / rule |
|---|---|
| Programme → Work | Optional; one Programme may group many Works. Deferred in Delivery A. |
| Work ↔ Tender | Many-to-many. A consolidated Tender may cover multiple Works; one Work may have multiple tenders over time. |
| Tender → Contract/Package | One Tender may produce multiple packages. Each package may link to its originating Tender. |
| Work → Contract/Package | One Work may have zero or many package records. A package links to at most one Work in Delivery A. |
| Work → Work Location | One Work may have zero or many location records. These are not Asset master records. |
| Work → Employee | Many-to-many through WorkAssignment, with role and effective dates/history. |
| Contract/Package → Employee | Existing ProjectUser relation; preserve. |
| Contract/Package → Company | Existing ProjectCompany relation; preserve. |
| Employee → Organisation Unit | Through EmployeePosting; preserve and reconcile actual schema. |
| Work/Package → Documents | Reuse existing Document/storage/versioning in Delivery B; do not invent raw file URL fields in Delivery A. |
| Contract/Package → Phase/Milestone/Payment/BG | Existing relations; preserve. |

### 2.8 Important consolidated procurement example

The system must be able to represent this case without duplicating a Tender record:

```text
Tender T-01 (one consolidated procurement)
   ├── associated with Work A
   ├── associated with Work B
   ├── associated with Work C
   └── associated with Work D

Tender T-01 produces:
   ├── Package P-01 → Work A
   ├── Package P-02 → Work B
   ├── Package P-03 → Work C
   └── Package P-04 → Work D
```

Each package retains its own LOA/agreement, value, contractor, locations, schedule, payment terms, securities, and obligations. Work-level summaries must not duplicate or misallocate package values.

---

# 3. End-to-end lifecycle architecture

The system has related but independent status dimensions. Do not create one giant status that attempts to describe Work, Tender, Contract, Milestone, Bill, and DLP simultaneously.

## 3.1 Work lifecycle (Delivery A)

Use the following Work states for the first implementation. These are product states, not official JKSPDC terminology. They must be configurable/renamable after institutional confirmation.

| State | Meaning | Allowed next states |
|---|---|---|
| `DRAFT` | Work record is being prepared. | `PROPOSED`, `CANCELLED` |
| `PROPOSED` | Work has been submitted for review. | `UNDER_REVIEW`, `DRAFT`, `CANCELLED` |
| `UNDER_REVIEW` | Work is under the relevant administrative/technical review process. | `APPROVED`, `PROPOSED` (returned), `CANCELLED` |
| `APPROVED` | The Work has been recorded as approved for the next applicable action. | `ACTIVE`, `ON_HOLD`, `CANCELLED` |
| `ACTIVE` | Procurement and/or implementation activity is underway. Tender/contract state remains separate. | `ON_HOLD`, `COMPLETED`, `CANCELLED` (with reason and authority recorded) |
| `ON_HOLD` | Work is suspended/paused by an authorised recorded decision. | `ACTIVE`, `COMPLETED`, `CANCELLED` |
| `COMPLETED` | Work-level planned scope/physical delivery is recorded complete. Package-specific post-completion duties may remain. | `CLOSED` |
| `CLOSED` | Work-level closure has been authorised after applicable linked obligations are discharged. | None |
| `CANCELLED` | Work has been formally cancelled; record/history remain. | None; reopening requires a separate authorised process, not direct status editing. |

Transition rules:

1. Every transition is a deliberate server-side action, not a date-triggered automatic change.
2. Record actor, timestamp, previous state, new state, and reason/remarks where required.
3. A normal edit endpoint must not bypass the transition table by accepting an arbitrary `status` value.
4. `UNDER_REVIEW` cannot be skipped in the defined path. The test path is `DRAFT → PROPOSED → UNDER_REVIEW → APPROVED`.
5. A transition from `ACTIVE` or `ON_HOLD` to `CANCELLED` requires an explicit reason and a permission distinct from ordinary edit access. The applicable authority is **[CONFIRM WITH JKSPDC]**.
6. `COMPLETED` does not imply `CLOSED`. DLP, warranty, AMC, final account, securities, or other applicable package obligations may remain.
7. Do not automatically set Work to `ACTIVE` merely because a Tender is published or a package is created. A user must record the appropriate Work transition.
8. Do not automatically set Work to `COMPLETED` merely because one package becomes complete; all relevant Work scope must be considered.

## 3.2 Tender lifecycle (record tracking)

Tender state is independent from Work and Project state. For Delivery A, support only basic record statuses such as:

`DRAFT → PUBLISHED → EVALUATION → AWARDED → CLOSED`

A tender may be `CANCELLED` from an applicable stage with recorded reason. `CLARIFICATION/PRE-BID` may be stored as a milestone/event or status where useful. This is not a complete procurement workflow and does not encode official JKSPDC procurement rules.

Detailed NIT, corrigenda, pre-bid, bid opening, evaluation, committee, approval, and award evidence is Delivery B.

## 3.3 Contract/Package lifecycle

The existing `ProjectStatus` enum and existing Project status behaviour are preserved in Delivery A. Do not add, remove, rename, or remap Project enum values in Delivery A.

In particular:

- Do not map existing `CLOSURE` to a new `WORK_COMPLETE` value without verifying every existing consumer and stored record.
- Do not add `SUSPENDED`, `TERMINATED`, `POST_COMPLETION_OBLIGATIONS`, or other new Project states as part of Delivery A.
- Do not change WBS baseline/dual-agreement behaviour in this delivery.
- Future physical-completion and post-completion states must be designed separately and added compatibly in Delivery B/C.

## 3.4 Parallel processes

Procurement, execution, finance, documents, and correspondence may overlap. The product must not force a rigid linear sequence such as “execution must finish before any bill is entered.” Payment eligibility and triggers are governed by each package's actual contract terms, not by a global phase gate.

Potential delay alerts are not an EOT decision or an authorised LD penalty. No automatic LD imposition.

---

# 4. User roles, responsibilities, and access

This is a product capability matrix, not an approved delegation-of-powers matrix. All actual approval authorities and financial/contract decision powers are **[CONFIRM WITH JKSPDC]**.

## 4.1 System roles (existing role labels to verify)

| Existing/reported role | Product capability |
|---|---|
| `ADMIN` | Technical administration and broad system oversight. Business approvals must still require explicit business permission/authority. |
| `MANAGEMENT` | Broad read/oversight access, subject to configured policy. |
| `NODAL_OFFICER` | Create/manage Works within assigned scope and permissions. |
| `SITE_ENGINEER` | Record technical/site information on assigned Works/packages. |
| `FINANCE_OFFICER` | Access assigned financial records and perform permitted financial workflow actions. |
| `CONTRACTOR` | Access only its own assigned package and specifically authorised information/actions. |

Existing `CustomRole` and `RolePermission` functionality should be reused where appropriate. Do not redesign the entire RBAC module in Delivery A.

## 4.2 Separate technical administration from business approval

An `ADMIN` role must not automatically imply authority to approve a bill, decide EOT/LD, approve a contract variation, or certify completion. Technical system permissions and business decision permissions are distinct. Delivery A only needs Work create/view/edit/assign/link/status permissions. Financial and contractual approval permissions are later capabilities subject to JKSPDC confirmation.

## 4.3 Work visibility policy for Delivery A

Enforce visibility on the server/API, not just by hiding menu items.

- `ADMIN`: broad Work and package visibility for system administration; no automatic business approval authority.
- `MANAGEMENT`: read-only cross-Work visibility if granted by current role permissions.
- `NODAL_OFFICER`: Works explicitly assigned to the officer, plus Works created by them. Do not infer all-unit access until JKSPDC confirms the unit-scoping policy (PDD confirmation item C9).
- `SITE_ENGINEER` and `FINANCE_OFFICER`: Works/package information only through explicit WorkAssignment or existing ProjectUser assignment and the applicable module permission.
- `CONTRACTOR`: limited parent Work summary only when assigned to at least one linked package; access to package details and records only for its own assigned Project/Company relationship.

**Two-contractor isolation is mandatory:** If Contractor X and Contractor Y have different packages under the same Work, X may see the Work's non-sensitive summary and its own package only. X must not see Y's package scope, value, bills, payments, documents, communications, or restricted procurement information. A URL/ID change must not bypass this rule.

Do not expose package counts, contractor names, or commercial aggregates to contractors if those reveal other contractors' information.

## 4.4 Employee posting versus Work assignment

The employee's official posting is retrieved from `EmployeePosting` and `OrganizationUnit` where a current posting exists. The assignment role is retrieved from `WorkAssignment`. Never use the posting designation as a substitute for the Work assignment role.

If an employee has no current posting, show “No current posting recorded”; do not invent a posting or unit. Historical posting rows must remain intact.

## 4.5 Staff-entered contractor documents (Delivery B)

When JKSPDC staff record a physical/email/official-channel submission:

- Record the actual submitting party and source/channel.
- Record the JKSPDC staff user as the person who entered it.
- Record a verifier separately where applicable.
- Do not label it as a contractor portal submission or contractor digital signature.

---

# 5. Work categories and disciplines

Do not assume all Works of one broad category follow the same technical process. A Work can involve multiple disciplines.

## 5.1 Classification

For Delivery A, retain compatibility with the existing work-type values where possible. The existing values reported in the codebase include:

- `CAPITAL_WORKS`
- `OPERATIONS_MAINTENANCE`
- `INFRASTRUCTURE`
- `ELECTRICAL_SITC`

Additional categories may be configured only when needed and must not break existing records. Do not silently change existing enum/string values.

Separately distinguish:

- **Work category/type:** the main business classification used for register filtering/reporting.
- **Discipline(s):** civil, electrical, mechanical, IT, telecom, hydro, instrumentation/control, etc. A Work may have multiple disciplines.
- **Execution template:** the future set of relevant fields/checklists/records activated for a discipline or combination of disciplines.

For Delivery A, a primary work category plus optional discipline tags is sufficient. Do not implement a full configurable template engine.

## 5.2 Work-type-specific capabilities (Delivery B/C design boundary)

| Work/discipline | Typical structured requirements when applicable |
|---|---|
| Civil | BOQ/items, quantities, measurement/MB references when contractually applicable, inspections, quality tests, RA measurements. |
| Electrical & Mechanical | equipment schedules, drawings, FAT, material receipt/inspection, installation, SAT, commissioning, test certificates. |
| IT/Telecom | supply/delivery, configuration/installation, testing, acceptance evidence, security/configuration handover, warranty/support. |
| O&M/AMC | planned service schedule, preventive visits, breakdown events, response/resolution time, service reports, renewal/expiry. |
| Hydro/EWS/multi-site | multiple facilities/locations, sensors/equipment, telemetry/integration, trial/commissioning, calibration, training and recurring maintenance. |
| Departmental/internal | internal responsibility, approvals, activities, resource/effort recording where required, completion evidence; no mandatory contractor/tender. |

Contractor participation, tendering, BOQ, MB, FAT/SAT, DLP, and AMC are conditional on the actual work and governing documents. Do not make them globally mandatory by category alone.

---

# 6. Work Register

## 6.1 Route

**[DESIGN DECISION]** New route: `/works`.

Preserve existing routes:

- `/projects` remains the existing Contract/Package register for compatibility.
- `/projects/new` remains available for existing authorised workflows during transition.
- `/projects/[projectId]` remains the existing Contract/Package workspace.

Add a clear “Works” navigation item. Do not remove “Projects” in Delivery A. Explain in the UI that Projects are awarded Contract/Package records in the existing application.

## 6.2 Register columns

Recommended default columns:

1. Internal Work Reference.
2. Work Title.
3. Work Category/Type.
4. Owning Organisation Unit.
5. Primary location (and “+N locations” when applicable).
6. Work Status.
7. Primary Responsible Officer (where assigned).
8. Tender reference/status (where visible and applicable).
9. Number of linked packages (subject to access permissions).
10. Last Updated.
11. Attention indicator only where based on real, available records.

Do not show an aggregate “Project Value” for a Work with multiple packages. In Delivery A, package values may be shown individually inside Contracts & Packages. Do not sum legacy floating-point financial fields or present an aggregate award value until monetary representation, currency, allocation, and access rules are defined and verified.

The Work may store an optional approved estimate in a suitable, explicitly defined monetary representation. Do not introduce a new financial calculation engine in Delivery A. If safe exact storage cannot be established for the current SQLite/Prisma stack, defer the estimate amount field and show the reference/date only.

## 6.3 Search and filters

Delivery A search must support fields actually linked and queried by the backend:

- Work reference and title.
- Work type/category and status.
- Owning unit.
- Assigned employee/responsible officer.
- Linked Tender reference.
- Linked Project/package code, LOA/work-order reference, and contractor/company name where the viewer is authorised to see it.
- Work location text where recorded.

Do not promise document-reference search until Work/Tender/Package document associations are implemented. Do not claim full-text PDF content search.

Useful quick filters: All Works, My Assigned Works, Draft, Awaiting Review, Approved, Active, On Hold, Delayed/Attention (only if supported by actual schedule data), Completed, Closed, and Unlinked Existing Projects (admin/authorised staff only).

## 6.4 Work creation

Keep the form short. Required at creation:

- Work title.
- Work category/type.
- Owning organisation unit.

Optional at creation:

- Description/objective.
- External/official reference, if already assigned.
- Responsible employee.
- Additional employees and assignment roles.
- Work-specific location(s).
- Priority.
- Planned dates.
- Linked tender (if one already exists).
- Approval/sanction references and dates, if available.

Never require at Work creation:

- Tender.
- Contractor/company.
- LOA/work order.
- Awarded Contract/Package.
- Asset.

The system must create a unique internal Work reference. This is not an official JKSPDC numbering convention. Official reference/numbering format is **[CONFIRM WITH JKSPDC]** and must be stored separately if supplied.

**Owning unit rule:** The form requires an owning unit as the initial product rule. The database relation should therefore be required for newly created Works if the actual reconciled OrganizationUnit model supports it. If no valid units exist, show a clear configuration blocker; do not seed invented JKSPDC units. If later JKSPDC confirms that some categories may be unassigned initially, make the field optional through an explicit product decision rather than allowing form/database mismatch.

---

# 7. Work Detail workspace

Route: `/works/[workId]`.

Work Detail is the authoritative context page for the Work. It must connect records rather than duplicate all existing package modules.

## 7.1 Persistent header

Show:

- Internal Work reference and optional official reference.
- Work title.
- Work type/category and discipline tags.
- Work status.
- Owning unit.
- Responsible employee/primary assignment, if any.
- Location summary.
- Role-appropriate actions.

Below the header, show linked Contracts/Packages as separate records, each with its own package code, existing Project status, contractor (if visible), contract value (if visible), and link to existing `/projects/[projectId]`.

## 7.2 Delivery A sections

| Section | Delivery A behaviour |
|---|---|
| Overview | Work description, classification, status, owner, responsible people, dates, location, linked record summary. |
| Approvals & Sanctions | Record references/dates and status/remarks only. No fake upload field or non-functional document link. |
| Procurement | List and link Tender records and related Works. Detailed bid/evaluation/corrigenda management is Delivery B. |
| Contracts & Packages | List linked existing Projects, link an existing unlinked Project, and open its existing detail page. Allow creating a new Project/package from the Work context using the existing project creation flow with Work context prefilled, subject to existing required fields. |
| People & Responsibilities | WorkAssignment list, assignment role/effective status, assigned-by, and current posting when available. |
| Activity & Audit | Append-only Work events for creation, edits to tracked fields, status changes, assignments, tender links, and package links. |

Use real empty states. A section that has no data must explain what can be added next. Do not render buttons or upload controls that do nothing.

## 7.3 Later sections (do not implement in Delivery A)

Scope/BOQ/deliverables; detailed WBS/execution; inspection/quality; bills/finance; delay/EOT/LD; full documents/correspondence; commissioning/completion/handover; DLP/warranty/AMC; full audit/compliance reports are Delivery B/C. Existing Project detail modules remain reachable and functional during the transition.

---

# 8. Data model and schema direction

This section states the logical design. It is not permission to paste example Prisma models blindly. The current repository, exact live database DDL, generated Prisma Client, and actual relations must be inspected before editing the schema.

## 8.1 Mandatory precondition: reconcile OrganizationUnit and EmployeePosting

[EXISTING / REPORTED] The baseline report states that the active SQLite database contains 10 `OrganizationUnit` rows and 0 `EmployeePosting` rows, while the source `prisma/schema.prisma` does not define these models. Earlier reports conflict about generated Prisma Client delegates and whether the experimental API routes are active. Treat the present runtime/repository as authoritative and verify again.

Before any schema operation:

1. Confirm the active database path and whether `dev.db` is in WAL mode.
2. Create a fresh consistent backup using the SQLite online backup mechanism; validate it with `PRAGMA integrity_check`.
3. Inspect the exact `CREATE TABLE`, indexes, constraints, and foreign keys for `OrganizationUnit` and `EmployeePosting` from the active database (`sqlite_master` / `PRAGMA table_info` / `foreign_key_list` / `index_list`).
4. Compare those exact definitions with the current Prisma schema and generated Client.
5. Reconcile the schema from actual DDL/verified source code. Do not use the illustrative or guessed field list from Blueprint v1.0 as evidence.
6. Apply and test schema changes against a separate copy of the backed-up database first.
7. Compare table/row counts and run integrity/foreign-key checks before any change to the active development database.

Never run `prisma migrate reset`, `prisma db push --force-reset`, destructive sync, or an unreviewed migration against the active database. Do not delete or recreate the organisation tables. Preserve the existing 10 rows and all uploaded files.

If exact reconciliation cannot be established, stop database changes and report the blocker. Do not guess the schema.

## 8.2 Logical models required for Delivery A

The following is the logical target. Field names/types must be adapted to the verified current Prisma schema and SQLite capabilities.

### Work

Minimum concepts:

- `id` (stable primary key).
- `workReference` (unique internal reference generated safely; not official JKSPDC numbering).
- `officialReference` (optional external/official reference).
- `title` (required).
- `description` (optional).
- `workType` / `workCategory` (required; preserve compatibility with existing values where possible).
- `status` (Work status model in Section 3.1).
- `priority` (optional, configurable).
- `owningUnitId` (required for new Work under the product rule in Section 6.4, relation to verified OrganizationUnit).
- `originatingUnitId` (optional; use only if actually required/available).
- `createdById` (relation to User; retain actor attribution).
- planned start/end (optional).
- administrative approval reference/date/remarks (optional metadata only in Delivery A).
- technical sanction reference/date/remarks (optional metadata only in Delivery A).
- archived flag/date if the existing archive convention supports it.
- created/updated timestamps.

Do not add `responsibleUserId` as a second independent source of truth if primary responsibility is already managed by WorkAssignment. Use an `isPrimary`/assignment role rule within WorkAssignment to designate the primary responsible officer, with server-side validation that only one active primary assignment exists per Work.

### WorkAssignment

Minimum concepts:

- `id`, `workId`, `userId`.
- `assignmentRole` (e.g. Responsible Officer, Technical Lead, Site Contact; configurable labels, not official designations).
- `isPrimary` (at most one active primary assignment per Work).
- `assignedAt`, `assignedById`.
- `endedAt` and `endedById` (or equivalent) for ending an assignment.
- optional remarks.

Only eligible internal employee accounts may be assigned as JKSPDC employees. Verify the actual `User` discriminator/fields before implementing this check. Do not accept contractor accounts as internal Work assignees.

Do not physically delete assignment history when an assignment ends. Use an end-date/deactivation action and record an audit event. If the same employee is later reassigned, create a new assignment history row.

### WorkLocation

For Delivery A, optional Work-specific place records:

- `id`, `workId`, `name`.
- optional description/district/area/reference.
- timestamps and an archive/end state if needed.

This is not an Asset master. Do not imply reuse across Works. Reusable Asset/Facility master and package-to-multiple-location mapping are deferred.

### Tender

A distinct procurement record:

- `id`, unique/internal reference or tender number as appropriate.
- tender reference/NIT number (optional until known).
- title/description.
- publication date (optional).
- estimated value only if stored with a safe, explicit currency/precision representation.
- basic record status.
- optional remarks and timestamps.

Detailed bidders, bid submissions, corrigenda, evaluation, committee decisions, and tender documents are Delivery B.

### WorkTenderLink (join)

A join model linking `Work` and `Tender`:

- `id`, `workId`, `tenderId`.
- optional scope/allocation remarks.
- created by/date.
- unique constraint on `(workId, tenderId)` if only one active link of that pair is allowed.

This is essential: do not put a single mandatory `workId` directly on Tender. One Tender must be linkable to multiple Works, and one Work may have multiple Tender records.

### Project additions (minimal)

Preserve the existing `Project` model, IDs, fields, indexes, status enum, relations and API behaviour.

- Add nullable `workId` relation to `Work` for backward compatibility. Each linked Project belongs to one Work in Delivery A.
- Add nullable `tenderId` relation to `Tender` for its originating procurement exercise, if the verified business model/schema supports one originating Tender per package.
- Do not migrate or force-link existing Project records automatically.
- Do not add or alter package status enum values in Delivery A.

If later evidence demonstrates that one awarded Project/package must be linked to multiple distinct Works, introduce a dedicated WorkProject join with allocation/visibility rules as a separate reviewed change. Do not silently stretch `workId` to mean something else.

### WorkAuditEvent

A durable append-only audit/event record:

- `id`, `workId`.
- `eventType` (e.g. WORK_CREATED, WORK_UPDATED, STATUS_CHANGED, ASSIGNMENT_ADDED, ASSIGNMENT_ENDED, TENDER_LINKED, PACKAGE_LINKED, PACKAGE_UNLINKED).
- actor user ID where retained, plus actor display-name snapshot to preserve attribution if the user account is later archived.
- timestamp.
- related record type/ID where applicable.
- previous/new status for status events.
- changed-field summary/details stored in a safe serialised form compatible with the current database.
- reason/remarks where appropriate.

Audit events are append-only from application APIs: no ordinary edit/delete endpoints. Work deletion must not cascade-delete events. Record creation, status transitions, assignment changes and relationship changes must write their audit event in the same database transaction as the business change where supported.

## 8.3 Programme and Asset models

**[DEFERRED]** Do not add unused Programme or Asset models in Delivery A without corresponding usable workflows and acceptance tests. Programme grouping is a target capability for coordinated cases such as EWS. Reusable Asset/Facility management is a target capability for recurring works at BHEP, USHP-II, Parnai, offices, substations, and other facilities. Implement each when its user workflow, cardinalities, ownership, duplicate handling, and screen/API behaviour are specified.

## 8.4 Money and values

- Do not use a new floating-point field for financial amounts if exact rupee/paise values are required.
- Verify what the active SQLite/Prisma versions support for exact storage before introducing a new monetary column. Choose one representation, currency code, and API serialization rule and document it.
- Do not silently convert or rewrite existing `Project.contractValue` fields in Delivery A.
- Show linked package values individually using the existing field and its existing meaning. Do not aggregate multiple package values until currency, precision, shared allocation, and contractor visibility are addressed.
- Work approved estimate amount may be deferred if a safe exact representation cannot be implemented without broad financial work. Approval reference/date can still be recorded.

## 8.5 Referential actions and record retention

Do not use automatic cascade deletion for Work-related historical, commercial, or audit records. Use restrictive deletion and controlled archive/soft-delete. A Work with related Tender links, packages, assignments, locations or audit events must not be hard-deleted through ordinary application actions. Historical assignments and audit events must remain available. Any exceptional permanent deletion policy requires JKSPDC records-retention confirmation and explicit approval.

---

# 9. Legacy Project integration and transition

This section closes a gap in Blueprint v1.0: adding nullable `Project.workId` does not automatically make existing Projects visible in `/works`.

## 9.1 Existing unlinked Projects

Existing Project records will initially have `workId = null`. They remain fully accessible through `/projects`.

Delivery A must provide an authorised **Unlinked Existing Projects** view or equivalent controlled workflow. It must allow an authorised officer to:

1. Search/filter existing Projects where `workId` is null.
2. Open and inspect the existing Project.
3. Create a new Work to represent its parent undertaking, or select an appropriate existing Work.
4. Link the Project to that Work after confirmation.
5. Preserve the original Project ID and all project-related records and files.
6. Record the linking action in Work audit history (and equivalent existing audit mechanism if available).

Do not automatically create parent Works for all old Projects, because the source records may not contain enough information to infer the true parent Work, owning unit, approval history, or official references. Do not invent missing values.

## 9.2 New package creation from Work Detail

The Contracts & Packages section must provide an authorised “Create Contract/Package” action that opens/reuses the existing Project creation flow with the current Work ID carried as a validated context parameter. After successful creation, the new Project must be linked to that Work.

The existing `/projects/new` route remains available for compatibility. A Project created without Work context remains unlinked and appears in the Unlinked Existing Projects workflow. Do not force dummy Work links or fabricate Work records.

## 9.3 No duplicate project register

`/works` is the register of business undertakings. `/projects` remains the compatibility register of awarded Contract/Package records. The two screens must have clear labels and cross-links. Do not create a second disconnected representation of the same Project.

---

# 10. Delivery A — Integrated Work Register and Work Detail foundation

## 10.1 Outcome

An authorised JKSPDC user can create, search, classify, assign, and open a Work. The Work Detail shows its ownership and responsibility, basic approval references, linked Tender records, linked existing Project/package records, and audit events. Existing Project functionality remains intact.

## 10.2 Included implementation scope

1. Reconcile `OrganizationUnit` and `EmployeePosting` against exact active DB structure before schema work.
2. Add the minimum required Work-related schema described in Section 8, adapted to verified existing models and naming conventions.
3. Add `WorkTenderLink` (many-to-many) and optional `Project.tenderId` for package origin, where verified.
4. Add nullable `Project.workId`; preserve all old Project records unlinked.
5. Add `WorkAssignment`, optional WorkLocation, and append-only WorkAuditEvent.
6. Add API routes for Work listing/creation/detail/update, explicit status transition, assignments (add/end), Tender listing/creation/linking, linking/unlinking package records with audit events, and listing unlinked existing Projects.
7. Add `/works`, `/works/new`, and `/works/[workId]` pages.
8. Add Work navigation while preserving Projects navigation.
9. Enforce server-side permission and record-level visibility for every new API and page.
10. Reuse current UI components, design tokens, employee/company selectors, document conventions, and current institutional visual style where appropriate.
11. Focused automated tests for core Work CRUD, transition validation, assignment history, tender cardinality, package linking, legacy preservation, and contractor isolation.

## 10.3 Delivery A screen requirements

### Work Register `/works`

- Searchable/filterable table; pagination or equivalent for larger record sets.
- Columns from Section 6.2.
- Role-appropriate create/open/link actions.
- Correct access-scoped results from server queries.
- Useful loading, error, and empty states.
- “Unlinked Existing Projects” workflow for authorised internal users.
- No fake attention/delay indicators unless supported by actual linked records.

### Work Creation `/works/new`

- Required: title, work category/type, owning unit.
- Optional: description, official reference, priority, dates, responsible assignment, locations, approval reference/date.
- No required tender, contractor, LOA, asset, package, or contract value.
- Internal Work reference generated safely and uniquely on the server.
- Input validation and duplicate protection.

### Work Detail `/works/[workId]`

Sections in Delivery A:

1. Overview.
2. Approvals & Sanctions (references/dates/remarks only).
3. Procurement (Tender records and Work-Tender links only).
4. Contracts & Packages (linked Projects, create package, link existing unlinked Project, open existing package workspace).
5. People & Responsibilities (Work assignments plus posting if recorded).
6. Activity & Audit (append-only events).

Do not display operational tabs as functional if they are not implemented. A small “Available in the next operational delivery” explanation is acceptable; avoid a wall of disabled tabs.

## 10.4 Suggested API contract (adapt to existing route conventions)

The following is a functional checklist, not a requirement to create exactly these URLs if the existing codebase has a better consistent convention.

- `GET /api/works` — access-scoped list/search/filter.
- `POST /api/works` — create Work and initial audit event.
- `GET /api/works/[workId]` — access-scoped Work detail and authorised summaries.
- `PATCH /api/works/[workId]` — editable non-status fields only; write audit event.
- `POST /api/works/[workId]/status` — validate transition and record event.
- `GET /api/works/[workId]/assignments` — list active/historical assignments as permitted.
- `POST /api/works/[workId]/assignments` — add assignment and audit event.
- `POST /api/works/[workId]/assignments/[assignmentId]/end` — end assignment and audit event; do not delete history.
- `GET /api/tenders` / `POST /api/tenders` — basic tender record operations, if included in Delivery A UI.
- `POST /api/works/[workId]/tenders` — create/link or link existing Tender with correct many-to-many join and audit event.
- `GET /api/works/[workId]/packages` — authorised linked Project summaries.
- `POST /api/works/[workId]/packages` — create/link package in Work context or link existing unlinked Project.
- `GET /api/works/unlinked-projects` — authorised unlinked Project queue.

The server must not trust a Work ID, Project ID, company ID, role, actor ID, or user identity supplied by the browser without checking it against the authenticated session and database relations.

## 10.5 Explicit exclusions from Delivery A

- PostgreSQL migration, Redis, Docker, Kubernetes, Nginx, or new hosting infrastructure.
- Full Programme management.
- Reusable Asset/Facility master or GIS.
- Detailed tender/bidder/evaluation/corrigenda workflow.
- Work/Package document upload/versioning changes and provenance fields (reuse current existing Project documents; new Work-level document association is Delivery B).
- BOQ, Measurement Book, inspections, NCR, FAT/SAT, equipment schedules, or work-type template engine.
- New financial formula/tax/retention/LD calculation engine.
- New Project status enum or mapping of existing statuses.
- EOT/variation/LD decision workflows.
- Completion, DLP, warranty, AMC and security-release workflows.
- Dashboard redesign, chat redesign, unrelated lint cleanup, or broad refactoring.
- Removal of existing `/projects` features or old Project records.

## 10.6 Acceptance tests

All tests should use a separate test database/fixture or a disposable clone. Do not create fake records in the live development database merely to satisfy tests.

| ID | Scenario | Pass condition |
|---|---|---|
| A1 | Departmental Work | Create a Work with no Tender, contractor, LOA, Project/package, or Asset. It appears in `/works` and its detail opens. |
| A2 | Minimal creation | Title, category, and owning unit are required; no tender/contractor/LOA/asset is required. Unique internal reference is generated. |
| A3 | Work status path | `DRAFT → PROPOSED → UNDER_REVIEW → APPROVED` succeeds; a skipped/invalid transition is rejected server-side. Every transition records actor, timestamp, old/new status and reason as applicable. |
| A4 | Tender covers multiple Works | One Tender can be linked to Work A and Work B without duplicate Tender records. One Work can have multiple Tender records. |
| A5 | Tender produces packages | One Tender can be linked to multiple existing Project/package records. Each package has its own optional parent Work and originating Tender. |
| A6 | Multiple packages under one Work | Link two existing Projects to one Work; both appear separately with their own identifiers and individual values. No ambiguous aggregate value is shown. |
| A7 | Work assignment | Assign three internal employees with different assignment roles. Display their recorded current organisation posting separately. If no posting exists, show that none is recorded. |
| A8 | Assignment history | End an assignment and add a new assignment later. Old assignment and audit event remain visible to authorised users. |
| A9 | Legacy Project preservation | Existing Project opens from `/projects` with all its original fields, phases, milestones, payments, BGs, documents, ProjectUsers and ProjectCompanies intact. |
| A10 | Legacy Project linking | An unlinked existing Project appears in the authorised unlinked queue and can be linked to a Work without changing its ID or child records. |
| A11 | Work Detail package creation | Creating a package from Work Detail links it to that Work; existing `/projects/new` compatibility path still works. |
| A12 | Contractor isolation on same Work | Contractor X is assigned Package A; Contractor Y is assigned Package B under the same Work. X can see only the limited Work summary and Package A; X cannot see Package B or its commercial/restricted records, including via URL/API ID substitution. Reverse for Y. |
| A13 | Employee scoping | A Nodal Officer sees Works they created or are explicitly assigned to. Unit-wide visibility is not assumed until C9 is confirmed. |
| A14 | Audit events | Create/edit/status/assignment/tender/package link actions create durable events with correct actor and timestamp; ordinary APIs cannot edit/delete those events. |
| A15 | Schema/data preservation | Test database has all original table records and uploaded files preserved; database integrity and foreign key checks pass. No destructive schema operation was used on the only copy. |
| A16 | Build and regression | Production build succeeds; focused tests pass; existing `/projects`, login/session, project detail, documents and payment regression checks remain functional. |

Delivery A is not complete merely because the build passes. All applicable acceptance tests must pass, and the product owner must be able to use the actual Work Register and Work Detail flow.

---

# 11. Delivery B — Operational management (design boundary only)

Do not implement in Delivery A.

Delivery B connects detailed procurement and contract administration to Work Detail and the existing package workspace. It includes:

- Tender details, NIT, corrigenda/addenda, pre-bid, bid opening/evaluation, committee records, recommendations, approvals and outcomes.
- Package scope, BOQ/items/quantities or non-BOQ deliverables; controlled revisions.
- Contract-specific start/commencement basis, completion periods, schedules, payment milestones, securities and obligations derived from governing contract records.
- Work-type-aware execution templates and composable discipline support.
- Dependency-aware schedule/CPM/PERT; preserve baselines and revisions.
- Dated inspection history, checklists, observations, test results, photos, NCR and closure evidence.
- Civil Measurement Book references/entries and joint measurements only where required by the contract and approved process; do not force MB on E&M, IT, supply or AMC.
- E&M/IT equipment/material schedules, FAT, receipt/inspection, installation, SAT, commissioning and acceptance records.
- Incoming/outgoing correspondence and document provenance: actual submitting party, source/channel, received date, document date, entered by, verified by, version and access classification.
- Bills/RA bills/final bill, payment schedules, finance verification, server-side calculations and voucher/payment references using approved rules.
- BG/security submission, verification, renewal, amendment, invocation, expiry and release history.
- Delay events, evidence, party attribution, EOT request/decision, variation/change orders and LD assessment/decision. No automatic LD imposition.
- AMC/O&M recurring service schedules, visits, response and resolution records.
- Actionable notifications and operational reports.

Acceptance examples: a civil package with BOQ/MB where applicable; an E&M gate/hydraulic package with FAT/material receipt/SAT/commissioning; an IT/telecom or AMC package; and a mixed multi-location EWS package. Verify that each receives suitable controls without being forced into one identical workflow.

---

# 12. Delivery C — Completion, post-completion and readiness (design boundary only)

Do not implement in Delivery A or B unless an explicitly approved dependency requires a small part.

Includes:

- Physical completion/commissioning records.
- Trial run and performance acceptance where contractually applicable.
- Punch list/defect rectification and closure evidence.
- Completion and taking-over/handover certificates.
- As-built documents, O&M manuals, training and asset handover where applicable.
- Final account/final bill and outstanding recovery checks.
- DLP/warranty schedules, start/end basis and defect reports/resolution.
- AMC/service obligations and renewal/expiry.
- Calibration, preventive service and response-time obligations for relevant systems such as EWS.
- BG/security/retention release or invocation tracking tied to contractual conditions and authorised decisions.
- Closure checklist and authorised final closure.
- Compliance/audit reports, backup/restore verification, access review and production-readiness gate.

Acceptance example: EWS-style scope with installation/commissioning, uninterrupted trial run, warranty/DLP, recurring AMS visits and response commitments. Physical commissioning must not automatically close the contract while obligations remain.

---

# 13. Confirmation register — do not invent institutional rules

| ID | Matter | Current treatment |
|---|---|---|
| C1 | Official Work numbering/reference format | Internal unique reference generated by system; official number is optional and separately stored. Confirm official convention. |
| C2 | Work category and discipline taxonomy | Preserve current values; additional categories/disciplines configurable. Confirm official taxonomy. |
| C3 | Organisation hierarchy | Reconcile exact existing data; confirm names/types/levels with JKSPDC. |
| C4 | Delegation of powers/approval authorities | Do not hard-code; authorised matrix must be supplied/confirmed. |
| C5 | Mandatory records by work type/value/category | Conditional/configurable; confirm official requirements. |
| C6 | Tax, GST-TDS, TDS, labour cess, retention, advances and other deductions | No assumed statutory rule; use approved contract- and law-validated rules only. |
| C7 | LD basis/rate/cap and EOT entitlement | Record contract terms and authorised decisions; do not rely on defaults as JKSPDC policy. |
| C8 | Retention, archive, permanent deletion | Soft archive and preserve by default; confirm retention/destruction rules. |
| C9 | Nodal Officer visibility | Explicit assignment/creator scope in Delivery A; unit-wide visibility only after confirmation. |
| C10 | MB, joint measurement, inspection, FAT/SAT and evidence formats | Configure by discipline/contract when approved. |
| C11 | Employee posting effective dates/order rules | Preserve records; confirm authoritative HR process. |
| C12 | BG claim period/validity requirements | Store actual instrument/contract dates; do not invent minima. |
| C13 | Production hosting, identity, email/SMS, file scan, backup/DR and security operations | Separate deployment decision and readiness gate. |
| C14 | EWS-specific obligations | Use actual EWS contract documents; reconcile conflicting clauses and document precedence rather than guessing. |
| C15 | Direct procurement/nomination/limited tender criteria | No automatic bypass rules; record procurement method and confirmed authority. |
| C16 | Priority classifications | Optional configurable labels; do not represent defaults as official policy. |

### Contract document precedence

Where GCC, SCC, technical specifications, BOQ, LOA, agreement, corrigenda, or amendments appear inconsistent, the system must store the source documents and the authorised recorded interpretation/decision. It must not autonomously decide legal precedence. For the EWS example, known differences in commencement basis, PBG basis, DLP start, and service-visit/response provisions remain unresolved until the executed contract and competent authority establish the governing interpretation.

---

# 14. Existing application preservation and engineering safeguards

## 14.1 Existing stack and capabilities

[EXISTING / REPORTED] The repository is a Next.js App Router / React / TypeScript application using Prisma and an active SQLite development database. The existing application includes project/contract records, users, companies, assignments, phases, milestones, documents, payments, bank guarantees, delay records, communications, notifications, archive, and role/permission functionality. Better Auth database-backed sessions were reported implemented in Increment 1.

Verify the current branch and actual code before changes. Do not assume a prior agent report is proof of current behaviour.

## 14.2 Preserve existing data and behaviour

Preserve:

- All existing User, Account, Session and Company records.
- All Project IDs, fields, status values and existing relations.
- ProjectUser and ProjectCompany mappings.
- Phases, Milestones, PERT nodes, documents, payments, BGs, delay and communication records.
- EWS-specific Project fields (including `isEwsProject` and the existing EWS flags/threshold fields).
- OrganizationUnit and EmployeePosting tables/data.
- Physical uploaded files and storage references.
- Existing login/session and server-side access enforcement.

Do not reset users/passwords, recreate records, change Project IDs, remove the `/projects` workspace, or replace existing working modules.

## 14.3 Database safeguards

- Create a fresh online SQLite backup before every schema/data-changing task.
- Validate backup integrity and verify the backup can be opened/read.
- Work against a separate database copy first.
- Record before/after table counts and run SQLite integrity and foreign-key checks.
- Do not use `migrate reset`, `db push --force-reset`, destructive synchronisation, or an unreviewed migration.
- Do not combine PostgreSQL migration with Delivery A.
- Keep uploads/backups outside source-code commits unless intentionally managed through an approved file process.

## 14.4 Code and test discipline

- Read the exact files and current schema before changing them.
- Keep changes limited to the acceptance criteria for the current delivery.
- Add focused automated tests for each new capability; do not wait until final deployment to introduce tests.
- Test server-side access, not only visual hiding.
- Keep existing repository-wide lint backlog separate; do not mix unrelated cleanup into Delivery A.
- Run production build and the critical regression paths.
- Report files changed, DB operations, backup location, tests/results, and unmet acceptance criteria.

## 14.5 Agent stopping rules

1. One bounded implementation task at a time.
2. Do not repeat a full architecture audit after every task.
3. Do not expand scope based on optional agent suggestions.
4. If a real contradiction blocks implementation, report the exact conflict and propose the smallest correction. Do not silently improvise.
5. If a destructive or uncertain database change is required, stop before applying it to the live database.
6. Completion is determined by acceptance tests and product-owner review, not by a self-declared “no blockers” statement.
7. Do not automatically generate the next phase or feature list. Stop at the defined delivery boundary.

---

# 15. Delivery A execution sequence (one delivery, four internal steps)

These are implementation steps inside Delivery A, not separate planning/audit phases.

### A0 — Safe data foundation

Verify Git branch/working tree, fresh database backup, exact organisation table definitions, generated Prisma Client state, uploaded files, and test database. Reconcile schema only from verified DDL. Test additive schema changes against a cloned database. Do not proceed with live DB modification if reconciliation is uncertain.

### A1 — Work Register

Implement Work creation, Work listing/search/filter, Work status handling, owner unit, and safe server-side permissions. Add tests.

### A2 — Work Detail and integration

Implement overview, approval reference metadata, assignments, Tender-to-Work links, linked Project/package view, creation of a package from Work context, unlinked legacy Project linking, and audit history. Add tests.

### A3 — Acceptance and regression

Run all Delivery A acceptance tests. Verify old `/projects` flows and critical project modules. Verify contractor X/Y isolation under the same Work. Verify data preservation and build. Provide screenshots of Work Register and Work Detail. Stop when the criteria pass or report exact blockers.

---

# 16. Final product acceptance statement

The JKSPDC Works and Contract Management System is successful when an authorised officer can use one coherent Work-centred system to identify, assign, administer, and monitor different categories of works from initiation through procurement (where applicable), contract execution, finance, completion, and post-completion obligations. It must support mixed work types and multi-location/package cases; provide accurate role- and record-level access; preserve source, receipt, entry, verification and decision history; and retain the useful existing application's records and functionality.

**Implementation instruction:** Follow this blueprint and the PDD. Implement Delivery A only when instructed. Do not interpret the existence of this document as permission to implement Deliveries B or C.

**End of Blueprint v1.1**
