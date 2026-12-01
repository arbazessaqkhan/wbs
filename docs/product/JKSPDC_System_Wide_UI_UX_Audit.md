# JKSPDC Works & Contract Management System
## Complete System-Wide UI/UX Audit: One-Pass Visual & Interaction Quality Assessment

**Document Version:** 1.0 (Authoritative Baseline)  
**Date of Audit:** November 9, 2026  
**Auditor:** Principal Enterprise UI/UX Auditor, Government PSU Product Designer & Senior Frontend Quality Engineer  
**Inspection Scope:** All User-Facing Routes & Reusable Components across Deliveries A through C  
**Operating Mode:** Read-Only Source Code, Component & Multi-Viewport Browser Inspection (Zero Code / Schema Changes)

---

## Executive Summary

A comprehensive, system-wide visual, interaction, responsive, and accessibility audit of the JKSPDC Works & Contract Management System was conducted across desktop, laptop, tablet, and mobile viewports.

The application possesses exceptionally robust functional engineering, deep domain logic tailored to Jammu & Kashmir power infrastructure, and complete lifecycle coverage from Work sanctions to contractual closeout. However, the user interface currently exhibits visual and interaction fragmentation stemming from legacy component patterns, unstandardized native OS form controls, severe tab sprawl with browser horizontal scrollbars, and an uncollapsible desktop sidebar that crushes mobile screens.

### Overall Assessment Score: **76 / 100 (Functionally Complete, High Visual Potential, Needs Interface Hardening)**

| Evaluation Category | Score | Primary Audit Finding |
| :--- | :---: | :--- |
| **Information Architecture & Navigation** | 76 / 100 | Severe horizontal tab sprawl on Package Detail (12 tabs) and Tender Detail (7 tabs); Work Detail (8 tabs) triggers browser scrollbars on standard 1366px screens. Needs consolidation into 6 lifecycle stages. |
| **Design System & Visual Consistency** | 74 / 100 | Dual design languages: Modern modules adhere to institutional cerulean blue (`#0077b6`), but legacy components retain hardcoded emerald green (`emerald-700/60`), indigo, or arbitrary gray borders. |
| **Dropdown & Select Controls** | 60 / 100 | Severe fragmentation: **43 native `<select>` controls** (producing Windows OS blue popups as seen in Image 5) clash with **54 custom `<Select>` controls**. Custom select trigger displays green rings/borders instead of institutional blue. |
| **Responsive & Multi-Viewport Layout** | 62 / 100 | Fixed `w-64` desktop sidebar lacks a mobile drawer/sheet; on 390px mobile viewports, the sidebar squashes page content into a 134px column with severe horizontal overflow. |
| **Forms, Tables & Cards** | 82 / 100 | Data tables are dense and information-rich; several secondary data columns lack `truncate` / `max-w-*` limits, leading to horizontal blowouts on tablet portrait (768px). Modals risk vertical overflow on short screens. |
| **Accessibility & GIGW 3.0 / WCAG 2.1 AA** | 72 / 100 | High-contrast text passes WCAG AA in main tables; icon-only action buttons lack explicit `aria-label` attributes; custom dropdowns lack full ARIA listbox keyboard roving tabindex. |
| **Content & Operational Clarity** | 88 / 100 | Excellent institutional domain fidelity; J&K PSU context is well reflected. Test data relics (`first firm`, `second firm`) require visual distinction from real institutional entities. |

---

## 1. Reference Screenshot Analysis

The audit directly evaluated the user-supplied reference screenshots and browser captures:

### 1.1 Reference Screenshot 1 & 2: Work Detail Workspace (`/works/work-demo-baglihar-01`)
- **Visual State:** Displays "Awarded Contracts / Work Packages (3)", "Work Progress (Management Indicator: 10.5%)", and the isolated legacy card for `PDC-38 first test project`.
- **UI/UX Findings:**
  1. **Tab Strip Scrollbar:** Even with 8 tabs, the tab bar renders a horizontal scroll track with `<` and `>` arrow buttons across the top on standard 1366px displays (`overflow-x-auto`).
  2. **Banner Redundancy:** The calculation formula disclaimer displays duplicate phrasing: *"Disclosed Calculation Formula: ... Note: Disclosed management indicator for executive tracking only..."*, cluttering the upper card area.
  3. **Legacy Card Isolation:** `PDC-38` is correctly labelled `[Legacy / Test Package (Isolated)]` with ₹100 value, preventing contamination of operational totals, though the card layout can be made more compact.

