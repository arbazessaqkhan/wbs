# JKSPDC Works & Contract Management System
## Product Definition Document (PDD)

**Document version:** 1.0  
**Status:** Working product baseline for implementation  
**Prepared:** 5 November 2026  
**Organisation:** Jammu & Kashmir State Power Development Corporation Limited (JKSPDC)  
**Purpose:** Define the product outcome, core records, workflows, user experience, controls and delivery boundaries for the existing JKSPDC tracking application.

> **Status and authority note:** This is a product-design baseline derived from the requirements and example records discussed so far. It is not an approved JKSPDC procurement manual, delegation of powers, financial rulebook, records-retention schedule or statement of statutory procedure. Where formal JKSPDC rules, approval authorities, financial formulas, record-retention periods or mandatory stages are not confirmed, the product must support configuration and the relevant point must be confirmed by JKSPDC before it is made mandatory.

---

## 1. Executive summary

JKSPDC needs one integrated digital system to register, administer and monitor works across their lifecycle: initial requirement and approvals; procurement and tendering where applicable; award and contract administration; execution and inspection; financial administration; completion and handover; and post-completion obligations such as DLP, warranty and AMC.

The product must support hydropower-related works, civil works, electrical and mechanical works, IT and telecom works, O&M/AMC, and departmental works performed without an external contractor. It must not force every work into the same process.

The existing application is the starting point. The product is to be completed by preserving and improving useful existing modules, connecting them into a coherent work-centred experience, and adding only the missing capabilities. A rewrite is not the default approach.

**Product proposition:** every work has one authoritative digital record. Related tenders, contract packages, employees, contractors, locations/assets, documents, milestones, inspections, correspondence, delays, bills, payments and completion obligations are connected to that record and traceable through an audit history.

## 2. Product vision and outcomes

### 2.1 Vision

Provide JKSPDC officers and authorised external participants with a reliable, role-appropriate view of what each work is, who is responsible, what has been approved, what must happen next, what is delayed, what has been submitted or verified, what has been paid, and what obligations remain before closure.

### 2.2 Intended outcomes

1. A single searchable register of JKSPDC works and awarded contracts/packages.
2. Clear separation between a business work, its procurement/tender record and its awarded contract/package.
3. A central work-detail page connecting lifecycle information rather than presenting isolated modules.
4. Responsibility and access based on official organisation posting, work assignment and project/contract-specific role as distinct concepts.
5. Work-type-aware execution and evidence requirements.
6. Financial and contractual tracking based on the actual contract terms and authorised decisions.
7. Complete document provenance, action history and traceability.
8. Visibility of post-completion obligations until they are actually discharged.

### 2.3 Measures of success

- An authorised officer can find a work quickly using reference, title, work type, unit, location, contractor or status.
- A user can move from a work to its tender, contract/package, milestones, bills, documents and outstanding obligations without searching separate unrelated modules.
- Departmental works can exist without a tender, contract or contractor.
- One work can have multiple tender records, contract packages and locations where applicable.
- Contractors cannot see another contractor's work or documents unless explicitly authorised.
- An action can be attributed to the actual user, with its date/time and source/evidence.
- The system does not automatically impose contractual penalties or infer official approvals from elapsed dates.

## 3. Product principles and boundaries

### 3.1 Principles

- **Work-centred:** the Work Register and Work Detail are the principal navigation and context.
- **One source of truth:** avoid duplicate entry; link records and documents to the correct work and package.
- **Internal-first, contractor-friendly:** JKSPDC staff can operate the system even when a contractor does not use a portal.
- **Configurable by work type:** use a common core with different applicable execution controls.
- **Contract-led:** dates, payment events, securities, warranty, DLP, service visits and obligations are recorded from the governing contract documents and authorised amendments.
- **Traceable:** retain a history of submissions, receipt, entry, verification, approval, revision and decisions.
- **Least privilege:** access follows user identity, role, organisation and assignment.
- **Preserve before extending:** existing data and working features must not be discarded during incremental development.
- **Institutional UX:** sober, readable, accessible, table-first where appropriate; avoid a decorative, card-heavy consumer/SaaS appearance.

### 3.2 Explicitly out of scope for the initial product baseline

