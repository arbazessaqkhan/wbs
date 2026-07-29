Understanding of the E2E Project Tracking System for JKSPDC
1. Purpose of the System
JKSPDC requires an end-to-end project tracking system to monitor the complete execution cycle of awarded works, from the LOA stage to final completion. The system should track all important phases, timelines, submissions, approvals, delays, extensions, liquidated damages (LDs), and payments in a single monitoring platform.
The objective is to ensure that every stage of the project is properly recorded, monitored, and controlled, so that JKSPDC has a clear real-time view of what is happening in each project phase, what is pending, what has been approved, what is delayed, and what action is required from either JKSPDC or the contractor.
2. What LOA Covers
The Letter of Award (LOA) is not just a single document. It consists of:
The original tender document
All corrigendums issued against the tender
The contractor must also submit, as part of the initial phase before work or may need in between in any phase starts:
The work breakdown schedule
Required submission documents from the contractor
3. Project Phases to Be Tracked
The system must track all major phases of the project, not only design. Design is important, but it is only one part of the complete workflow.
The overall process includes:
Document submission
Design stage
Design approval
Supply stage
Procurement stage
SITC stage
Milestone completion
Payment processing
Delay handling
Extension approval
LD application
Final closure
Each phase should have its own timeline, planned date, actual date, status, and remarks.
4. Design Stage Workflow
The design stage can work in two ways:
JKSPDC provides the design to the contractor, or
The contractor prepares the design and submits it to JKSPDC for approval first
In case the contractor prepares the design, it cannot proceed further until it is approved by JKSPDC.
For example, if the design stage is allotted 3 months, then it must be further broken down according to the scope and monitored against that schedule. Once the design is approved, the next stage, such as supply, can proceed.
A contractor should not be allowed to directly start supplying or executing work without completing the required design approval stage wherever applicable.
5. Delay, Extension, and LD
Every phase has a defined timeline.
If the delay is from the contractor’s side, then LD should be applicable as per contract conditions.
If the delay is from JKSPDC’s side, then the contractor should be granted a suitable extension of time.
The system should clearly identify the reason for delay and classify it as:
Contractor delay
JKSPDC delay
Approved extension
LD applicable
No delay
This is important for proper contractual monitoring and dispute avoidance.
6. Payment Tracking
The system should also track payments across the project lifecycle.
Some payments are released only after specific milestones, such as approval of design by JKSPDC. Therefore, the payment module should be linked with the milestone and approval workflow.
The system should be able to show:
Which payment is due
Which milestone triggered the payment
Whether the required approval has been received
Whether the payment has been released
Whether payment is pending due to incomplete documentation or pending approval
This will help maintain a direct connection between work progress and financial release.
7. Schedule and Progress Monitoring
Before execution begins, the contractor submits a schedule. This schedule should be used as the baseline for monitoring actual progress.
The system should use PERT chart-based tracking and show progress visually, such as:
Green when work is on track
Red when there is delay or slippage
The monitoring should not only show overall delay, but also help identify exactly which milestone, activity, or submission is behind schedule.
8. Recording Exact Status of Each Milestone
The system should record the exact status of every activity or milestone, such as:
Submitted
Under review
Approved
Rejected
Pending revision
Started
In progress
Completed
Delayed
Extended
LD applicable
This should apply to both documents and execution milestones.
The main objective is to track exactly what happened, when it happened, and whether it met the planned milestone or not.
9. Early Warning System (EWS) Example for HEP Project
For the EWS project in a HEP power house, the contractor is responsible for marking levels on the project side and implementing automatic alarms or hooters that activate when the marked level is crossed.
This is a field-level implementation item and must be treated as part of the project scope and tracking system.
The system should monitor:
Whether the marking was done as per scope
Whether the automatic alarm/hooter system has been installed
Whether the tested trigger level is working correctly
Whether the implementation is completed within the defined timeline
This example shows that the tracking system must support not only document and design workflows, but also actual site execution items.
10. Roles in the System
The system should work with clear roles so that every action is assigned to the right authority.
10.1 Admin / System Administrator
The Admin manages master data, user accounts, access rights, project creation, role allocation, and system settings. The Admin does not usually approve project technical work, but ensures the system runs properly and securely.
10.2 JKSPDC Project Owner / Nodal Officer
This role is responsible for overall project monitoring from JKSPDC side. The nodal officer tracks milestones, reviews submissions, checks delays, approves extensions where applicable, and ensures the project is progressing as per contract. This role now also explicitly encompasses all technical approval duties, including design reviews, and all contract monitoring tasks to ensure compliance with LOA-linked documents and contractual obligations.
10.5 Contractor / Project Execution Team
The contractor is responsible for submitting the work breakdown schedule, documents, designs if required, execution plans, supply details, progress updates, site implementation status, and completion submissions. The contractor must update actual progress and respond to observations or pending approvals.
10.6 Finance / Billing Officer
This role tracks payment eligibility, milestone-linked payment release, approval-based payments, pending bills, and document completeness before release of payment.
10.7 Site Engineer / Inspection Officer
This role checks field execution, physical progress, installation status, site markings, testing, commissioning, and actual achievement of milestones. This is especially important in HEP and EWS-related field items.
10.8 Management / Reviewer (MD / Company Owner)
This role is strictly for viewing project dashboards, progress trends, overall delays, status reports, PERT deviation, LD exposure, extension cases, and payment status. This allows the MD/Company Owner to track all project phases with ease for decision-making and review without performing any active tasks in the system.
10.9 Responsibility Matrix for Timelines & Progress
| **Data Point**            | **Responsible Role** | **Purpose**                                                                                                        |
| ------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Phase Structure**       | System Admin         | Defines the project shell (Design, Supply, SITC, etc.), ensuring consistency across all projects.                  |
| **Planned Dates**         | Contractor           | Proposes the schedule for each phase through the Work Breakdown Schedule (WBS).                                    |
| **Baseline Approval**     | Nodal Officer        | Reviews, approves, and locks the planned dates to establish the contractual baseline schedule.                     |
| **Actual Dates / Status** | Contractor           | Enters actual start/end dates, milestone completion, and periodic progress updates during execution.               |
| **Verification**          | Site Engineer        | Verifies the contractor's reported progress against on-site execution and validates actual status before approval. |