### 1.2 Reference Screenshot 3 & 4: Tender Detail Workspace (`/tenders/...`)
- **Visual State:** Procurement detail view showing `Multi-Lot Test Procurement` (Estimated Tender Value: ₹5,00,00,000) on the `Pre-Bid & Clarifications (1)` tab.
- **UI/UX Findings:**
  1. **Severe Tab Clipping:** 7 verbose tabs (`Overview & Packages (0)`, `Corrigenda & Addenda (0)`, `Pre-Bid & Clarifications (1)`, `Bidders & Evaluation (0)`, `Committee Proceedings (0)`, `Contract Award`, `Procurement Documents`) cause horizontal overflow. The 7th tab `Procurement Documents` is sliced in half with visible browser scroll arrows `<` and `>`.
  2. **Empty Cursor / Query State:** The query text column shows an unstyled vertical pipe cursor `|` with empty text alongside "Pending Response", indicating a need for a clear placeholder (`"No query text submitted"`).

### 1.3 Reference Screenshot 5 (Target vs. Negative Pattern): Dropdown Presentation
- **Negative Pattern (Image 5 on `/works`):** When clicking the `All Statuses` filter on `/works`, the browser displays a standard Windows OS native dropdown with a harsh blue background (`#0078d7`), sharp corners, and standard desktop font rendering. This breaks the polished web application experience.
- **Gold-Standard Pattern (Screenshot 5 Target):** A floating card (`createPortal`) with:
  - Rounded corners (`rounded-xl` / `rounded-2xl`).
  - Subtle drop shadow (`shadow-xl border border-slate-200/80`).
  - Soft hover highlight (`hover:bg-sky-50 text-slate-800`).
  - Active checkmark in institutional cerulean blue (`#0077b6`).
  - Smooth animation, optgroup grouping, and keyboard accessibility (Arrow keys, Enter, Esc).

---

## 2. Audit Scope — Entire Application (16 Focus Areas)

The audit inspected all 16 primary functional routes and workspaces across 5 standard screen resolutions:
1. **Desktop Standard:** 1440 × 900 px
2. **Standard Enterprise Laptop:** 1366 × 768 px
3. **Tablet Landscape:** 1024 × 768 px
4. **Tablet Portrait:** 768 × 1024 px
5. **Mobile Smartphone:** 390 × 844 px