- A full Enterprise Asset Management (EAM) or Geographic Information System (GIS) suite.
- AI-based prediction of project outcomes or automatic contractual decisions.
- A visual workflow designer for arbitrary process modelling.
- Replacement of JKSPDC's official financial, procurement, HR or document-management systems unless separately approved.
- Automatic determination of statutory tax rates, deductions, LD, EOT entitlement or approval authority without an approved rule source.
- Mandatory contractor digital participation for every work.
- A forced migration to PostgreSQL bundled with feature redevelopment.

These may be considered later; they must not delay the core work-management product.

## 4. Core domain model

The product must distinguish these concepts even if the current database uses older names internally.

### 4.1 Programme / Scheme (optional)
A higher-level grouping for related works, funding or a coordinated initiative. It may contain multiple Works. Not every Work needs a Programme.

### 4.2 Work (the business undertaking)
The central JKSPDC record describing what is to be done and why. It may exist before procurement or contract award. It can be departmental, procurement-based, or split into multiple packages/contracts.

Suggested data: Work ID/reference; title; description/objective; work type; owning department/organisation unit; originating unit; proposal/reference; administrative approval details; technical sanction details; estimate/budget references where applicable; funding/source where confirmed; priority; planned dates; work status; responsible JKSPDC officer; linked programme; locations/assets; tags and key documents.

### 4.3 Tender / Procurement record (optional)
A record of a procurement exercise associated with a Work or group of Works. It stores NIT/tender reference, dates, tender documents, corrigenda/addenda, pre-bid records, bidder/evaluation information, approvals, recommendation and outcome. Procurement stages must be configurable and must not be treated as official approval rules until confirmed.

A procurement exercise may lead to one or more awarded packages. A consolidated procurement may be associated with multiple Works or locations.

### 4.4 Contract / Work Package
The awarded agreement, LOA/work order or administratively recognised package that defines a particular scope, value, parties, time and contractual obligations. The existing `Project` model currently performs much of this role and should be retained as the compatibility starting point rather than destructively replaced.

Suggested data: contract/package ID; reference; linked Work; linked tender (if any); LOA/work-order reference and date; agreement reference/date; contractor/consortium parties and shares; contract value and tax treatment fields as approved; scope; BOQ or schedule of rates; start/commencement basis; completion period/date; contract documents; Engineer-in-Charge/JKSPDC responsible officers; contract status; securities; payment terms; warranty/DLP/AMC and other obligations.

### 4.5 Asset and Work Location (optional, many-to-many)
An Asset/Facility may represent a power station, stage, dam, powerhouse, surge shaft, switchyard, office, substation or other facility. A Work Location represents a physical place or site for the work. One work/package can cover multiple locations/assets; one asset can have multiple works over time. Some works (for example, office IT or a corporate service) may not need an asset link.

Do not implement a large EAM hierarchy as a prerequisite. Start with controlled, searchable asset/facility and location records with parent-child support where needed.

### 4.6 People, organisations and responsibility
Keep separate:
- **Employee:** JKSPDC person/account.
- **Organisation Unit:** official organisational unit (wing, circle, division, office or other confirmed level).
- **Employee Posting:** where the employee is officially posted, with effective dates where needed.
- **Work Assignment:** employee's responsibility on a particular Work or Contract/Package.
- **Project/Contract role:** what the person may do for that specific record.
- **Company:** external firm/contractor.
- **Company representative:** user acting for the firm.
- **Consortium/JV relationship:** firm and share/role on a specific contract where applicable.

One employee may be assigned to many works and may have different responsibilities on each. Posting is not the same as assignment. Contractor participation is optional.

### 4.7 Relationship rules

- Programme 0..1 to many Works; a Work may be ungrouped.
- Work 1 to many Contract/Work Packages.
- Work-to-Tender is many-to-many where consolidated procurement applies: one Work may have multiple tenders over time, and one Tender may cover multiple Works.
- A Tender may result in one or more Contract/Work Packages.
- A procurement record or work may cover more than one Work/location when the case requires it.
- Work/Package to Asset and Work Location: many-to-many.
- Work/Package to Employees: many-to-many, with assignment role and dates.
- Contract/Package to Companies: many-to-many where consortium/JV is applicable.
- A Work/Package may exist without Tender, Contractor or Asset.

Do not enforce a simple Asset → Project one-to-many relationship.

## 5. Lifecycle and status model

The product should show the lifecycle clearly but must not force a single linear status across all records. Procurement, execution and finance can overlap.