11. End-to-End Story: How the Process Will Work
Step 1: Award of Work
The project starts when the LOA is issued after tender finalization. The LOA includes the original tender document and all corrigendums. This becomes the base contract reference inside the system.
Step 2: Initial Contractor Submissions
After LOA, the contractor must submit the required work breakdown schedule and the required submission documents. These may be required before work starts or at the stage where the contract conditions demand them.
The system records:
Submission date
Document status
Pending items
Approval requirement
Remarks
Step 3: Project Creation and Baseline Setup
JKSPDC sets up the project shell and defines mandatory phases. The contractor submits a detailed Work Breakdown Schedule (WBS) for every phase. The Nodal Officer reviews and validates this against the LOA. Once approved, these timelines are "locked" as the Project Baseline, and the system generates the PERT chart to track planned progress.
The PERT chart is generated to show the planned sequence and timing of activities.
Step 4: Design Stage
If the design is provided by JKSPDC, the contractor proceeds as per approved design.
If the contractor prepares the design, it must first be submitted for review and approval.
The system tracks:
Design submission
Review
Approval
Revision
Rejection
Re-submission
If the design stage is delayed, the system marks the delay by comparing "Actual" updates provided by the Contractor against the "Locked" Baseline created in Step 3, and applies LD or extension depending on responsibility.
Step 5: Approval and Release to Next Stage
Once design is approved, the system permits movement to the next stage such as supply or execution, as per scope. If the design is not approved, the contractor cannot proceed where approval is mandatory.
Step 6: Supply, Procurement, and SITC Monitoring
The system then tracks supply, procurement, installation, testing, and commissioning. These activities are not treated as secondary; they are equally important and are tracked with the same seriousness as design.
Each phase is monitored for progress by comparing "Actual" updates provided by the Contractor against the "Locked" Baseline created in Step 3, specifically tracking:
Start date
Completion date
Delay
Remarks
Supporting documents
Milestone completion
Step 7: Delay Review and Action
At each milestone, the system checks whether the work is on schedule by comparing "Actual" updates provided by the Contractor against the "Locked" Baseline created in Step 3.
If delay happens:
Contractor delay leads to LD
JKSPDC-caused delay leads to extension
The reason is recorded clearly
Revised dates are updated
Step 8: Payment Release
When a milestone is approved, the payment linked with that stage becomes eligible. The finance role checks the milestone completion, approval status, and documents before releasing payment.
The system records:
Due payment
Trigger milestone
Approved / pending status
Released date
Pending reason
Step 9: Early Warning and Field-Level Monitoring
For HEP or EWS-related items, the system tracks whether site markings, alarms, hooters, or alert systems have been implemented exactly as per scope.
The contractor must provide progress updates, and site officers must verify actual implementation. If the marked level is crossed or the required equipment is not installed on time, the system flags it.
Step 10: Completion and Closure
Once all phases, tests, documents, and payments are complete, the system marks the project as closed. Final remarks, completion certificates, and closure records are stored for audit and future reference.
12. Overall Objective
The final system should provide a complete monitoring dashboard for JKSPDC projects, showing the full lifecycle of each awarded work from LOA to completion.
It should help JKSPDC track:
Contract documents
Contractor submissions
Design approvals
Phase-wise progress
PERT schedule deviations
Milestone completion
Payments
Delays
Extensions
LDs
Site implementation status
The main goal is to ensure accountability, timely execution, and transparent project control across all phases.
12. Logical Enhancements
The system will include the following advanced logical features to ensure seamless operations:
Automated Notification Engine: The system will trigger real-time alerts and notifications for pending approvals, upcoming milestone deadlines, and identified project delays to keep all stakeholders informed.
Formal Communication Log: An integrated internal messaging platform will be provided for each project to maintain a formal record of all communications between JKSPDC and the contractor.
Document Version Control: To maintain a clear audit trail, the system will track every revision and version of submitted designs and documents, ensuring the most recent approved version is always accessible.
Historical Analytics: The platform will offer benchmarking tools to compare current project performance against historical data, helping in better planning and execution for future works.
13. Workflow and Role-Based Dashboard Visibility
Each role will have a tailored dashboard focused on their specific responsibilities:
Contractor Dashboard: Enables viewing of active submissions, pending tasks, and real-time submission status.
Nodal Officer Dashboard: Provides a view of project-wide milestone progress, the approval queue, and delay heatmaps.
Site Engineer Dashboard: Displays site-specific checklists, inspection logs, and field implementation status.
Finance Officer Dashboard: Focuses on the payment eligibility queue directly linked to approved milestones.
Management/MD Dashboard: Offers a high-level overview of project health, total financial exposure, and overall delay trends for strategic review.