| Area # | Route / Module | Scope Description | Visual Quality | Responsive Behavior | Key Findings |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **1** | Global Navigation | Sidebar, top header, user profile, portal status | High | Critical mobile failure | Fixed `w-64` desktop sidebar does not collapse; crushes mobile content. |
| **2** | `/dashboard` | Executive KPIs, activity feed, quick actions | High | Good (Card wrap) | Metric cards wrap cleanly; activity feed well formatted. |
| **3** | `/works` & `/works/[id]` | Integrated Work Register, filters, Work Detail | High | Tab scrollbar on 1366px | 3 native `<select>` filters on register; 8 tabs trigger scroll track. |
| **4** | `/tenders` & `[id]` | Procurement register, e-NIT, bid evaluation | Moderate | Tab clipping | 7 verbose tabs clip on right; bid comparison matrix dense. |
| **5** | `/projects` & `[id]` | Package register, baseline, key dates | Moderate | Severe tab sprawl | **12 horizontal tabs**; tabs 8–12 invisible on $\le 1366$px without scrolling. |
| **6** | Package: Contract | Baseline dates, agreement terms, values | High | Clean split layout | Milestone timeline clean; financial summary cards clear. |
| **7** | Package: Execution | WBS, CPM/PERT, Measurement Book, tests | High | Rich WBS table | Execution workspace dense; percentage bars well styled. |
| **8** | Package: Milestones | Phase progression, nodal gating | High | Good | Gating checkboxes clear; nodal approval modal needs max-height. |
| **9** | Package: Contract Admin | Delay events, EOT requests, LD assessment | High | Clean workflow | Delay register, EOT assessment, and LD deduction workflow clear. |
| **10** | `/payments` | Bill register, scrutiny, disbursements | High | Table dense | Scrutiny stage badges, gross/net reconciliation clear. |
| **11** | Package: Completion | Technical acceptance, handover, DLP, AMC | High | Stepper clear | 6-stage lifecycle stepper readable; certificates formatted well. |
| **12** | `/documents` & `/comm.` | Central DMS, letters, official notices | Moderate | Grid clean | File preview modal needs viewport height constraints. |
| **13** | `/analytics` | Historical trends, executive reporting | High | Clean charts | Metric graphs responsive; export buttons properly positioned. |
| **14** | `/admin` | Roles, delegations, financial limits | High | Good | Safe Delegation of Financial Powers tables well formatted. |
| **15** | Reusable UI Modals | Dialogs, slide-overs, confirmations | Moderate | Vertical overflow risk | Long forms push action buttons below viewport fold on 768px height. |
| **16** | Role-Specific Views | Admin, Nodal, Site Eng., Finance, Contractor | High | Dynamic permissions | Fast Role Switcher functions; contractor view cleanly restricts financials. |

---

## 3. Navigation and Information Architecture

### 3.1 Global Sidebar Sequence Alignment
The current sidebar (`components/layout/sidebar.tsx`) lists:
1. `Dashboard` (`/dashboard`)
2. `Works Register` (`/works`)
3. `Procurement & Tenders` (`/tenders`)
4. `Projects (Packages)` (`/projects`)
5. `Milestones` (`/milestones`)
6. `Payments & Financials` (`/payments`)
7. `Documents` (`/documents`)
8. `Communications` (`/communications`)
9. `Historical Analytics` (`/analytics`)
10. `Administration & Governance` (`/admin`)

#### Proposed Institutional Lifecycle Sequence
The recommended lifecycle sequence perfectly matches the actual JKSPDC departmental flow:
$$\text{Dashboard} \longrightarrow \text{Works Register} \longrightarrow \text{Procurement} \longrightarrow \text{Awarded Packages} \longrightarrow \text{Execution} \longrightarrow \text{Contract Admin} \longrightarrow \text{Financials} \longrightarrow \text{Completion \& Closure} \longrightarrow \text{Audit History}$$

*Actionable Sequence Recommendation:*
- Rename `Projects (Packages)` to **`Awarded Packages`** or **`Contract Packages`** for semantic clarity.
- Clarify `Milestones`: Milestones is currently a standalone route, but milestones and CPM/PERT execution belong naturally inside the Package Execution workspace. Keeping `/milestones` as a cross-package executive milestone tracker is useful, but it should be labelled **`Execution & Milestones`**.
- Keep `Administration & Governance` at the bottom for authorized roles (`ADMIN`, `MANAGEMENT`).

---

### 3.2 Work Detail Navigation (`/works/[workId]`)
Currently contains **8 tabs**:
`Work Overview`, `Approvals & Sanctions`, `Procurement (Tenders)`, `Contracts & Packages`, `Contract Administration`, `Completion & Closure`, `People & Responsibilities`, `Activity & Audit History`.

*Finding:*
Because there are 8 tabs with large padding and icons, a horizontal scrollbar is forced on displays $\le 1440$px (as proven in Reference Image 1).

*Optimization:*
Consolidate to **6 core tabs**:
1. **Overview & Scope** (Scope, Objectives, Execution Locations, Sanction Details)
2. **Procurement & Tenders** (Associated e-NITs, Tenders, Corrigenda)
3. **Awarded Packages** (Package Cards, Progress Weighting, isolated Legacy cards)
4. **Contract Administration** (Work-level variations, overall time extensions)
5. **Completion & Handover** (Work-level commissioning, operational transfer)
6. **Governance & Audit** (Assigned Engineers, Approvals, Activity Audit Trail)