Maintain distinct status dimensions:

| Dimension | Illustrative states (configuration required) |
|---|---|
| Work | Draft, Proposed, Under Review, Approved, Active, On Hold, Completed, Closed, Cancelled |
| Tender | Draft, Published, Clarification/Pre-bid, Evaluation, Approval/Recommendation, Awarded, Cancelled, Closed |
| Contract/Package | Draft, Awaiting Execution/Signature, Active, Suspended, Work Complete, Post-completion Obligations, Closed, Terminated |
| Milestone/Activity | Not Started, In Progress, Submitted, Under Review, Approved/Accepted, Delayed, Rejected, Waived |
| Bill/Payment | Draft, Submitted/Received, Under Verification, Returned, Approved, Part Paid, Paid, Rejected |
| Security/Guarantee | Draft, Submitted, Verified, Active, Due for Renewal, Invoked, Released, Expired |
| Post-completion obligation | Not Due, Due, In Progress, Claim/Issue Open, Discharged, Closed |

These are illustrative product states, not a declaration of JKSPDC's official terminology. Configure and refine against approved procedures. Archiving is not a substitute for a business status; use controlled soft-delete/archive with restore and audit safeguards.

## 6. Integrated Work Register

### 6.1 Purpose
The Work Register is the principal searchable index of all works, not merely a list of awarded contractor projects.

### 6.2 Recommended default columns

- Work reference / ID
- Work title
- Work type
- Owning organisation unit
- Primary location (with indication if multiple)
- Work status
- Responsible JKSPDC officer
- Tender reference/status (if applicable)
- Number of contract/packages
- Contractor/firm (if applicable)
- Approved estimate / contract value where available and clearly labelled
- Current execution indicator / next due milestone
- Delay or attention indicator
- Last updated

Do not display a single ambiguous “Project Value” if a Work has multiple packages or estimates. Label estimate, awarded value and paid amount separately.

### 6.3 Search and filters
Search by reference, title, tender number, LOA/work-order number, contractor/company, employee, location/asset and relevant document reference. Filters should include work type, organisation unit, status, date range, responsible officer, procurement state, contract state, location, contractor and overdue/attention flags.

Provide useful saved or quick filters such as All Works, My Assigned Works, Active, Awaiting Approval, Tendering, Under Execution, Delayed/Attention, Post-completion and Closed. These are views, not separate data stores.

### 6.4 Actions
Authorised users can create a Work, open details, edit allowed fields, assign responsibility, add related tender/package, export permitted results, archive/restore under controlled rules, and view history. Bulk destructive actions are not part of the initial release.

### 6.5 Work creation
Keep initial creation manageable. Collect identity and minimum classification first; allow approvals, locations/assets, tender and contract information to be added as the work develops. Do not require contractor, tender, asset or LOA at creation.

## 7. Integrated Work Detail experience

The Work Detail page is the central workspace. Its header should consistently show the Work reference, title, type, owning unit, work status, responsible officer and location summary. Where contracts/packages exist, show them as linked records with their own contract status, contractor, value and dates.

### 7.1 Recommended sections

1. **Overview:** purpose, work classification, current position, important dates, responsibility, linked programmes, locations/assets, key alerts and next actions.
2. **Approvals & Sanctions:** proposal, administrative approval, technical sanction, estimate, references, dates, documents and recorded decision trail. Exact approval steps/authorities are configurable and require JKSPDC confirmation.
3. **Procurement:** linked tender records, NIT, corrigenda, pre-bid, bid opening/evaluation, committee records, approvals and outcome.
4. **Contracts & Packages:** one or more awarded packages; LOA/work order, agreement, parties, values, scope, time, securities and contractual terms.
5. **Scope & BOQ:** package scope, BOQ/items/deliverables, quantities, units and revisions. Use different structured deliverables for non-BOQ work where appropriate.
6. **Execution:** phases, activities, WBS, milestones, baseline, progress, dependencies and evidence.
7. **Inspections & Quality:** inspection requests/records, checklists, observations, test results, photographs, non-conformance and closure evidence where applicable.
8. **Finance:** contract-specific payment schedule, bills, verification, deductions, approvals, payments, vouchers and financial summary.
9. **Time, Changes & Claims:** correspondence, delay events, responsibility assessment, EOT requests/decisions, variation/change records and LD assessment/decision. A date passing must not automatically impose LD.
10. **Documents & Correspondence:** searchable document register, incoming/outgoing correspondence, versions, source, date received, entered by, verified by, linked record and access classification.
11. **People & Responsibilities:** JKSPDC assignments, contractor/consultant parties, project-specific roles, organisation unit and contact details.
12. **Completion & Handover:** tests/commissioning, punch list, completion certificates, handover, as-built documents, training, final bill and closure checks where applicable.
13. **Post-completion:** DLP, warranty, AMC, service visits, calibration, response commitments, open defects/claims and release of securities where applicable.
14. **Activity & Audit History:** time-ordered record of material changes, submissions, verification, approval, decisions and document versions.