Role: Act as a Senior Systems Architect and Technical Product Manager.

Task: Design and document the complete End-to-End (E2E) Project Tracking System for JKSPDC, ensuring full compliance with the following operational requirements.

Core Scope:
Design a unified monitoring platform that tracks the lifecycle of awarded works from the Letter of Award (LOA) stage to final project closure. The system must treat every phase (Design, Procurement, Supply, SITC, etc.) as an equally critical sub-project.

1. System Hierarchy & Data Structure:
Baseline Integrity: All projects must start with a "Locked Baseline" (Planned dates) approved by the Nodal Officer after reviewing the Contractor’s Work Breakdown Schedule (WBS).
Phased Tracking: Every project must be broken into mandatory phases. Each phase must track: Start Date, Completion Date, Status (Submitted, Under Review, Approved, etc.), Remarks, and Documentation.
Dependency Logic: The system must enforce gates (e.g., Design Approval is mandatory before Supply/Execution begins).
Delay Analytics: Implement logic to classify delays as: Contractor Delay (triggers LD), JKSPDC Delay (triggers Extension), or No Delay.

2. Role-Based Access Control (RBAC) & Dashboards:
Design the specific dashboard view for each role:
Admin: Master data, user account management, and system security.
Nodal Officer: Project-wide oversight, milestone queue, approval gatekeeper, delay heatmaps, and contract compliance monitoring.
Contractor: Submission management, WBS updates, execution status entry, and observation response.
Site Engineer: Field verification, inspection logs, and physical progress validation against actual ground reality.
Finance Officer: Milestone-linked payment eligibility engine (payments only unlocked upon approval/documentation completeness).
Management (MD/Owner): High-level strategic dashboard (read-only) focusing on PERT deviations, financial exposure, and project health trends.

3. Operational Workflow (End-to-End):
Project Initiation: LOA upload (Tender + Corrigendums) creates the Project Shell.
Baseline Setup: Contractor submits WBS; Nodal Officer validates; System locks baseline and generates a PERT chart.
Execution & Monitoring: Contractor inputs Actual Progress; Site Engineer verifies. System flags variances (Actual vs. Baseline) in real-time.
Early Warning System (EWS): Include logic for site-specific execution items (e.g., alarms, markings) with automated threshold triggers.

4. Logical Features:
Automated Notification Engine: Real-time alerts for impending deadlines and pending approvals.
Formal Communication Log: A dedicated audit trail for all project discussions.
Version Control: Mandatory versioning for all uploaded designs and documents.
Financial Integration: Direct links between milestone completion, documentation, and payment eligibility.

Deliverables Required:
Provide a structured System Architecture breakdown.
Define the core Database Entity relationships (e.g., Project, Phase, Task, Role, Document, Payment).
Outline the specific logic for the PERT-based tracking system.
Detail the workflow state-machine (from "Award" to "Closure").
Ensure all business rules (LDs, Extensions, Approvals) are clearly mapped to system triggers.

Technical Stack Requirements:
Framework: Use Next.js (latest version, App Router) with TypeScript.
State Management: Use TanStack Query (React Query) for server state (handling dashboard updates and caching).
Styling: Tailwind CSS with Radix UI / Shadcn UI for accessible, enterprise-grade components.
Database ORM: Use Prisma to manage the relational data structure.
Authentication: Use Auth.js (NextAuth) to enforce strict RBAC for the defined roles.
