const Database = require('better-sqlite3');
const db = new Database('dev.db');

try {
  console.log('Seeding rich demonstration Contract & Scope data for Baglihar packages...');

  // --- PACKAGE 1: Hydro-Mechanical Overhaul Package A (₹6.50 Cr) ---
  db.prepare(`
    UPDATE Project
    SET agreementNumber = 'JKSPDC/MD/AGR/2026/08',
        agreementDate = '2026-03-28T00:00:00.000Z',
        contractCategory = 'HYDRO_MECHANICAL',
        contractDescription = 'Turnkey hydro-mechanical overhaul of 3x150MW Francis turbine units, governor oil pressure upgrade, and wicket gate realignment at Baglihar Stage-II.',
        currency = 'INR',
        engineerInChargeName = 'Er. Abdul Rashid Wani',
        engineerInChargeDesignation = 'Superintending Engineer (E&M), Baglihar HEP',
        engineerInChargeOffice = 'O/o Superintending Engineer (E&M), JKSPDC Chanderkote, Ramban',
        commencementBasis = 'SITE_HANDOVER',
        commencementTriggerDate = '2026-04-01T00:00:00.000Z',
        completionPeriodMonths = 18,
        completionPeriodDays = 548,
        commencementDate = '2026-04-01T00:00:00.000Z',
        contractualCompletionDate = '2027-10-01T00:00:00.000Z',
        governingClauseRemarks = 'As per GCC Clause 12.2 read with SCC Clause 4.1, contractual duration commences upon verified site handover protocols.',
        commencementRemarks = 'Site handed over jointly on 01-Apr-2026 in presence of Executive Engineer (Civil) and OEM Chief Commissioning Representative.',
        commencementRequiresReview = 0
    WHERE id = 'pkg-demo-baglihar-01'
  `).run();

  // Scope Items for Package 1
  db.prepare(`DELETE FROM ContractScopeRevision WHERE projectId = 'pkg-demo-baglihar-01'`).run();
  db.prepare(`DELETE FROM ContractScopeItem WHERE projectId = 'pkg-demo-baglihar-01'`).run();
  
  const pkg1Items = [
    {
      id: 'scope-bgl1-01',
      itemType: 'EQUIPMENT_SUPPLY',
      itemNumber: 'EQ-01',
      description: '150MW Francis Turbine Runner Assemblies in 13Cr4Ni Martensitic Stainless Steel, dynamically balanced with cavitation-resistant overlay',
      technicalSpecification: '150 MW / 130m design head, 13Cr4Ni steel grade with hard chromium plating on runner blades and labyrinth crowns',
      category: 'Turbine Hardware',
      unit: 'Sets',
      quantity: 2,
      acceptedRate: 17500000,
      totalAmount: 35000000,
      oemManufacturer: 'Voith Hydro GmbH',
      modelNumber: 'VH-FR-150-MOD3',
      drawingReference: 'DWG-BGL2-TURB-01',
      frequency: null,
      expectedEvidence: 'OEM Factory Inspection Certificate',
      responsibleParty: 'Voith-Andritz Consortium',
      sourceDocumentRef: 'e-NIT Vol II Spec Schedule C',
      displayOrder: 1,
    },
    {
      id: 'scope-bgl1-02',
      itemType: 'EQUIPMENT_SUPPLY',
      itemNumber: 'EQ-02',
      description: 'Electro-Hydraulic Digital Governor Control System complete with dual-redundant PLC processors and 40 bar Nitrogen accumulator oil pressure units',
      technicalSpecification: 'Frequency sensitivity 0.01Hz, servo actuator response time < 0.2s, IEC 61131-3 compliant dual PLC architecture',
      category: 'Governor System',
      unit: 'Sets',
      quantity: 3,
      acceptedRate: 4500000,
      totalAmount: 13500000,
      oemManufacturer: 'Andritz Hydro',
      modelNumber: 'HIPR-40-DIG',
      drawingReference: 'DWG-BGL2-GOV-03',
      frequency: null,
      expectedEvidence: 'FAT Certificate & Calibration Report',
      responsibleParty: 'Voith-Andritz Consortium',
      sourceDocumentRef: 'NIT Vol II Sec 4.2',
      displayOrder: 2,
    },
    {
      id: 'scope-bgl1-03',
      itemType: 'BOQ_ITEM',
      itemNumber: '1.01',
      description: 'Precision in-situ line boring of head cover pivot rings, wicket gate bush line replacement, and clearance realignment to < 0.25mm tolerance',
      technicalSpecification: 'Laser optical alignment within 0.05mm radial runout, bronze bushings to BS 1400 PB2 standard',
      category: 'In-Situ Machining',
      unit: 'Units',
      quantity: 3,
      acceptedRate: 3000000,
      totalAmount: 9000000,
      oemManufacturer: null,
      modelNumber: null,
      drawingReference: null,
      frequency: null,
      expectedEvidence: 'Bore Gauge Alignment Inspection Sheet',
      responsibleParty: 'Contractor',
      sourceDocumentRef: 'NIT Schedule of Quantities Item 1',
      displayOrder: 3,
    },
    {
      id: 'scope-bgl1-04',
      itemType: 'SERVICE_DELIVERABLE',
      itemNumber: 'DEL-01',
      description: 'Site Installation, Dry-Run Pre-commissioning, Dynamic Balancing, and 72-Hour Continuous Trial Run Testing',
      technicalSpecification: 'Vibration velocity < 1.8 mm/s RMS under 100% full load rejection as per ISO 10816-5',
      category: 'Testing & Commissioning',
      unit: 'Lump Sum',
      quantity: 1,
      acceptedRate: 7500000,
      totalAmount: 7500000,
      oemManufacturer: null,
      modelNumber: null,
      drawingReference: null,
      frequency: 'Milestone Final',
      expectedEvidence: 'Joint Commissioning Certificate signed by EIC, CE Generation and OEM Representative',
      responsibleParty: 'Voith-Andritz Consortium Lead',
      sourceDocumentRef: 'Contract Agreement Schedule D',
      displayOrder: 4,
    },
  ];

  for (const item of pkg1Items) {
    db.prepare(`
      INSERT INTO ContractScopeItem (
        id, projectId, itemType, itemNumber, description, technicalSpecification,
        category, unit, quantity, acceptedRate, totalAmount, oemManufacturer,
        modelNumber, drawingReference, frequency, expectedEvidence, responsibleParty,
        sourceDocumentRef, displayOrder, revisionNumber, status, createdAt, updatedAt
      ) VALUES (
        @id, 'pkg-demo-baglihar-01', @itemType, @itemNumber, @description, @technicalSpecification,
        @category, @unit, @quantity, @acceptedRate, @totalAmount, @oemManufacturer,
        @modelNumber, @drawingReference, @frequency, @expectedEvidence, @responsibleParty,
        @sourceDocumentRef, @displayOrder, 1, 'ACCEPTED', datetime('now'), datetime('now')
      )
    `).run(item);

    db.prepare(`
      INSERT INTO ContractScopeRevision (
        id, scopeItemId, projectId, revisionNumber, changeType, previousQuantity,
        newQuantity, previousRate, newRate, previousAmount, newAmount, amendmentRef,
        reason, authorizedBy, createdAt
      ) VALUES (
        @revId, @id, 'pkg-demo-baglihar-01', 1, 'CREATED', NULL,
        @quantity, NULL, @acceptedRate, NULL, @totalAmount, 'Original Contract Agreement',
        'Initial contract scope schedule established under LOA', 'Managing Director, JKSPDC', datetime('now')
      )
    `).run({ ...item, revId: 'rev-' + item.id });
  }

  // Payment Terms for Package 1
  db.prepare(`DELETE FROM ContractPaymentTerm WHERE projectId = 'pkg-demo-baglihar-01'`).run();
  const pkg1Terms = [
    {
      id: 'pt-bgl1-01',
      milestoneName: 'Mobilization & Equipment Order Advance',
      sequence: 1,
      percentage: 10.0,
      fixedAmount: 6500000,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      applicableItemGroup: 'All Items',
      triggerEvent: 'Site mobilization, submission and verification of unconditional Advance Bank Guarantee of equivalent value',
      requiredEvidence: 'Verified Advance BG from scheduled commercial bank and deployment report confirmed by EIC',
      contractReference: 'GCC Clause 14.2 & SCC Clause 8.1',
      remarks: 'Recoverable pro-rata from subsequent milestone supply payments',
    },
    {
      id: 'pt-bgl1-02',
      milestoneName: 'Delivery of Turbine Runner & Governor Equipment at Site',
      sequence: 2,
      percentage: 50.0,
      fixedAmount: 32500000,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      applicableItemGroup: 'Supply Portions (EQ-01 & EQ-02)',
      triggerEvent: 'Safe site receipt, visual inspection, verification of packing list and OEM Factory Acceptance Test (FAT) clearance',
      requiredEvidence: 'Consignee Receipt Certificate (CRC) and OEM Witnessed Factory Test Certificate',
      contractReference: 'GCC Clause 14.3(a)',
      remarks: 'Subject to insurance transit clearance',
    },
    {
      id: 'pt-bgl1-03',
      milestoneName: 'Completion of Erection, Line Boring and Realignment',
      sequence: 3,
      percentage: 25.0,
      fixedAmount: 16250000,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      applicableItemGroup: 'Installation & Machining',
      triggerEvent: 'Successful in-situ boring, runner mounting, shaft alignment and head cover sealing protocol acceptance',
      requiredEvidence: 'Joint Alignment Measurement Protocol signed by EIC',
      contractReference: 'GCC Clause 14.3(b)',
      remarks: 'Intermediate engineering milestone sign-off',
    },
    {
      id: 'pt-bgl1-04',
      milestoneName: 'Trial Run, Performance Testing and Commercial Handover',
      sequence: 4,
      percentage: 15.0,
      fixedAmount: 9750000,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      applicableItemGroup: 'Commissioning & Handover',
      triggerEvent: 'Successful 72-hour continuous commercial operation on full load with vibration and temperature parameters within ISO limits',
      requiredEvidence: 'Commercial Handover Certificate signed by Chief Engineer (Generation)',
      contractReference: 'GCC Clause 14.3(c) & Clause 18',
      remarks: 'Concludes main execution; initiates 12-month Defect Liability Period (DLP)',
    },
  ];

  for (const pt of pkg1Terms) {
    db.prepare(`
      INSERT INTO ContractPaymentTerm (
        id, projectId, milestoneName, sequence, percentage, fixedAmount,
        calculationBasis, applicableItemGroup, triggerEvent, requiredEvidence,
        contractReference, remarks, createdAt, updatedAt
      ) VALUES (
        @id, 'pkg-demo-baglihar-01', @milestoneName, @sequence, @percentage, @fixedAmount,
        @calculationBasis, @applicableItemGroup, @triggerEvent, @requiredEvidence,
        @contractReference, @remarks, datetime('now'), datetime('now')
      )
    `).run(pt);
  }

  // Bank Guarantees for Package 1
  db.prepare(`DELETE FROM BankGuarantee WHERE projectId = 'pkg-demo-baglihar-01'`).run();
  db.prepare(`
    INSERT INTO BankGuarantee (
      id, projectId, bgNumber, type, instrumentCategory, issuingBank, branchName,
      amount, issueDate, expiryDate, claimExpiryDate, isVerified, status, remarks,
      createdAt, updatedAt
    ) VALUES (
      'bg-bgl1-pbg', 'pkg-demo-baglihar-01', 'BG-SBI-2026-BGL-01', 'PERFORMANCE_BG', 'PERFORMANCE_BG',
      'State Bank of India', 'Commercial Branch, Residency Road, Srinagar',
      6500000, '2026-03-25T00:00:00.000Z', '2027-12-31T00:00:00.000Z', '2028-01-31T00:00:00.000Z',
      1, 'ACTIVE', 'Verified via SFMS confirmation message ID SBISFMS20260325998', datetime('now'), datetime('now')
    )
  `).run();


  // --- PACKAGE 2: Penstock & Valve Refurbishment Package B (₹4.95 Cr) ---
  db.prepare(`
    UPDATE Project
    SET agreementNumber = 'JKSPDC/MD/AGR/2026/09',
        agreementDate = '2026-03-28T00:00:00.000Z',
        contractCategory = 'CIVIL',
        contractDescription = 'Main inlet valve pit civil refurbishment, penstock surface blast cleaning, internal epoxy ceramic anti-cavitation lining at Baglihar-II.',
        currency = 'INR',
        engineerInChargeName = 'Er. Farooq Ahmad Lone',
        engineerInChargeDesignation = 'Executive Engineer (Civil Maintenance), Baglihar HEP',
        engineerInChargeOffice = 'O/o Executive Engineer (Civil), JKSPDC Chanderkote, Ramban',
        commencementBasis = 'AGREEMENT_DATE',
        commencementTriggerDate = '2026-03-28T00:00:00.000Z',
        completionPeriodMonths = 12,
        completionPeriodDays = 365,
        commencementDate = '2026-04-01T00:00:00.000Z',
        contractualCompletionDate = '2027-04-01T00:00:00.000Z',
        governingClauseRemarks = 'Contractual timeline governed strictly by Agreement signing date as stipulated in Special Conditions Clause 3.1.',
        commencementRemarks = 'Mobilization commenced on 01-Apr-2026.',
        commencementRequiresReview = 0
    WHERE id = 'pkg-demo-baglihar-02'
  `).run();

  // Scope Items for Package 2 (Civil BOQ)
  db.prepare(`DELETE FROM ContractScopeRevision WHERE projectId = 'pkg-demo-baglihar-02'`).run();
  db.prepare(`DELETE FROM ContractScopeItem WHERE projectId = 'pkg-demo-baglihar-02'`).run();
  const pkg2Items = [
    {
      id: 'scope-bgl2-01',
      itemType: 'BOQ_ITEM',
      itemNumber: '1.01',
      description: 'Ultra high-pressure hydro-blasting and abrasive grit blast cleaning of steel penstock inner shell to Sa 2.5 standard with surface profile 75-100 microns',
      technicalSpecification: 'ISO 8501-1 Sa 2.5, chloride salt contamination < 20 mg/m2',
      category: 'Surface Preparation',
      unit: 'sqm',
      quantity: 12500,
      acceptedRate: 1200,
      totalAmount: 15000000,
      oemManufacturer: null,
      modelNumber: null,
      drawingReference: null,
      frequency: null,
      expectedEvidence: 'Surface Cleanliness Protocol',
      responsibleParty: 'Contractor',
      sourceDocumentRef: 'BOQ Bill No. 1 Item 1.1',
      displayOrder: 1,
    },
    {
      id: 'scope-bgl2-02',
      itemType: 'BOQ_ITEM',
      itemNumber: '1.02',
      description: 'Application of solvent-free ceramic reinforced epoxy anti-cavitation protective coating system (dry film thickness 500 microns) applied in two cross coats',
      technicalSpecification: 'Direct-to-metal epoxy ceramic composite, pull-off adhesion > 15 MPa (ASTM D4541), abrasion resistance < 30mg loss (ASTM D4060)',
      category: 'Protective Lining',
      unit: 'sqm',
      quantity: 12500,
      acceptedRate: 2100,
      totalAmount: 26250000,
      oemManufacturer: 'Carboline / Belzona',
      modelNumber: 'Plasite 4500S',
      drawingReference: 'DWG-BGL2-PEN-04',
      frequency: null,
      expectedEvidence: 'Holiday Spark Test Clearance Report',
      responsibleParty: 'Contractor',
      sourceDocumentRef: 'BOQ Bill No. 1 Item 1.2',
      displayOrder: 2,
    },
    {
      id: 'scope-bgl2-03',
      itemType: 'BOQ_ITEM',
      itemNumber: '2.01',
      description: 'High-pressure contact grouting of penstock bifurcation thrust block anchor zones with micro-fine non-shrink polymer cementitious grout',
      technicalSpecification: 'Compressive strength 60 MPa at 28 days, bleeding 0%, flow cone efflux time 18-22 seconds',
      category: 'Structural Grouting',
      unit: 'MT',
      quantity: 250,
      acceptedRate: 33000,
      totalAmount: 8250000,
      oemManufacturer: 'Sika India',
      modelNumber: 'SikaGrout 214',
      drawingReference: null,
      frequency: null,
      expectedEvidence: 'Cube Test Crushing Strength Certificates',
      responsibleParty: 'Contractor',
      sourceDocumentRef: 'BOQ Bill No. 2 Item 2.1',
      displayOrder: 3,
    },
  ];

  for (const item of pkg2Items) {
    db.prepare(`
      INSERT INTO ContractScopeItem (
        id, projectId, itemType, itemNumber, description, technicalSpecification,
        category, unit, quantity, acceptedRate, totalAmount, oemManufacturer,
        modelNumber, drawingReference, frequency, expectedEvidence, responsibleParty,
        sourceDocumentRef, displayOrder, revisionNumber, status, createdAt, updatedAt
      ) VALUES (
        @id, 'pkg-demo-baglihar-02', @itemType, @itemNumber, @description, @technicalSpecification,
        @category, @unit, @quantity, @acceptedRate, @totalAmount, @oemManufacturer,
        @modelNumber, @drawingReference, @frequency, @expectedEvidence, @responsibleParty,
        @sourceDocumentRef, @displayOrder, 1, 'ACCEPTED', datetime('now'), datetime('now')
      )
    `).run(item);

    db.prepare(`
      INSERT INTO ContractScopeRevision (
        id, scopeItemId, projectId, revisionNumber, changeType, previousQuantity,
        newQuantity, previousRate, newRate, previousAmount, newAmount, amendmentRef,
        reason, authorizedBy, createdAt
      ) VALUES (
        @revId, @id, 'pkg-demo-baglihar-02', 1, 'CREATED', NULL,
        @quantity, NULL, @acceptedRate, NULL, @totalAmount, 'Contract Agreement Annexure B',
        'Accepted contract BOQ schedule', 'Superintending Engineer (Civil), JKSPDC', datetime('now')
      )
    `).run({ ...item, revId: 'rev-' + item.id });
  }

  // Payment Terms for Package 2
  db.prepare(`DELETE FROM ContractPaymentTerm WHERE projectId = 'pkg-demo-baglihar-02'`).run();
  const pkg2Terms = [
    {
      id: 'pt-bgl2-01',
      milestoneName: 'Mobilization & Equipment Setup',
      sequence: 1,
      percentage: 10.0,
      fixedAmount: 4950000,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      applicableItemGroup: 'All Items',
      triggerEvent: 'Mobilization of blast cleaning rigs, dehumidifiers and safety inspection clearance',
      requiredEvidence: 'Site Inspection Report and Advance BG',
      contractReference: 'Clause 6.1 of Agreement',
      remarks: 'Pro-rata recovery from running bills',
    },
    {
      id: 'pt-bgl2-02',
      milestoneName: 'Penstock Surface Preparation Clearance',
      sequence: 2,
      percentage: 30.0,
      fixedAmount: 14850000,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      applicableItemGroup: 'Surface Prep (Item 1.01)',
      triggerEvent: 'Completion and testing of blast cleaning to Sa 2.5 across full 12,500 sqm inner surface',
      requiredEvidence: 'Cleanliness & Surface Profile Test Certificates',
      contractReference: 'Clause 6.2 of Agreement',
      remarks: 'Subject to chloride concentration testing clearance',
    },
    {
      id: 'pt-bgl2-03',
      milestoneName: 'Epoxy Ceramic Coating Application & Holiday Testing',
      sequence: 3,
      percentage: 45.0,
      fixedAmount: 22275000,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      applicableItemGroup: 'Coating (Item 1.02)',
      triggerEvent: 'Application of 500 micron coating and 100% spark holiday testing with zero pinhole defects',
      requiredEvidence: 'NABL Accredited Holiday Spark Test Protocol Report',
      contractReference: 'Clause 6.3 of Agreement',
      remarks: 'Coating application verified under controlled humidity',
    },
    {
      id: 'pt-bgl2-04',
      milestoneName: 'Hydrostatic Filling & Final Handover',
      sequence: 4,
      percentage: 15.0,
      fixedAmount: 7425000,
      calculationBasis: 'PERCENTAGE_OF_CONTRACT_VALUE',
      applicableItemGroup: 'Final Completion',
      triggerEvent: 'Successful penstock filling, hydrostatic holding test and zero leakage certification',
      requiredEvidence: 'Commercial Handover Certificate signed by CE Civil',
      contractReference: 'Clause 6.4 of Agreement',
      remarks: 'Initiates 12-month DLP',
    },
  ];

  for (const pt of pkg2Terms) {
    db.prepare(`
      INSERT INTO ContractPaymentTerm (
        id, projectId, milestoneName, sequence, percentage, fixedAmount,
        calculationBasis, applicableItemGroup, triggerEvent, requiredEvidence,
        contractReference, remarks, createdAt, updatedAt
      ) VALUES (
        @id, 'pkg-demo-baglihar-02', @milestoneName, @sequence, @percentage, @fixedAmount,
        @calculationBasis, @applicableItemGroup, @triggerEvent, @requiredEvidence,
        @contractReference, @remarks, datetime('now'), datetime('now')
      )
    `).run(pt);
  }

  // Bank Guarantee for Package 2
  db.prepare(`DELETE FROM BankGuarantee WHERE projectId = 'pkg-demo-baglihar-02'`).run();
  db.prepare(`
    INSERT INTO BankGuarantee (
      id, projectId, bgNumber, type, instrumentCategory, issuingBank, branchName,
      amount, issueDate, expiryDate, claimExpiryDate, isVerified, status, remarks,
      createdAt, updatedAt
    ) VALUES (
      'bg-bgl2-pbg', 'pkg-demo-baglihar-02', 'BG-JKB-2026-BGL-02', 'PERFORMANCE_BG', 'PERFORMANCE_BG',
      'The Jammu & Kashmir Bank Ltd', 'Corporate Branch, Railhead Complex, Jammu',
      4950000, '2026-03-25T00:00:00.000Z', '2027-06-30T00:00:00.000Z', '2027-07-31T00:00:00.000Z',
      1, 'ACTIVE', 'Verified via SFMS confirmation message JKBISFMS202603250014', datetime('now'), datetime('now')
    )
  `).run();

  console.log('Demonstration Contract & Scope data successfully seeded in dev.db.');
} finally {
  db.close();
}