Only relevant sections need to be active for a given work type/package. Do not show irrelevant empty modules as if they are mandatory. Use clear empty states to explain what can be recorded next.

### 7.2 Contract/package detail
Where one Work has several packages, each package needs its own contract-specific workspace for scope, contractor, timeline, payments, securities, EOT/LD, DLP and AMC. Work-level overview should aggregate without mixing package values or obligations.

## 8. Work-type templates

Use a common core plus versioned work-type templates. A template controls applicable fields, execution records, checklists, document prompts, milestone suggestions and reporting. It must not create a completely separate application per department.

| Template | Typical additional records (illustrative) |
|---|---|
| Civil | BOQ, quantities, measurement/MB when contractually applicable, site inspections, quality tests, running-account measurements |
| Electrical & Mechanical | equipment schedules, drawings, FAT, material receipt, installation, SAT, commissioning and test certificates |
| IT & Telecom | equipment/software inventory where needed, delivery, configuration, network/site testing, security/acceptance evidence and handover |
| O&M / AMC | service schedule, preventive visits, breakdown calls, response/resolution times, parts, service reports and renewal/expiry |
| Hydro / EWS / multi-site | asset/location mapping, sensors/equipment, telemetry, integration, control centres, trial/commissioning, calibration, training and recurring maintenance |
| Departmental / internal | internal responsible unit/person, activities, internal approvals, resources and completion evidence; contractor and tender remain optional |

A work may require more than one discipline/template (for example, a mixed EWS package). Templates should therefore be composable or allow multiple applicable work disciplines.

## 9. Execution, schedule and progress

- Support a hierarchy of phases, activities and milestones where useful.
- Support predecessor relationships and dependency-aware schedule calculations; do not assume all work is a single linear chain.
- Distinguish planned baseline dates, current forecast dates and actual dates.
- Record who updated progress, when, evidence and reviewer/verification outcome.
- Preserve baseline history when an authorised baseline change occurs.
- Support different milestone structures by work type and contract.
- Do not infer physical progress solely from elapsed time or a percentage typed without evidence policy.
- Where site inspections or measurements are required, store proper dated records; a boolean milestone flag alone is not a complete inspection history.

## 10. Financial and contractual administration

Financial tracking runs alongside execution and is governed by the package's actual terms.

- Store contract-specific payment events and calculation bases.
- Link each bill to its package, relevant BOQ/deliverables/milestones and supporting documents as applicable.
- Separate submitted amount, verified amount, approved amount, deductions, net payable, voucher/payment reference and paid date.
- Keep calculations and validation authoritative on the server, with traceable inputs and formula/rule version.
- Do not invent statutory rates or assume that the same deduction applies to all works. Rates and applicability require approved JKSPDC/competent-authority configuration and professional validation.
- Track BG/security type, issuer, amount, validity, claim period, amendments, renewals, invocation and release with a complete history.
- Record EOT and LD as assessment and decision workflows. Potential exposure/alerts are not an authorised LD decision. No automatic imposition merely because a date has passed.
- Record retention, advances, recoveries and other contract terms only where supported by the contract and approved rules.

## 11. Documents, correspondence and provenance

Documents are first-class records linked to Work, Tender, Contract/Package, milestone, bill, inspection or other relevant item.

Store, where relevant: document type/title; reference number; document date; date received/uploaded; source/submitting party; channel (portal, email, physical receipt, official letter, other); entered by; verified by; approval/decision link; version; confidentiality/access classification; file metadata and storage reference.

If JKSPDC staff enter a document that was received physically or through another official channel, record the actual source and the staff member who entered it. Do not represent this as the contractor's digital submission or signature. Maintain version history and avoid hard deletion of the physical file when a metadata record is deleted or archived.