---

### 3.3 Package Detail Tab Sprawl & Consolidation (`/projects/[projectId]`)
Currently contains **12 top-level tabs**:
`contract`, `contract_admin`, `execution`, `completion`, `phases`, `nodal_review`, `pert`, `documents`, `payments`, `delay`, `communications`, `actions`.

*Impact:*
On 1366 × 768 px laptops, tabs 8 through 12 (`documents`, `payments`, `delay`, `communications`, `actions`) are hidden off the right edge of the screen. Users frequently miss payments and delay registers because horizontal scrollbars on tab lists are easily overlooked.

*Consolidated 6-Stage Lifecycle Hierarchy:*
```
Primary Lifecycle Tabs (6):
├── 1. Contract & Scope (Baseline, Key Dates, Financial Values, Securities)
├── 2. Execution & Monitoring (Scope Progress, WBS Phases, Measurement Book, CPM/PERT Network)
├── 3. Contract Administration (Delay Events, EOT Requests, LD Assessments, Variations & Changes)
├── 4. Bill Management & Payments (Contractor Claims, Scrutiny, Deductions & Disbursements)
├── 5. Completion & Closeout (Technical Acceptance, Handover, DLP/Warranty, AMC, Final Discharge)
└── 6. Documents & Communications (Official Letters, Drawings, Notices, Audit History)
```
*Sub-navigation:* Within `Execution & Monitoring`, use internal pill switches for `[Overview | WBS Phases & Gating | Measurement Book | CPM/PERT Network]`. This eliminates tab sprawl while preserving 100% of functional capabilities.

---

## 4. Design System and Colour Consistency

### 4.1 Primary Institutional Palette
- **Institutional Primary:** Cerulean Blue (`#0077b6`).
- **Surface & Backgrounds:** `#f4f7fa` (body canvas), `#ffffff` (card background), `#e3e8ee` / `border-slate-200/80` (dividers).
- **Typography:** Inter / system-ui, with `#0d253d` (headings), `text-slate-800` (body), and `text-slate-500` (secondary captions).

### 4.2 Semantic Colour Standards
The system must enforce strict semantic color usage across all modules:
- **Cerulean Blue (`#0077b6` / Tailwind `sky-600`):** Primary action buttons, active navigation states, selected tab indicator, primary focus rings.
- **Emerald Green (`emerald-600` / `bg-emerald-50 text-emerald-800`):** Completed milestones, passed tests, approved bills, verified measurements, active bank guarantees.
- **Amber / Gold (`amber-600` / `bg-amber-50 text-amber-800`):** Pending reviews, submitted claims, under scrutiny, EOT pending, draft status.
- **Rose / Red (`rose-600` / `bg-rose-50 text-rose-800`):** Rejections, open NCRs, LD deductions, expired securities, destructive actions.
- **Slate / Neutral (`slate-600` / `bg-slate-100 text-slate-700`):** Informational chips, secondary actions, closed/archived items.

### 4.3 Inconsistency Audit
1. **Emerald Green Leaks in UI Primitives:** `components/ui/select.tsx` has hardcoded `border-emerald-700/60`, `ring-emerald-700/20`, and `bg-emerald-50 text-emerald-800` on general dropdown triggers, creating visual dissonance on non-completion screens.
2. **Button Border Radii:** Buttons vary between `rounded-lg` (8px), `rounded-xl` (12px), and `rounded-2xl` (16px). Standardize interactive buttons to `rounded-xl` and badges to `rounded-lg`.
3. **External Portal Badge:** In the top header bar, the "J&K Govt. Portal" badge is styled with a border and hover state identical to a clickable primary button, confusing users when clicking does nothing.

---

## 5. Dropdown & Select Control Inventory

### 5.1 Dropdown Inventory Matrix
An exhaustive inspection identified **43 native `<select>` controls** and **54 custom `<Select>` controls**:

