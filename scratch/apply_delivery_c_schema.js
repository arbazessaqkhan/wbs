/**
 * JKSPDC Delivery C Schema Migration
 * Creates tables and indexes for Completion & Post-Completion Management:
 * 1. ContractCompletionReadiness (C1)
 * 2. ContractTechnicalAcceptance (C2)
 * 3. ContractCompletionCertificate (C3)
 * 4. ContractHandover (C4)
 * 5. ContractWarrantyObligation (C5)
 * 6. PostCompletionDefect (C5)
 * 7. ContractAmcObligation (C6)
 * 8. ContractAmcVisit (C6)
 * 9. ContractPackageClosure (C7/C8)
 * 10. WorkFormalClosure (C8)
 */

const Database = require('better-sqlite3');

function applyDeliveryCSchema(dbPath) {
  console.log(`Applying Delivery C Schema to ${dbPath}...`);
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');

  db.transaction(() => {
    // 1. ContractCompletionReadiness (C1)
    db.exec(`
      CREATE TABLE IF NOT EXISTS ContractCompletionReadiness (
        id TEXT PRIMARY KEY,
        projectId TEXT NOT NULL,
        workId TEXT,
        status TEXT NOT NULL DEFAULT 'NOT_STARTED',
        targetCompletionDate DATETIME,
        assessmentDate DATETIME,
        assessedById TEXT,
        assessedByName TEXT,
        assessedByRole TEXT,
        overallScorePercent REAL DEFAULT 0,
        checklistJson TEXT NOT NULL DEFAULT '[]',
        isDepartmentalWork INTEGER NOT NULL DEFAULT 0,
        reviewRemarks TEXT,
        actionRequiredRemarks TEXT,
        acceptedAt DATETIME,
        acceptedById TEXT,
        acceptedByName TEXT,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_comp_readiness_project ON ContractCompletionReadiness(projectId);
      CREATE INDEX IF NOT EXISTS idx_comp_readiness_work ON ContractCompletionReadiness(workId);
      CREATE INDEX IF NOT EXISTS idx_comp_readiness_status ON ContractCompletionReadiness(status);
    `);

    // 2. ContractTechnicalAcceptance (C2)
    db.exec(`
      CREATE TABLE IF NOT EXISTS ContractTechnicalAcceptance (
        id TEXT PRIMARY KEY,
        projectId TEXT NOT NULL,
        workId TEXT,
        acceptanceRef TEXT NOT NULL UNIQUE,
        acceptanceType TEXT NOT NULL,
        title TEXT NOT NULL,
        trialRunStart DATETIME,
        trialRunEnd DATETIME,
        trialRunHours REAL,
        uninterruptedHoursTarget REAL,
        uninterruptedHoursAchieved REAL,
        performanceMetricsJson TEXT DEFAULT '{}',
        observations TEXT,
        deviationsJson TEXT DEFAULT '[]',
        isConditional INTEGER NOT NULL DEFAULT 0,
        conditionsJson TEXT DEFAULT '[]',
        resolutionDueDate DATETIME,
        decisionStatus TEXT NOT NULL DEFAULT 'PROPOSED',
        decisionReference TEXT,
        decisionIssuedBy TEXT,
        decisionIssuedAt DATETIME,
        decisionRemarks TEXT,
        delegationRef TEXT,
        witnessingOfficersJson TEXT DEFAULT '[]',
        supportingDocUrls TEXT DEFAULT '[]',
        createdById TEXT,
        createdByName TEXT,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tech_accept_project ON ContractTechnicalAcceptance(projectId);
      CREATE INDEX IF NOT EXISTS idx_tech_accept_work ON ContractTechnicalAcceptance(workId);
      CREATE INDEX IF NOT EXISTS idx_tech_accept_status ON ContractTechnicalAcceptance(decisionStatus);
    `);

    // 3. ContractCompletionCertificate (C3)
    db.exec(`
      CREATE TABLE IF NOT EXISTS ContractCompletionCertificate (
        id TEXT PRIMARY KEY,
        projectId TEXT NOT NULL,
        workId TEXT,
        certificateNumber TEXT NOT NULL UNIQUE,
        certificateType TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'DRAFT',
        actualCompletionDate DATETIME NOT NULL,
        inspectionDate DATETIME,
        contractualCompletionDate DATETIME,
        scopeCovered TEXT NOT NULL,
        outstandingExceptions TEXT,
        exceptionsResolved INTEGER NOT NULL DEFAULT 0,
        recommendedById TEXT,
        recommendedByName TEXT,
        recommendedAt DATETIME,
        recommendationRemarks TEXT,
        issuedById TEXT,
        issuedByName TEXT,
        issuedByRole TEXT,
        issuedByDesignation TEXT,
        issuedAt DATETIME,
        approvingAuthority TEXT,
        delegationRef TEXT,
        documentUrl TEXT,
        remarks TEXT,
        supersededByRef TEXT,
        cancellationReason TEXT,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_comp_cert_project ON ContractCompletionCertificate(projectId);
      CREATE INDEX IF NOT EXISTS idx_comp_cert_work ON ContractCompletionCertificate(workId);
      CREATE INDEX IF NOT EXISTS idx_comp_cert_status ON ContractCompletionCertificate(status);
      CREATE INDEX IF NOT EXISTS idx_comp_cert_type ON ContractCompletionCertificate(certificateType);
    `);

    // 4. ContractHandover (C4)
    db.exec(`
      CREATE TABLE IF NOT EXISTS ContractHandover (
        id TEXT PRIMARY KEY,
        projectId TEXT NOT NULL,
        workId TEXT,
        handoverRef TEXT NOT NULL UNIQUE,
        handoverType TEXT NOT NULL DEFAULT 'FULL_HANDOVER',
        status TEXT NOT NULL DEFAULT 'INITIATED',
        handoverDate DATETIME NOT NULL,
        facilityLocation TEXT,
        assetReference TEXT,
        receivingDepartmentUnitId TEXT,
        receivingDepartmentName TEXT NOT NULL,
        receivingOfficerId TEXT,
        receivingOfficerName TEXT NOT NULL,
        receivingOfficerDesignation TEXT,
        handedOverEquipmentJson TEXT DEFAULT '[]',
        asBuiltDrawingsHanded INTEGER NOT NULL DEFAULT 0,
        asBuiltDrawingsRef TEXT,
        omManualsHanded INTEGER NOT NULL DEFAULT 0,
        omManualsRef TEXT,
        sparePartsHanded INTEGER NOT NULL DEFAULT 0,
        sparePartsListRef TEXT,
        keysAccessCardsHanded INTEGER NOT NULL DEFAULT 0,
        softwareCredentialsHanded INTEGER NOT NULL DEFAULT 0,
        trainingCompleted INTEGER NOT NULL DEFAULT 0,
        trainingDetails TEXT,
        openDefectsList TEXT,
        handoverRemarks TEXT,
        acknowledgementRemarks TEXT,
        formalAcceptanceRef TEXT,
        formalAcceptedAt DATETIME,
        formalAcceptedBy TEXT,
        delegationRef TEXT,
        supportingDocUrls TEXT DEFAULT '[]',
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_handover_project ON ContractHandover(projectId);
      CREATE INDEX IF NOT EXISTS idx_handover_work ON ContractHandover(workId);
      CREATE INDEX IF NOT EXISTS idx_handover_status ON ContractHandover(status);
    `);

    // 5. ContractWarrantyObligation (C5)
    db.exec(`
      CREATE TABLE IF NOT EXISTS ContractWarrantyObligation (
        id TEXT PRIMARY KEY,
        projectId TEXT NOT NULL,
        workId TEXT,
        obligationType TEXT NOT NULL,
        title TEXT NOT NULL,
        scopeItem TEXT,
        contractClause TEXT NOT NULL,
        triggeringEvent TEXT NOT NULL,
        triggerReference TEXT NOT NULL,
        startDate DATETIME NOT NULL,
        durationMonths REAL NOT NULL,
        durationDays INTEGER,
        endDate DATETIME NOT NULL,
        responsiblePartyName TEXT NOT NULL,
        responsiblePartyEmail TEXT,
        responsibleOfficerName TEXT,
        responsibleOfficerId TEXT,
        linkedRetentionAmount REAL,
        linkedBankGuaranteeId TEXT,
        status TEXT NOT NULL DEFAULT 'ACTIVE',
        inspectionScheduleJson TEXT DEFAULT '[]',
        remarks TEXT,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL,
        FOREIGN KEY (linkedBankGuaranteeId) REFERENCES BankGuarantee(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_warranty_project ON ContractWarrantyObligation(projectId);
      CREATE INDEX IF NOT EXISTS idx_warranty_work ON ContractWarrantyObligation(workId);
      CREATE INDEX IF NOT EXISTS idx_warranty_status ON ContractWarrantyObligation(status);
      CREATE INDEX IF NOT EXISTS idx_warranty_type ON ContractWarrantyObligation(obligationType);
    `);

    // 6. PostCompletionDefect (C5)
    db.exec(`
      CREATE TABLE IF NOT EXISTS PostCompletionDefect (
        id TEXT PRIMARY KEY,
        warrantyObligationId TEXT NOT NULL,
        projectId TEXT NOT NULL,
        workId TEXT,
        defectRef TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        locationOrAsset TEXT,
        severity TEXT NOT NULL DEFAULT 'MAJOR',
        detectedDate DATETIME NOT NULL,
        detectedBy TEXT NOT NULL,
        noticeReference TEXT,
        noticeIssuedDate DATETIME,
        contractorNotifiedDate DATETIME,
        rectificationDeadline DATETIME NOT NULL,
        contractorActionTaken TEXT,
        contractorReportedDate DATETIME,
        reinspectionDate DATETIME,
        reinspectedBy TEXT,
        reinspectionResult TEXT DEFAULT 'PENDING',
        status TEXT NOT NULL DEFAULT 'REPORTED',
        closedAt DATETIME,
        closedById TEXT,
        closedByName TEXT,
        closureDecisionRef TEXT,
        recoveryActionTaken TEXT,
        supportingDocUrls TEXT DEFAULT '[]',
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (warrantyObligationId) REFERENCES ContractWarrantyObligation(id) ON DELETE CASCADE,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_defect_warranty ON PostCompletionDefect(warrantyObligationId);
      CREATE INDEX IF NOT EXISTS idx_defect_project ON PostCompletionDefect(projectId);
      CREATE INDEX IF NOT EXISTS idx_defect_work ON PostCompletionDefect(workId);
      CREATE INDEX IF NOT EXISTS idx_defect_status ON PostCompletionDefect(status);
      CREATE INDEX IF NOT EXISTS idx_defect_severity ON PostCompletionDefect(severity);
    `);

    // 7. ContractAmcObligation (C6)
    db.exec(`
      CREATE TABLE IF NOT EXISTS ContractAmcObligation (
        id TEXT PRIMARY KEY,
        projectId TEXT NOT NULL,
        workId TEXT,
        amcRef TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        scopeCovered TEXT NOT NULL,
        servicePeriodStart DATETIME NOT NULL,
        servicePeriodEnd DATETIME NOT NULL,
        intervalFrequency TEXT NOT NULL DEFAULT 'QUARTERLY',
        targetUptimePercentage REAL DEFAULT 95.0,
        maxResponseHours REAL,
        maxResolutionHours REAL,
        serviceContractValue REAL,
        responsibleAgency TEXT NOT NULL,
        responsibleAgencyContact TEXT,
        verifyingOfficerName TEXT,
        verifyingOfficerId TEXT,
        status TEXT NOT NULL DEFAULT 'ACTIVE',
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_amc_project ON ContractAmcObligation(projectId);
      CREATE INDEX IF NOT EXISTS idx_amc_work ON ContractAmcObligation(workId);
      CREATE INDEX IF NOT EXISTS idx_amc_status ON ContractAmcObligation(status);
    `);

    // 8. ContractAmcVisit (C6)
    db.exec(`
      CREATE TABLE IF NOT EXISTS ContractAmcVisit (
        id TEXT PRIMARY KEY,
        amcObligationId TEXT NOT NULL,
        projectId TEXT NOT NULL,
        workId TEXT,
        visitRef TEXT NOT NULL UNIQUE,
        visitType TEXT NOT NULL DEFAULT 'SCHEDULED_PREVENTIVE',
        scheduledDate DATETIME,
        actualDate DATETIME NOT NULL,
        incidentReportedAt DATETIME,
        responseAt DATETIME,
        resolvedAt DATETIME,
        responseTimeHours REAL,
        resolutionTimeHours REAL,
        measuredUptimePercentage REAL,
        slaCompliant INTEGER NOT NULL DEFAULT 1,
        workPerformed TEXT NOT NULL,
        serviceReportNumber TEXT,
        serviceReportUrl TEXT,
        contractorPersonnel TEXT,
        status TEXT NOT NULL DEFAULT 'SUBMITTED',
        verificationRemarks TEXT,
        verifiedById TEXT,
        verifiedByName TEXT,
        verifiedAt DATETIME,
        linkedPaymentId TEXT,
        linkedBillNumber TEXT,
        supportingDocUrls TEXT DEFAULT '[]',
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (amcObligationId) REFERENCES ContractAmcObligation(id) ON DELETE CASCADE,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL,
        FOREIGN KEY (linkedPaymentId) REFERENCES Payment(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_amc_visit_amc ON ContractAmcVisit(amcObligationId);
      CREATE INDEX IF NOT EXISTS idx_amc_visit_project ON ContractAmcVisit(projectId);
      CREATE INDEX IF NOT EXISTS idx_amc_visit_work ON ContractAmcVisit(workId);
      CREATE INDEX IF NOT EXISTS idx_amc_visit_status ON ContractAmcVisit(status);
      CREATE INDEX IF NOT EXISTS idx_amc_visit_payment ON ContractAmcVisit(linkedPaymentId);
    `);

    // 9. ContractPackageClosure (C7/C8)
    db.exec(`
      CREATE TABLE IF NOT EXISTS ContractPackageClosure (
        id TEXT PRIMARY KEY,
        projectId TEXT NOT NULL UNIQUE,
        workId TEXT,
        closureRef TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'DRAFT_ASSESSMENT',
        closureDate DATETIME,
        technicalAcceptanceSatisfied INTEGER NOT NULL DEFAULT 0,
        completionCertificateSatisfied INTEGER NOT NULL DEFAULT 0,
        takingOverSatisfied INTEGER NOT NULL DEFAULT 0,
        dlpSatisfied INTEGER NOT NULL DEFAULT 0,
        amcSatisfied INTEGER NOT NULL DEFAULT 0,
        finalBillSettled INTEGER NOT NULL DEFAULT 0,
        retentionDischarged INTEGER NOT NULL DEFAULT 0,
        securitiesDischarged INTEGER NOT NULL DEFAULT 0,
        disputesResolved INTEGER NOT NULL DEFAULT 0,
        asBuiltDocsArchived INTEGER NOT NULL DEFAULT 0,
        exceptionsAllowed INTEGER NOT NULL DEFAULT 0,
        exceptionsJustification TEXT,
        authorizedExceptionOrderRef TEXT,
        finalContractValue REAL NOT NULL,
        totalPaidToContractor REAL NOT NULL,
        totalRecoveriesAndDeductions REAL NOT NULL,
        remainingFinancialCommitment REAL NOT NULL DEFAULT 0,
        closedById TEXT,
        closedByName TEXT,
        closedByRole TEXT,
        closureOrderRef TEXT,
        delegationRef TEXT,
        closureRemarks TEXT,
        supportingDocUrls TEXT DEFAULT '[]',
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_pkg_closure_project ON ContractPackageClosure(projectId);
      CREATE INDEX IF NOT EXISTS idx_pkg_closure_work ON ContractPackageClosure(workId);
      CREATE INDEX IF NOT EXISTS idx_pkg_closure_status ON ContractPackageClosure(status);
    `);

    // 10. WorkFormalClosure (C8)
    db.exec(`
      CREATE TABLE IF NOT EXISTS WorkFormalClosure (
        id TEXT PRIMARY KEY,
        workId TEXT NOT NULL UNIQUE,
        closureRef TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'DRAFT',
        closureDate DATETIME,
        allPackagesClosed INTEGER NOT NULL DEFAULT 0,
        departmentalWorkClosed INTEGER NOT NULL DEFAULT 0,
        sharedObligationsResolved INTEGER NOT NULL DEFAULT 0,
        finalApprovedWorkCost REAL NOT NULL,
        totalWorkDisbursements REAL NOT NULL,
        closedById TEXT,
        closedByName TEXT,
        closureOrderRef TEXT,
        delegationRef TEXT,
        closureRemarks TEXT,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (workId) REFERENCES Work(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_work_closure_work ON WorkFormalClosure(workId);
      CREATE INDEX IF NOT EXISTS idx_work_closure_status ON WorkFormalClosure(status);
    `);
  })();

  console.log('Delivery C Schema applied successfully!');
  db.close();
}

if (require.main === module) {
  const target = process.argv[2] || 'dev.db';
  applyDeliveryCSchema(target);
}

module.exports = { applyDeliveryCSchema };