## 12. Users, permissions and access

- Authenticate every protected page and API request server-side.
- Enforce least privilege and record-level access on the server, not only in UI components.
- Use role permissions for module actions plus work/package assignments for record scope.
- Keep official posting, work assignment and project-specific responsibility distinct.
- Administrators may have cross-work oversight according to approved policy.
- Contractors/company representatives see only their assigned contracts/works and allowed information/actions.
- Employees see work information based on their role and assignments.
- Support read-only/audit roles where authorised.
- Record approval/verification actions separately from ordinary CRUD permissions.
- Preserve identity and audit attribution for staff-entered external submissions.
- Public/self registration remains disabled unless an explicit policy decision authorises it.

Exact role names, approval authorities, delegation of powers and segregation-of-duty rules must be confirmed with JKSPDC. The product must not invent them.

## 13. Notifications, dashboards and reports

Dashboards should derive from the same underlying records as the Work Register and Work Detail.

Useful operational views include works by unit/type/status; pending approvals; upcoming/overdue milestones; works needing attention; tenders awaiting action; bills under verification/approval; BGs approaching expiry; EOT/variation/LD matters awaiting decision; DLP/warranty/AMC obligations due; and completion items outstanding.

Notifications should be actionable, attributable and configurable. Avoid noisy polling or notifications without clear ownership. Reports should support filters and exports with access controls, clear dates and value definitions.

## 14. Audit, security, resilience and accessibility

- Maintain immutable or protected audit events for material business actions; privileged changes must be attributable.
- Keep user identity, role and session verification server-side.
- Validate inputs and permissions on APIs; prevent insecure direct object reference across work/package/document/payment records.
- Protect uploaded files with access checks, safe filenames, content/type limits, malware scanning or equivalent deployment controls as approved, and secure storage configuration.
- Maintain backups and a tested restoration procedure before production use.
- Use soft-delete/archive for ordinary records where required; permanent deletion must be exceptional, explicitly authorised and blocked where retention/financial relations require it.
- Provide accessible labels, keyboard operation, adequate contrast, clear errors and responsive layouts.
- Maintain an operational test suite for authentication, permissions, cross-work isolation, key financial validations, document access and critical workflows.
- Production deployment/security controls are a separate readiness gate; a successful local build alone is not production approval.

## 15. Existing application preservation and evolution

The current application is a Next.js App Router / React / TypeScript application using Prisma and an active SQLite development database. It already contains working areas for users/companies, projects, phases, milestones, documents, payments, bank guarantees, communications, notifications, roles/permissions, archive, and some organisation structure/posting functionality.

The existing `Project` model currently represents much of an awarded contract/work order. It should be treated as the compatibility starting point for Contract/Work Package. Preserve current IDs, records, project assignments, company relations, EWS-specific fields and working UI while introducing the higher-level Work concept.

Before database changes, reconcile `prisma/schema.prisma`, generated Prisma Client and the active database. `OrganizationUnit` and `EmployeePosting` were reported present in the live SQLite DB and generated client but missing from the source schema at the baseline checkpoint. Do not run destructive schema synchronisation while this discrepancy exists. Preserve `dev.db`, WAL/SHM data, uploaded files and external backups.

Do not combine a PostgreSQL migration with the first integrated Work Register implementation. Database migration is a separate controlled engineering task after schema, backup/restore and migration strategy are stable.

## 16. Delivery plan and stopping rules

### Delivery A — Integrated Work Register and Work Detail foundation

**Outcome:** Users can register all categories of work, search/filter them, assign responsibilities and open one central detail workspace. Existing contract/project records remain accessible and linked.

Includes:
- Work identity and classification.
- Optional programme, location and asset links.
- Owning unit and responsible employee.
- Optional tender and one or more contract/package links.
- Searchable register, useful filters and status indicators.
- Work Detail overview and section navigation.
- Reuse of current Project/Contract detail functionality through clear linking, not duplicate unrelated screens.
- Permission-aware visibility and audit trail.

**Acceptance:** create a departmental work with no contractor/tender; create a civil work that later receives tender and contract; link a contract to multiple locations; assign multiple employees; preserve and open existing project records; verify contractor access isolation.

### Delivery B — Operational management