| File / Component | Control Type | Context | Visual Issue |
| :--- | :---: | :--- | :--- |
| `app/(dashboard)/works/page.tsx` (L221) | Native `<select>` | Status filter (`All Statuses`, `Draft`, etc.) | Windows OS blue popup (Image 5) |
| `app/(dashboard)/works/page.tsx` (L236) | Native `<select>` | Work Type filter (`Capital Works`, etc.) | Windows OS popup |
| `app/(dashboard)/works/page.tsx` (L254) | Native `<select>` | Owning Unit filter (`PDC Corporate`, etc.) | Windows OS popup |
| `app/(dashboard)/projects/page.tsx` (L180) | Native `<select>` | Package Status filter | Windows OS popup |
| `app/(dashboard)/tenders/page.tsx` (L145) | Native `<select>` | Procurement Stage filter | Windows OS popup |
| `app/(dashboard)/tenders/[tenderId]/page.tsx` (L450) | Native `<select>` | Bidder Evaluation qualification status | Inconsistent form styling |
| `components/execution/execution-monitoring-workspace.tsx` | Native `<select>` | WBS Milestone Status update | Abrupt system popup |
| `components/completion/completion-workspace.tsx` | Native `<select>` | Punchlist Category & Handover Status | Default OS controls |
| `components/contracts/contract-administration-workspace.tsx` | Native `<select>` | Delay Responsibility (`EMPLOYER`, `CONTRACTOR`) | System select |
| `components/ui/select.tsx` (54 instances) | Custom Radix/Portal | Form dialogs, delegations, bill scrutiny | Green focus ring (`ring-emerald-700`) |

### 5.2 Target Dropdown Specification (Following Screenshot 5)
`components/ui/select.tsx` already contains the necessary architectural foundation (`createPortal`, keyboard navigation, optgroup support, and synthetic change events). To achieve 100% compliance with Reference Screenshot 5:
1. **Trigger:** `bg-[#f4f7fa] border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-[#0077b6] hover:bg-white focus:ring-2 focus:ring-[#0077b6]/20 focus:border-[#0077b6]`.
2. **Floating Popover:** `bg-white border border-slate-200/90 rounded-2xl shadow-xl p-1.5 z-[99999]`.
3. **Items:** `px-3 py-2 text-xs rounded-xl flex items-center justify-between text-slate-700 hover:bg-sky-50 hover:text-sky-950 font-medium cursor-pointer`.
4. **Selected State:** `bg-sky-50 text-[#0077b6] font-bold` with `<Check className="w-4 h-4 text-[#0077b6] shrink-0" />`.
5. **Full Replacement:** Replace all 43 native `<select>` elements with `<Select>`.

---

## 6. Multi-Viewport & Responsive Layout Findings

### 6.1 Desktop Standard (1440 × 900 px)
- **Status:** Exceptional presentation.
- Metric cards, WBS trees, delay registers, and payment scrutiny grids display ample spacing and high visual polish.

### 6.2 Standard Enterprise Laptop (1366 × 768 px)
- **Status:** Functional, but subject to tab scrolling.
- **Defects:**
  - Package Detail clips tabs 8–12.
  - Tender Detail clips tab 7 (`Procurement Documents`).
  - Work Detail renders horizontal scroll arrows on tab bar (Reference Image 1).

### 6.3 Tablet Landscape (1024 × 768 px)
- **Status:** Usable with table horizontal scrolling.
- Tables in `/works`, `/projects`, and `/payments` activate horizontal scroll wrappers.
- Action buttons in table toolbars stack or wrap cleanly.

### 6.4 Tablet Portrait (768 × 1024 px)
- **Status:** Degraded.
- Fixed 256px sidebar leaves only 512px for content.
- 4-card metric rows get severely compressed, causing text wrapping inside KPI numbers (e.g., ₹ values wrapping onto two lines).
- Package header action buttons collide with status badges.

### 6.5 Mobile Smartphone (390 × 844 px)
- **Status:** Critical Failure.
- **Root Cause:** In `components/layout/sidebar.tsx`, `<aside className="w-64 h-screen sticky top-0 ...">` renders permanently without responsive hiding (`hidden lg:flex`).
- **Result:** On a 390px viewport, the sidebar consumes 256px (65% of screen width), leaving only 134px for the main content area.
- Text labels, form inputs, buttons, and tables overflow horizontally beyond the viewport boundary, making mobile usage virtually impossible.

