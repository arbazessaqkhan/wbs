# How to Use the JKSPDC Product Definition with Antigravity / Gemini

## What this document is

`JKSPDC_Product_Definition_v1.0.md` is the product source of truth. It says what the system must do and what must not be invented. It is not a prompt to implement the entire product in one pass.

Use the DOCX for human review and the Markdown file as the version-controlled reference inside the repository.

## Step 1 — Put the documents in the repository

Create a `docs/product/` folder and place these files there:

- `JKSPDC_Product_Definition_v1.0.md`
- `JKSPDC_Agent_Usage_Guide.md`

Do not overwrite the application source files. Commit the product documents in a separate documentation-only commit once you are comfortable with the scope.

## Step 2 — Tell the agent what is authoritative

Use the starter prompt below. It asks the agent to read the PDD and inspect only the existing Work Register / Project Register and detail experience. It does not authorise broad code changes.

## Step 3 — Build by vertical slice, not by isolated modules

A vertical slice means the user can complete one coherent task end-to-end. For Delivery A, for example:

1. Create a Work.
2. See it in the Work Register.
3. Search/filter it.
4. Open its Work Detail page.
5. Assign an employee and organisation unit.
6. Add a tender or contract/package only when applicable.
7. See the connected information in one place.

The register and detail page should use the same underlying work record. Do not create an unrelated second register alongside `/projects`.

## Step 4 — Require a bounded implementation packet

For each agent task, specify:

- One user-visible outcome.
- Included requirements from the PDD.
- Explicit exclusions.
- Data safety requirements.
- Acceptance tests.
- A stop condition.

Do not ask the agent to "analyse the entire system and recommend the next phase". Ask it to implement a defined slice and report whether acceptance criteria pass.

## Step 5 — Review the result once

When the agent reports completion, bring back:

- Files changed.
- Schema/database changes (if any).
- Build/test output.
- Screenshots or a short screen recording of the user flow.
- Any acceptance test that failed or was not run.

We will check the change against the PDD and close it. New non-blocking suggestions go into a deferred list, not into the current task.

## Recommended first agent prompt

```text
You are working in the existing JKSPDC Works and Contract Management application.

PRODUCT SOURCE OF TRUTH:
Read docs/product/JKSPDC_Product_Definition_v1.0.md completely. Follow its product principles, domain distinctions, scope boundaries, and Delivery A acceptance criteria. If a requirement is marked as needing JKSPDC confirmation, do not invent an official rule; make it configurable or report the dependency.

CURRENT TASK: Delivery A — Integrated Work Register and Work Detail foundation.

First inspect only the existing /projects register, project creation flow, project detail page, relevant Project/User/Company/OrganizationUnit/EmployeePosting/ProjectUser/ProjectCompany/Phase/Milestone/Document Prisma models, and directly related APIs/components. You may inspect adjacent code only when required to trace a dependency.

Do not start by auditing the entire repository. Do not produce another broad architecture report. Do not modify code until you have established the minimum safe implementation path for this task.

IMPLEMENTATION OUTCOME:
Create one coherent Work Register and Work Detail experience in which a JKSPDC officer can register a work, find it in the register, open its central detail page, see its responsible organisation unit and assigned employees, and link optional tender and one or more contract/package records as the lifecycle advances.

IMPORTANT DOMAIN RULES:
- Work is the business undertaking; Tender is an optional procurement record; Contract/Package is the awarded agreement/work order.
- The existing Project model currently holds much of the contract/package information. Preserve it and its IDs; do not destructively rename or replace it.
- A work may have no tender, contractor, LOA or asset (departmental work).
- A work/package may have multiple locations/assets.
- One work may have multiple contract/packages.
- Employee posting is distinct from work assignment.
- Contractor portal participation is optional; staff-recorded physical/email submissions must retain true source and entering-user attribution.

SCOPE:
- Work identity and classification.
- Optional programme/location/asset association using the simplest safe implementation consistent with the PDD.
- Owning organisation unit and responsible/assigned JKSPDC employees.
- Optional tender and contract/package relationships.
- Searchable Work Register with useful filters and clear status/value labels.
- Central Work Detail overview and section navigation, reusing existing project detail capabilities where applicable.
- Preserve existing projects and make them reachable through the integrated experience.
- Server-side access checks and audit attribution for new/changed operations.

EXCLUSIONS:
- No full rewrite.
- No PostgreSQL migration in this task.
- No new chat/notification platform.
- No full EAM/GIS implementation.
- No broad UI redesign of unrelated pages.
- No finance formula redesign, automatic LD decisions, or new statutory rules.
- No removal of existing features or business records.
- No repository-wide refactoring or lint cleanup.

DATA SAFETY:
- Start from the current checkpoint branch and preserve the current database and uploads.
- Inspect the live database/schema/generated-client discrepancy before any schema operation. OrganizationUnit and EmployeePosting must not be dropped or lose their records.
- No prisma db push, migrate reset, database reset, destructive migration, or seed against the live database.
- If a database change is required, create a fresh validated backup, explain the additive change, test it against a separate database copy, and stop for review before applying to live data.
- Preserve current Project IDs, EWS-specific fields, project assignments, company relationships and documents.

ACCEPTANCE TESTS:
1. Create a departmental Work without tender, contractor, LOA or asset.
2. Create a procurement-based Work and link a tender record.
3. Link one Work to more than one contract/package without mixing package values.
4. Assign multiple employees and distinguish their posting from their work responsibility.
5. Search/filter and open the Work Detail from the register.
6. Existing Project/contract records remain visible and accessible through the integrated experience.
7. An assigned contractor cannot access an unassigned work/package or its documents by changing an ID in the URL/API.
8. Build succeeds and focused tests cover the changed flow.

WORK METHOD:
Implement the smallest coherent vertical slice that meets the above. Reuse functioning UI and APIs. Do not build placeholder tabs that imply functionality that does not exist; clearly label unavailable sections or link to existing functioning modules. Keep the UI institutional, readable and accessible.

STOP CONDITION:
When the acceptance tests pass, stop. Do not generate another phase, broad audit, feature wishlist or unrequested refactor. Report the user flow demonstrated, files changed, database changes, tests and any acceptance criterion not met. Distinguish implemented, partially implemented and not implemented.
```

## The product owner's review checklist

When testing the first delivery, ask only:

1. Can I create every relevant kind of Work without being forced to enter contractor/tender/LOA information too early?
2. Can I find the Work quickly in the Register?
3. Does one Work Detail page show all related records in context?
4. Can one Work have several locations and contract/packages?
5. Are employees, official postings and work assignments clearly distinct?
6. Do existing records still work?
7. Are access restrictions enforced on the server?

If these pass, close Delivery A. Add future ideas to the deferred list rather than extending the current delivery.