**Outcome:** An authorised officer can administer procurement, package scope, execution, inspections, documents, correspondence, delays, EOT/LD and financial events in context.

Includes work/tender/package linkage; contract deliverables/BOQ; work-type execution templates; schedule and milestones; inspection records; bills/payment schedules; securities; communications; EOT/variation/LD assessment and decision; reports and notifications needed for day-to-day use.

**Acceptance:** demonstrate a civil package, an E&M package and an IT/AMC or mixed multi-site package without forcing the same form on each; verify server-side financial calculations and contractor record isolation.

### Delivery C — Completion, post-completion and operational readiness

**Outcome:** A work/contract remains visible until all applicable completion and post-completion obligations are discharged and authorised closure is recorded.

Includes commissioning/testing; punch list; completion/handover; final account/bill checks; DLP/warranty/AMC schedules; service visits and defects; securities release/expiry; audit/reporting; backup/restore and production readiness controls.

**Acceptance:** demonstrate an EWS-style contract with commissioning, trial, warranty/DLP and recurring AMS obligations; show that physical completion does not automatically close a contract while obligations remain.

### Work discipline

- A delivery is closed when its acceptance criteria pass, not when Gemini says the code is complete.
- Each implementation prompt must have one bounded objective and explicit exclusions.
- New suggestions go into a deferred list unless they block a stated acceptance criterion or present a material security/data-integrity risk.
- Do not restart a full audit after each task. Verify only the changed area and the critical regression paths.
- Do not automatically generate a next-phase prompt; wait for the product owner to review the result.

## 17. Key end-to-end acceptance scenarios

1. **Departmental work:** Create an internal work with no tender, contractor, LOA or asset; assign an owning unit and employees; record approvals and completion evidence.
2. **Civil work:** Create a road/building/repair work; add approval records; link a tender and corrigenda; create an awarded package; track BOQ/measurements where applicable, inspections, bills, payment and completion.
3. **E&M work:** Create a gate/hydraulic system upgrade; track equipment, drawings, supply, FAT, installation, SAT, commissioning, training, securities, bills and DLP.
4. **IT/Telecom work:** Track supply, configuration/installation, testing, acceptance, handover and support obligations without requiring civil MB.
5. **EWS multi-site programme:** Link one programme/procurement/work arrangement to multiple hydro locations/assets and multiple project-wise packages; keep each package's contract value and obligations distinct; aggregate at programme/work level without double counting.
6. **AMC/O&M:** Track recurring service events, preventive visits, breakdown response, service reports, expiry/renewal and payment events.
7. **Contractor not using portal:** JKSPDC officer records receipt of a physical/email submission with source, receipt date and entering officer; system does not claim contractor login/signature.
8. **Access isolation:** Assigned contractor can access only permitted package/work records and documents; another contractor's IDs cannot be used to access them.
9. **Delay and EOT:** Record a delay event, evidence, party attribution, EOT request and decision; potential LD is an assessment, not an automatic penalty.
10. **Post-completion:** Work reaches physical completion but remains in post-completion status until contract-specific obligations are discharged and closure is authorised.

## 18. Decisions requiring JKSPDC confirmation (do not invent)

The product can be developed with configurable placeholders, but these items must be confirmed before being enforced as official rules:

- Official work categories and naming/numbering conventions.
- Approval stages, competent authorities and delegation of powers for administrative approval, technical sanction, tender decisions, contract variations, bills, EOT, LD and closure.
- Which records are mandatory for each work type and contract value/category.
- Approved financial deduction rules, rates, thresholds, calculation bases and effective dates.
- Contract document precedence and the source of truth when GCC/SCC/BOQ/LOA/agreement provisions conflict.
- Records retention, archival and permanent deletion policy.
- Required inspection/measurement forms and evidence standards for each discipline.
- Official organisation hierarchy and posting effective-date rules.
- Hosting, identity, email/SMS, file scanning, backup, disaster recovery and security operations requirements.

Until confirmed, present these as configurable fields or recorded decisions, not hard-coded policy.

## 19. Product acceptance statement

The product is successful when JKSPDC can use one coherent work-centred system to identify, assign, administer and monitor different categories of works from initiation through procurement (where applicable), contract execution, finance, completion and post-completion obligations, with accurate access control, document provenance and auditability—without forcing every work into the same workflow or losing the existing application's useful functionality and records.