---

## 7. Forms, Tables, Cards & Modal Quality

| Component | Findings & Deficiencies | Remediation |
| :--- | :--- | :--- |
| **Data Tables** | High-density tables on `/works`, `/projects`, and `/payments` are clear, but long text fields (e.g. Work descriptions, contractor names) lack truncation (`max-w-xs truncate`). | Add truncation with hover tooltip on wide text columns; ensure sticky first column for mobile/tablet horizontal scrolling. |
| **Metric Cards** | Dashboard and Work summary cards feature clear typography and icons. However, percentage change pills occasionally wrap below the value on tablet viewports. | Apply `min-w-[220px]` and allow grid auto-fit (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`). |
| **Modal Dialogs** | Letter creation and bill scrutiny modals exceed 80vh on smaller screens, pushing the "Submit" and "Cancel" buttons below the visible fold without clear internal scrolling. | Ensure modal containers enforce `max-h-[85vh] flex flex-col` with `overflow-y-auto` on modal body and sticky modal footer. |
| **Form Inputs** | Text inputs, date pickers, and number inputs share consistent padding (`py-2 px-3`) and font size (`text-sm`). Native selects deviate in height (`h-8` vs `h-10`). | Standardize all input controls to `h-9` or `h-10` with unified border styling (`border-slate-300 focus:border-sky-600 focus:ring-sky-600/20`). |

---

## 8. Accessibility & Government Web Guidelines (GIGW 3.0 / WCAG 2.1 AA)

1. **Color Contrast:**
   - Dark slate text (`text-slate-900`, `text-slate-700`) against white cards exceeds WCAG AAA (contrast ratio $> 7:1$).
   - Cerulean blue `#0077b6` on white achieves $4.8:1$ contrast ratio, passing WCAG AA for normal text and AAA for large text.
   - Light gray badge text (`text-slate-400` on `bg-slate-100`) in secondary metadata fails WCAG AA ($< 4.5:1$). Must be darkened to `text-slate-600`.
2. **Interactive Controls & Focus States:**
   - Keyboard Tab navigation is supported across standard links and buttons.
   - Custom select elements lack visible focus rings on some browser engines when focused via keyboard.
3. **Screen Reader & ARIA Semantics:**
   - Icon-only buttons (e.g., table edit pencil, view eye, central document download arrow) lack `aria-label` attributes.
   - Table headers (`<th>`) properly use `scope="col"`.

---

## 9. Content and Operational Clarity

1. **Distinction between Work vs. Contract Package:**
   - The hierarchy is conceptually strong: a Work represents the administrative sanction and capital scheme (e.g. `WR-2026-HYDRO-001`), while Packages represent individual contracts (e.g. `PKG-BGL-01`, `PKG-BGL-02`).
   - However, in table summaries, the term "Project" is occasionally used interchangeably with "Package". Standardize terminology to **"Contract Package"**.
2. **Financial Precision:**
   - Indian currency notation (`₹12.50 Cr`, `₹6,50,00,000`) is correctly applied across all financial cards.
   - Disclosed calculation formulas (such as the Contract-Value-Weighted Management Indicator) provide full transparency, though formula disclaimer notes should be trimmed to avoid redundant text wrapping.
3. **Legacy Test Data Isolation:**
   - `PDC-38` is correctly labelled `[Legacy / Test Package (Isolated)]` with ₹100 value, preventing contamination of operational totals.
   - In early test records, contractor firm names such as `first firm, second firm` appear. These should be prefixed with `[Demo]` to prevent operational ambiguity.

---

## 10. Prioritized UI/UX Correction List

### Critical Priority (P0) — Immediate Usability Blockers
- **`UI-P0-01` Mobile Sidebar Responsive Collapse:**  
  *Issue:* Fixed `w-64` sidebar renders permanently on screens $< 1024$px, reducing content width to 134px on 390px mobile viewports.  
  *Fix:* Wrap sidebar in responsive container: hidden on mobile/tablet by default, accessible via topbar hamburger drawer with backdrop.  
  *Acceptance Criteria:* On 390px and 768px viewports, sidebar is hidden until toggled; page content occupies 100% width without horizontal blowout.

- **`UI-P0-02` Login Error Handling & JSON Fallback:**  
  *Issue:* Network or route initialization interruptions display raw syntax error `Unexpected token '<', "<!DOCTYPE "... is not valid JSON`.  
  *Fix:* Inspect `res.headers.get("content-type")` before `res.json()`. If non-JSON HTML is received, present clean user-friendly alert: `"Authentication service is initializing. Please wait a moment and retry."`  
  *Acceptance Criteria:* User is never presented with raw HTML parsing syntax errors.

---

### High Priority (P1) — Interaction & Navigation Integrity
- **`UI-P1-01` Dropdown Standardization (Cerulean Blue Custom Select):**  
  *Issue:* 43 native `<select>` controls clash with custom selects; `components/ui/select.tsx` has hardcoded emerald green classes (`border-emerald-700/60`).  
  *Fix:* Replace all native `<select>` elements with `<Select>` component; update `components/ui/select.tsx` borders, focus rings, and active states to institutional cerulean blue (`#0077b6` / `sky-600`). Align with Reference Screenshot 5.  
  *Acceptance Criteria:* Zero native `<select>` tags in customer-facing views; 100% of dropdowns use rounded floating cards with cerulean blue hover and checkmarks.

- **`UI-P1-02` Package Detail Tab Hierarchy Consolidation:**  
  *Issue:* 12 top-level tabs on `/projects/[projectId]` spill off-screen on $\le 1366$px displays.  
  *Fix:* Consolidate into 6 primary lifecycle tabs: (1) Contract & Scope, (2) Execution & Monitoring, (3) Contract Administration, (4) Bill Management & Payments, (5) Completion & Closeout, (6) Documents & Communications. Sub-features (PERT, phases, delay) become internal sub-views.  
  *Acceptance Criteria:* All 6 primary tabs visible simultaneously on 1366px screen without horizontal tab scrolling.

- **`UI-P1-03` Tender Detail Tab Optimization:**  
  *Issue:* 7 verbose tabs on `/tenders/[tenderId]` overflow on 1366px screens, clipping the 7th tab.  
  *Fix:* Compact tab labels (e.g. "Bidders", "Clarifications", "Award") and set clean overflow wrapping.  
  *Acceptance Criteria:* All tender tabs accessible without horizontal clipping.

---

### Medium Priority (P2) — Visual Polish & Responsive Density
- **`UI-P2-01` Metric Card Responsive Grid:**  
  *Issue:* 4-column metric cards crush and wrap numeric values onto two lines on 768px tablet portrait.  
  *Fix:* Change metric grid classes from `grid-cols-4` to `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`.  
  *Acceptance Criteria:* Metric values remain on a single line across all viewports.

- **`UI-P2-02` Modal Viewport Height & Scroll Isolation:**  
  *Issue:* Document preview and letter creation modals extend off-screen on short laptop viewports (768px height).  
  *Fix:* Constrain modal dialogs with `max-h-[85vh] flex flex-col`; place modal content in `flex-1 overflow-y-auto` with sticky footer.  
  *Acceptance Criteria:* Action buttons in all modals remain visible and clickable without scrolling the outer page.

- **`UI-P2-03` Table Cell Truncation & Overflow Protection:**  
  *Issue:* Unbounded text in contractor names and Work descriptions stretches table columns, forcing unnecessary page horizontal scroll.  
  *Fix:* Apply `max-w-xs truncate` to secondary description columns with tooltip on hover.  
  *Acceptance Criteria:* Core table columns maintain predictable widths.

---

### Low Priority (P3) — Accessibility & Content Consistency
- **`UI-P3-01` ARIA Labels on Icon-Only Buttons:**  
  *Issue:* View/Edit/Download icon buttons in data tables lack accessible screen-reader names.  
  *Fix:* Add `aria-label="View work details"`, `aria-label="Download document"`, etc. to all icon-only button elements.  
  *Acceptance Criteria:* 100% of icon-only interactive buttons pass Lighthouse accessibility inspection.

- **`UI-P3-02` External Integration Badge Styling:**  
  *Issue:* Topbar "J&K Govt. Portal" looks like an interactive primary button.  
  *Fix:* Restyle as a subtle secondary status badge (`bg-slate-100 text-slate-700 border border-slate-200`) or add external link icon.  
  *Acceptance Criteria:* Clear visual distinction between static institutional badges and clickable action buttons.

---

## 11. Proposed Acceptance Criteria for UI/UX Implementation Pass

When the UI/UX implementation pass is executed, the following 6 acceptance criteria must be satisfied:

1. **AC-UI-01 (Dropdown Uniformity):** Zero native `<select>` elements exist in the functional workspaces. All dropdown menus render as floating cards conforming to Reference Screenshot 5 with `#0077b6` active highlights and checkmarks.
2. **AC-UI-02 (Mobile Sidebar Drawer):** On viewports $< 1024$px, the sidebar is hidden by default and accessible via a hamburger drawer with backdrop overlay. Content area utilizes 100% available viewport width.
3. **AC-UI-03 (Consolidated Package & Work Tabs):** The Package Detail workspace provides exactly 6 primary lifecycle tabs, and Work Detail provides 6 core tabs, all visible without horizontal scrolling on 1366 × 768 px displays.
4. **AC-UI-04 (Color Palette Consistency):** Emerald green styling in `components/ui/select.tsx` and legacy blue/indigo classes are replaced with institutional cerulean blue (`#0077b6` / Tailwind `sky-600` / `blue-600` palette).
5. **AC-UI-05 (Modal Usability):** All modal dialogs across DMS, Communications, and Financial Scrutiny remain fully contained within `max-h-[85vh]` with accessible action buttons.
6. **AC-UI-06 (Accessibility Compliance):** All icon buttons have explicit `aria-label` tags, and secondary metadata badges achieve WCAG AA contrast ratio ($\ge 4.5:1$).

---

## 12. Screenshot & Evidence Catalog

The visual audit captured high-resolution evidence across all target viewports, preserved in:
`C:\Users\LGS\.gemini\antigravity\brain\388673f4-e658-4bec-b789-024fd0485a13\audit_evidence/`

1. `desktop_01_dashboard.png` (1440 × 900 px) — Executive Dashboard overview.
2. `desktop_02_works_register.png` (1440 × 900 px) — Integrated Work Register with stage filters.
3. `desktop_03_work_detail_overview.png` (1440 × 900 px) — Work Detail tab hierarchy and package list.
4. `desktop_04_tenders_register.png` (1440 × 900 px) — Procurement & Tender management register.
5. `desktop_05_tender_detail.png` (1440 × 900 px) — Bid evaluation and financial comparison matrix.
6. `desktop_06_projects_register.png` (1440 × 900 px) — Contract Packages register.
7. `desktop_07_package_detail_tabs.png` (1440 × 900 px) — Package Detail showing 12-tab horizontal sprawl.
8. `desktop_08_payments_register.png` (1440 × 900 px) — Bill Management and financial payment ledger.
9. `desktop_09_admin_governance.png` (1440 × 900 px) — System Governance and Delegation ceilings.
10. `laptop_1366_package_detail.png` (1366 × 768 px) — Enterprise laptop tab overflow demonstration.
11. `tablet_landscape_1024_works.png` (1024 × 768 px) — Tablet landscape table scrolling behavior.
12. `tablet_portrait_768_dashboard.png` (768 × 1024 px) — Tablet portrait metric card wrapping.
13. `tablet_portrait_768_work_detail.png` (768 × 1024 px) — Tablet portrait content compression against fixed sidebar.
14. `mobile_390_dashboard.png` (390 × 844 px) — Mobile dashboard showing sidebar 134px content crushing.
15. `mobile_390_works_register.png` (390 × 844 px) — Mobile works register horizontal blowout.
16. `mobile_390_package_detail.png` (390 × 844 px) — Mobile package detail layout defect.
