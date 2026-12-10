// يبني نسخة من App.jsx للاختبار في Node: يضيف تصديرًا لدوال المحرك المحاسبي الداخلية ويجمّعها بـ esbuild.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.join(root, 'tests', '.cache');
export const ENGINE_EXPORTS = ['invDelUnlink', 'invDelUnlinkTxt', 'invHasStockLink', 'INV_STOCK_LINK_MSG', 'INV_STOCK_LINK_CN_MSG', 'invStockLinkMsg', 'invIsCvPay', 'invPaysWithLegacy', 'legacyPayScan', 'LEGACY_SCAN_HEAD', 'legacyScanRows', 'invCnIdx', 'invRemCtx', 'invOpenRem', 'buildNotifEvents', 'invLegacyHit', 'LEGACY_HIT_MSG', 'invLegacyBlockMsg', 'cvLegacyBlock', 'depBrRanges', 'depBrAt', 'depBrFrom', 'depBrOf', 'depBrToggle', 'assetBrAt', 'assetBrSave', 'WHT_ACC', 'whtOn', 'whtTypes', 'whtRateOk', 'whtTypeOk', 'whtOkTypes', 'whtSupOf', 'whtNonRes', 'whtPayBlock', 'whtAmtOf', 'whtApply', 'whtShares', 'whtRows', 'cashVoucherHtml', 'posAppPricesOn', 'posAppPrice', 'posListPrice', 'posAppHasPrices', 'posPriceListErr', 'DS_PRE_ACC', 'dsPreRanges', 'dsPreAt', 'dsPreOpen', 'dsPreFrom', 'dsHanded', 'dsPreOpenItem', 'dsCashMoves', 'dsHandCheck', 'dsDupScan', 'lvArt80Txt', 'lrUnpaidOn', 'lvLateSplit', 'lvUnpaidFor', 'lvUnpaidMonths', 'lvYmLbl', 'impOn', 'impAccOk', 'impLossOk', 'assetDepPlan', 'assetBookOn', 'impCheck', 'impApprove', 'assetDepStart', 'assetRevs', 'faRevOn', 'faStateAt', 'faRevCheck', 'faEditErr', 'assetDispBook', 'FA_CATS_DEF', 'faCatOn', 'faCats', 'faCatOf', 'faLeaseWarn', 'faRoll', 'faTradeOn', 'faInvNet', 'faInvOf', 'faInvChoices', 'faInvErr', 'FA_SALE_TAX', 'FA_NOPAY', 'faSaleVat', 'ZK_ACC', 'ZK_EXP', 'zkJeOn', 'zkCheck', 'zkApprove', 'ppfOn', 'ppfLines', 'ppfPlug', 'ppfCheck', 'ppfApprove', 'RSV_ACC', 'rsvSwOn', 'rsvOn', 'rsvProfit', 'rsvSuggest', 'rsvCheck', 'rsvApprove', 'fsNotesOn', 'fsBalances', 'fsPolicyDrafts', 'notesPack', 'apAdvOn', 'apAdvAt', 'AP_ADV_CODE', 'apApprOn', 'apApprLimit', 'apNeedsAppr', 'apDraftDup', 'apDraftApprove', 'EQS_ROWS', 'expDeptKey', 'expCatsDeptable', 'deptMapSuggest', 'deptMapAt', 'expDeptOf', 'expDeptPending', 'DEPT_PICK', 'budVOn', 'chqOn', 'stmtRulesOn', 'stmtRuleMatch', 'stmtRuleCheck', 'payRunOn', 'payRunPropose', 'payRunMake', 'payRunStale', 'supPayStale', 'closingPayStale', 'offsetStale', 'cvCopyOn', 'cvCopyForm', 'payDateCheck', 'payVoidOn', 'payVoidCheck', 'payVoidApply', 'autoRevOn', 'revSchedOk', 'revDueList', 'revApply', 'apDueOn', 'supplierAging', 'subChkOn', 'subledgerChecks', 'stmtLinkOn', 'stmtKeys', 'stmtLinked', 'budActive', 'budMonthMap', 'budCanApprove', 'budNewVersion', 'budApprove', 'ppOn', 'ppSchedule', 'ppCheck', 'ppApprove', 'eclAllowOk', 'eclRecOf', 'eclOn', 'eclAllowBal', 'eclWoOf', 'eclCheck', 'eclApprove', 'mkmSrcOn', 'mkmSrvSet', 'mkmEff', 'loyPiiOn', 'loyNamesByBr', 'loyStrip', 'loyWithNames', 'loyPiiPlan', 'mkmOn', 'mkmRecord', 'mkmDiff', 'mkmCompare', 'mkmViolations', 'mktCtlOn', 'mktCanExport', 'mktCanExportAll', 'mktUndoPending', 'loyMonthAdj', 'posLoyOpening', 'posMisLoyRanges', 'posMisLoyFrom', 'posMisLoyAt', 'posGlNote', 'cvLive', 'cvApprAt', 'cvApprOpenFrom', 'cvNeedsAppr', 'cvApprove', 'DS_BLOCKED', 'dsOpenFrom', 'dsMapOf', 'dsAccOk', 'dsAccOf', 'dsPostDate', 'dsFundOf', 'dsCashOut', 'dsBankOk', 'dsRouteAt', 'dsRouteOpen', 'dsLive', 'dsBlockReason', 'lockedLedgerSig', 'deptOn', 'deptList', 'deptPL', 'DEPT_SHARED', 'ctlBarOn', 'finPicture', 'fxRevalRows', 'closeAutoChecks', 'closeManualState', 'closeLockBlock', 'equityStatement', 'posGlDay', 'posGlIndex', 'posGlLines', 'posGlCheck', 'mkcRecord', 'lytRecord', 'lytDocId', 'mkcDiff', 'mkcCompare', 'lytCompare', 'signDeclaration', 'lvReturnPlan', 'lvTrack', 'leaveSignDoc', 'mktUnmergeBlock', 'splitOps', 'composeOps', 'outOfScopeRecords', 'rwPendSplit', 'rwUndoTx', 'MKT_BR_CV', 'mktBrOn', 'mktRecBranch', 'mktMergesLive', 'promoEligible', 'couponWhy', 'promoDiscPct', 'promoMarginCheck', 'loyX', 'loyTier', 'loyEarnX', 'loyExpiring', 'loyPeriodicTx', 'mktProfiles', 'rewardCoupon', 'mktCfg', 'mktCanApprove', 'mktAlias', 'mktConsentOf', 'mktCanContact', 'crmBuild', 'crmSegment', 'crmDupes', 'mktKpis', 'moveIdx', 'recurNext', 'recurDue', 'recurApply', 'INV_CLS', 'XI_CLS', 'accClsOf', 'invCls', 'isLayout', 'cfoDash', 'finRecs', 'CTL_CAT', 'CTL_SEV', 'REC_PRI', 'REC_DEPT', 'HUBS', 'HUB_BASE', 'hubTabs', 'HR_TABS', 'appOfTab', 'appTaskBadges', 'homeKpis', 'isLateWork', 'recRealized', 'newAction', 'CTL_ST', 'CTL_FLOW', 'ctlScan', 'caseSync', 'caseMove', 'FA_RATIOS', 'faSnap', 'faQuality', 'finAnalyze', 'MCP_KINDS', 'mcpPlanJournal', 'mcpPlanReclass', 'mcpApplyReclass', 'mcpPlanExp', 'periodLocked', 'lockedLedgerChanged', 'yearEndDates', 'yearEndNext', 'pjNumber', 'pjStamp', 'pjBackfill', 'pjMissing', 'xiDetect', 'xiPlan', 'xiRecords', 'xiNum', 'XI_TEMPLATE', 'catListOf', 'catsFor', 'catOf', 'recDomains', 'domCfgOf', 'domOk', 'domFilter', 'userBrIds', 'DOMAIN_DEF', 'posYmOf', 'posSplitOn', 'posSplitDoc', 'posJoin', 'brRead', 'brWrite', 'posSplitBranch', 'posUnsplitBranch', 'posKey', 'loyAudit', 'LOY_AUDIT_WHY', 'growthDigest', 'aiGrowthClean', 'AI_GROWTH_PRESETS', 'commsCfgOf', 'commsRender', 'smsParts', 'commsQuiet', 'commsTplErr', 'COMMS_VARS', 'brReport', 'BRR_CH', 'dtLocal', 'arTime', 'recCfgOf', 'recIndex', 'recFor', 'recStats', 'REC_DEF', 'campNextNo', 'campStatusOf', 'campStats', 'campSpend', 'CAMP_ST', 'autoCfgOf', 'payrollAccrualApply', 'poSuggestions', 'autoAlerts', 'prevMonthOf', 'canEditRec', 'editPermOf', 'EDIT_KINDS', 'voiceNorm', 'projList', 'projectPL', 'projNextCode', 'CV_KIND', 'fefoPick', 'lotsFor', 'expiryLots', 'posReturnCalc', 'posReturnable', 'posHoldPut', 'posHoldRecall', 'POS_HOLD_MAX', 'posRefundOptions', 'posReturnLoyDed', 'jeLive', 'jeOwner', 'canApproveJe', 'gosiNewSched', 'gosiNewAuto', 'payrollRowsOf', 'payFactor', 'otRateOf', 'otFromAttendance', 'stockShortages', 'computeSmartAlerts', 'applyCashVoucher', 'cvNextNo', 'partyOpenDocs', 'assignVouchers', 'voucherList', 'syncSaleMoves', 'saleDayUse', 'saleUse', 'saleRecipeItems', 'itemLedger', 'closeAlertEvents', 'closeAlertsCfg', 'closeAlertFor', 'cutoutPixels', 'prepWasteStats', 'normDigits', 'normScan', 'posPaper', 'posReceiptHtml', 'posShiftHtml', 'prepBatchState', 'prepShelfH', 'BR_PURCHASERS', 'poWhOf', 'syncPoInbox', 'INV_BILLERS', 'stmtRuleFind', 'stmtBatchCfg', 'stmtBatchPlan', 'stmtBatchReport', 'stmtDescKey', 'stmtGroups', 'stmtLearn', 'stmtSuggest', 'buildAccounting', 'buildPartners', 'stockByWh', 'stockCosting', 'itemAvgCosts', 'LANDED_BY', 'LANDED_ACC_CONS', 'landedOn', 'landedBy', 'lndDate', 'landedLive', 'landedReceipts', 'landedSrcAccs', 'landedAlloc', 'landedEvents', 'COST_ADJ_ACC', 'costAdjOn', 'costAdjLive', 'costAdjEvents', 'costAdjPreview', 'siStamp', 'siVerify', 'siRem', 'sha256Hex',
  'eosCumAt', 'eosEntitledAmt', 'eosFullAmt', 'eosYears', 'leaveBalance', 'leaveDeductPlan', 'lvDays', 'customerAging', 'fmtNA', 'naErr', 'countSchedule', 'monthLedger', 'snapMonths', 'parseMt940', 'stNum', 'stDate', 'parseCsvGrid', 'stAddDays', 'posTotals', 'posDaySummary', 'posCashNet', 'piDetect', 'piAggregate', 'salesDaySource', 'PAY_GUESS', 'findDupInvoices', 'invNoNorm', 'promoActive', 'promoLineDisc', 'posPriceCart', 'loyEarn', 'loyBal', 'loyRedeemMax', 'normPhone', 'posOrdersStats',
  // v38.2 — ضوابط المخزون وإدخال الأرقام
  'tafqeet', 'partGross', 'partYield', 'wasteCfg', 'wasteDaily', 'wasteRows', 'countCfgOf', 'aItemsOf',
  // v38.6 — الأنماط الشاذة
  'detectAnomalies',
  // v38.7 — سجل الإجراءات
  'actionMetric', 'actionEffect', 'actionFromAnomaly', 'anomKey',
  // v38.8 — توقع المبيعات
  'forecastSales',
  // v38.9 — التدفق النقدي المرتبط بالتوقع
  'cashForecast', 'vatStatus',
  // v39.0 — الشراء من التوقع
  'purchasePlan',
  // v39.1 — التنبيهات المهمة والتقارير
  'complianceItems', 'leaseSchedule', 'vatRegister', 'supplierPurchReport',
  // v39.2 — تخطيط العمالة
  'staffingPlan', 'ROLES', 'rolePost', 'sigDigest', 'sigVerify', 'profitDays', 'profitMissing', 'menuEngineering', 'savingsOpps', 'savingsTrack', 'savingsMeasure', 'cardStmtLines', 'cardRecon', 'cardSettlePlan', 'fsStatus', 'fsInRange', 'cashCountStatus', 'ccOpenShifts', 'maintStatus', 'archivePlan', 'archKey', 'detectStmtMap', 'parseXlsxGrid', 'recipeRaw', 'recipeCost', 'prepUnitCost', 'usageReport', 'prepMix', 'prepPlan', 'recipeKcal', 'productKcal', 'dataFootprint', 'kcalPerUnit', 'ibanStatus', 'ibanApply', 'ibanNorm', 'IBAN_APPROVERS', 'verifyBackup', 'mzbkDecrypt', 'isMzbk', 'clrData', 'clrRecord', 'clrKeyId', 'tbNorm', 'tenantBrand', 'tbCss', 'tbHeadHtml', 'TB_NEUTRAL', 'rptPivot', 'rptTpl', 'salesInvoiceHtml', 'gsearch', 'gsNorm', 'kbAction', 'tnRemember', 'tnHref', 'tnOkId', 'roleDash', 'roleDashList', 'roleDashDefault', 'RD_DEF', 'clrSigRef', 'clrDiff', 'clrCompare', 'clrOn', 'fjData', 'fjStatus', 'fjRecord', 'fjDiff', 'fjCompare', 'fjOn', 'fpLockedTo', 'fpOn', 'fjLegacyRecord', 'jeAutoSt', 'fdDate', 'fdData', 'fdProg', 'fdPaid', 'fdRecord', 'fdDiff', 'fdCompare', 'fdDiffFields', 'fdSame', 'fdCore', 'FD_REF', 'flIncPlan', 'flIncMerge', 'FL_FULL_MS', 'fdVoidKeys', 'posOpenYms', 'posMcUse', 'POS_MC_TTL', 'fdVoidSplit', 'fdVoidEntry', 'fdDiagRows', 'fdDiagSummary', 'fdFieldAr', 'fdMirrorAudit', 'FD_LOG_MS', 'invPaidSum', 'vatCloseLive', 'costMethod', 'costCompare', 'glLedger', 'acctActivity', 'myWorkGroups', 'ACCT_GROUPS', 'ACCT_SECTIONS', 'MZ_LOGO_HTML', 'rptShell', 'rptFlat', 'rptTotals', 'rptHtml', 'makeXlsx', 'rptXlsxRows', 'makeRptXlsx', 'rptCsv', 'depMethod', 'deprSchedule', 'wfTiers', 'wfRequired', 'poNeedsAppr', 'wfState', 'wfCanAct', 'wfApprove', 'negStockChanges', 'negStockMsg', 'posAreas', 'tableArea', 'areasErr', 'salesByArea', 'posDrivers', 'dlvNeeded', 'dlvRecord', 'dlvMove', 'dlvSummary', 'rfqNextNo', 'rfqCompare', 'rfqToPOs', 'pmPeriod', 'profitMatrix', 'itemBin', 'binSort', 'binOrder', 'dedupeSameId', 'findRecentDups', 'findDupClosings', 'clDayKey', 'dirOf', 'clrMerge', 'clrRead', 'prodNeeds', 'prodCheck', 'prodMoves', 'prepItemOf', 'posTables', 'kdsOn', 'openTab', 'tabSum', 'tableStates', 'kdsLive', 'kdsTicket', 'posTrim', 'ppvReport', 'invTurnover',
  // v39.4 — استيراد نقاط البيع ومطابقتها
  'piHour', 'piCutoff', 'posRecon', 'salesDays', 'importDraftClosing',
  // v56.2 — MUKTASAB POS الدفعة 1 (حراس الإلغاء والترقيم وحساب الطاولة)
  'cssTakeAt', 'printPageBox', 'printPagesCss', 'PRINT_NARROW', 'printFitDecide', 'printFitHint', 'PRINT_FIT_MIN', 'PRINT_LAND_AT', 'buildClosingA4', 'A4_CSS',   // v56.82 هوامش الطباعة
  'docDefang', 'csvSafe', 'csvCell', 'docCssSafe', 'docFaceSafe', 'docPageSafe', 'sigSvg', 'qrSvg', 'posZHtml', 'DOC_SANDBOX', 'docCsv', '_xe', 'escH', 'signDocHtml', 'positionJdHtml', 'voucherHtml', 'printPartnerStatement', 'printReceipt', 'printClosingA4', 'printIncomeA4', 'arDate', 'arDT', 'printA4', 'exportExcel',   // v56.94 إصلاح XSS في المطبوعات وحقن الصيغ
  'posVoidBlock', 'posSeqSeed', 'posChainSeed', 'posNextNo', 'posTabCuts', 'posReturnHtml',
  // v56.4 — الدفعة 2a: سجلات فواتير نقطة البيع
  'posrOn', 'posrData', 'posrVoidData', 'posrRecord', 'posrDiff', 'posrCompare',
  // v56.7 — C4 التطابق التام بالهللات
  'toHal', 'isHal', 'finStrictOn',
  // v56.9 — D1 دفتر القيود المخزّن
  'FL_START', 'flOn', 'flKey', 'flNo', 'flLines', 'flRecord', 'flScope', 'flCompare', 'flOpening',
  'FL_GROUPS', 'flLvl', 'flGroupOf', 'flUnclassified', 'flReversalOf',
  'flReadOn', 'flEntriesOf', 'flBalDiff',
  // v56.46 — البيع الآجل من نقطة البيع
  'posArBrViewOn', 'posArBranchRows', 'posCreditOn', 'posCreditOk', 'posCreditList', 'posCreditAmt', 'posCreditDue', 'posArCust', 'posArDayKeys', 'arDocs', 'posArRem', 'posArRefundMax', 'posCreditSnap', 'computeIncome',
  // v56.50 — إرسال الرسائل للعملاء
  'COMMS_KINDS', 'COMMS_JOB_ST', 'commsSendOn', 'commsCanApprove', 'commsRiy', 'commsQuietRiy', 'commsPhoneOk', 'commsMask', 'commsFilterOf', 'commsApprCanon', 'commsJobErr', 'commsAudience', 'commsJobMove', 'commsNextNo',
  // v56.51 — المقترحات الضريبية الأربعة
  'rcmOn', 'rcmRate', 'rcmSupOf', 'rcmInvAcc', 'rcmPrepaidAvail', 'rcmApply', 'rcmLines', 'whtSummary', 'whtDueDay', 'whtUnpaidAt', 'whtDueAlert', 'whtSettleWarn', 'siConvOn', 'SI_CONV_REASON', 'siConvOf', 'siConvCheck', 'siConvert', 'bdvOn', 'bdvMonths', 'bdvBasis', 'bdvStartOf', 'bdvAddMonths', 'bdvDocOf', 'bdvAmtOf', 'bdvCheck', 'bdvRecOf',
  // v56.52 — نقطة البيع المرحلة 3: المطعم
  'restCfg', 'coversOf', 'posWaiters', 'coversEff', 'salesByWaiter', 'tabRemain', 'tabSplitItems', 'tabSplitSet', 'tabPartPriced', 'tabSplitReset', 'tabPayPart', 'tabMerge', 'kdsStations', 'kdsStationOf', 'kdsStationsErr', 'kdsSplit', 'kdsPrepReport', 'kdsPrepSheets',
  // v56.53 — نقطة البيع المرحلة 5أ: العمل دون اتصال
  'posOffOn', 'POS_OB_KINDS', 'posObKey', 'posObItem', 'posObSort', 'posSyncErr', 'posSyncDelay', 'posStoreIdb', 'posStoreLs', 'posStoreMem', 'posStoreOpen', 'posObMigrate', 'posObRestore', 'posSyncLog', 'posSyncLogList', 'posSyncRun', 'posOffRetLimit', 'posOffRetPending', 'posOffRetCheck', 'posOffRetReview',
  // v56.53 — معالجة المراجعة الأمنية
  'posLockRun', 'posOnMark', 'posOnFresh', 'posOnClear', 'posRetHashSrc', 'posOffRetAudit', 'posChainGaps',
  // v56.54 — نقطة البيع 5ب: نوع حد المرتجع، سجل الأجهزة، فتح التطبيق دون إنترنت
  'POS_ORET_MODES', 'POS_ORET_PERIODS', 'posOffRetRule', 'POS_SRV_TAG', 'POS_DEVNO_KEY', 'posDevRegOn', 'posDevNoGet', 'posDevNoSet', 'posDevSrvTag', 'posDevKey', 'posDevTagPick', 'POS_SW_FLAG', 'POS_SW_CACHE', 'posShellOn', 'posSwIsPos', 'posSwWarmList', 'posSwSync',
  // v56.56 — قرارات المالك 2026-11-27 على نقطة البيع
  'posChainGapsDay', 'tabSplitEqual', 'tabPartTotals', 'tabPayWhole', 'posConflicts', 'POS_CONFLICT_ROLES', 'posConflictResolve', 'posConflictBulkKeep', 'AI_CENTRAL_ROLES', 'aiCentralOk', 'tabConflictMark', 'posConflictBlock', 'tabCouponMove', 'EQ_LINE_NAME', 'posDiscOf', 'posItemLines', 'posRetEqItems', 'posRetItemLines', 'EQ_CP_USE', 'tabEqCpRelease', 'tabEqCpAllVoid', 'tabEqCpMark', 'posConflictOn', 'posConflictLate', 'pcrWrite', 'pcrLoad', 'pcrCached', 'pcfRec', 'pcfWrite', 'pcfPut', 'pcfLoad', 'pcfCached', 'pcfMissing', 'pcfGate', 'pcfNeedRes', 'tabPartVoid', 'tabPaidParts', 'tabReOpen', 'tabRemainFree', 'tabRemainPay', 'tabCpHeldCarry', 'tabPartHasCp', 'PCF_READ_MSG', 'saleRetUse', 'posSwUrlOk', 'POS_SW_WARM_MAX', 'posShellOff', 'posSwShellList',
  // v56.55 — البند F: قراءة فاتورة المورد بالذكاء الاصطناعي كمقترح
  'AI_INV_ROLES', 'AI_INV_FIELDS', 'aiInvOn', 'aiInvCheck', 'aiInvSim', 'aiInvEdited', 'purKey', 'vatNoOk',
  // v56.57 — قراءة فاتورة الخدمات والمصروفات كمقترح
  'AI_SVC_MAX_ACCS', 'aiSvcAccList', 'aiSvcLastAcc', 'aiSvcCheck', 'aiSvcLinesEdited',
  // v56.61 — كشوف البنوك (BANK-H-04..08) وفهرس كشوف الجهات (PERF-H-02) ومساعدات التنفيذ القديم في اختبار التطابق
  'ST_DATE_BAD', 'stMonthOk', 'stRange', 'stSuggestMonth', 'stFileKind', 'stBinaryText', 'stDateScan', 'stDateNotes', 'stNetMatch', 'stLinesOf', 'stBookAt', 'stFullMatch', 'stRecMemo', 'crLineKey', 'CRS_OVER_TOL', 'csvDelim', 'stHdrWords', 'bpIndex',
  // v56.63 — م-1 (الخطوتان لإدارة الوصول) وقرار المالك على فواتير المبيعات
  'siTabOk', 'CORE_SCOPE_MSG', 'accessMfaNeeded', 'ACCESS_MFA_MSG', 'CORE_COLS', 'BR_COLS',
  // v56.73 — المرحلة 3 الخطوة 1: مكتبة السجلات العامة + ربط حسابات الفروع
  'REC_SPECS', 'recLegacyDiff', 'recRecord', 'recDiff', 'recPlan', 'recCompare', 'recDiffers', 'OPS_TIER', 'opsTierOf', 'opsRecMirrorOf', 'opsRecInventory',
  'BRA_FAM', 'acctMapOn', 'seedBranchAccounts', 'braFixedCodes', 'branchAcctNext', 'branchAcctFill', 'braHistCodes', 'BRA_FL_MSG', 'braLedgerGate', 'braWillAlloc', 'braSyncWith', 'braHoldCode', 'branchAcctHolding', 'BRA_MIN_CV', 'braReleasePlan', 'APP_CV', 'branchAcctSync', 'braAssignedCodes', 'braCodeOf', 'branchAcctUnsaved', 'branchAcctErrors', 'branchAcctRows', 'branchBanks',
  'posArCustMap', 'cvPosSplit', 'cvPosAllocOk', 'payTotal', 'payLabel', 'eclLive', 'eclR2', 'PAY_ADD_TYPES', 'contactOf', 'PT_TYPE', 'partnerCode', 'invPayments', 'today', 'bankOfBranch', 'monthEnd', 'sum', 'acctCloseDate', 'acctSafeOps', 'CRS_ST',
  // v56.75 — المرحلة 3 الخطوة 2: تحويل القراءة (finRecords.read و posRecords.read) والتحميل التزايدي
  'finReadOn', 'posrReadOn', 'fdReadItem', 'fdReadMerge', 'fjReadItem', 'fjReadMerge', 'posrReadItem', 'posrReadMerge', 'p3ReadOps', 'p3Unflag', 'P3_COLS', 'finReadGate', 'posrReadGate',
  'p3AtMs', 'p3IncPlan', 'p3IncMerge', 'p3Marker', 'p3VerifyPick', 'finReadAnomalies', 'posrReadAnomalies', 'p3Sig', 'P3_VERIFY_MAX', 'p3IncLoad', 'businessDay', 'FD_KINDS', 'posrState',
  // v56.76 — المرحلة 3 الخطوة 3: سجلات المخزون المحمية ops_rec (نسخ موازٍ)
  'OPSR_KINDS', 'OPSR_POLICY', 'OPSR_AR', 'OPSR_SPECS', 'OPSR_BATCH', 'OPSR_VOID_ROLES', 'OPSR_VOID_MSG', 'OPSR_SOD_MSG', 'opsrVoidBlock', 'opsrOn', 'opsrEff', 'opsrSentH', 'opsrSaleAuto', 'opsrUpdWhy', 'opsrSrc', 'opsrKey', 'opsrStatus', 'opsrDate', 'opsrData', 'opsrOk', 'opsrHook', 'opsrPlan', 'opsrPayload', 'opsrExec', 'opsrMirror', 'opsrState',
  'opsrCompare', 'opsrCompareAll', 'opsrDiffFields', 'opsrFieldAr', 'opsrDiagRows', 'opsrSeed',
  // v56.77 — المرحلة 3: تحويل قراءة سجلات المخزون (الفترة المفتوحة)
  'opsrReadOn', 'opsrReadMerge', 'opsrReadOps', 'opsrReadGate', 'opsrReadAnomalies', 'opsrReadable', 'opsrWinLoad', 'opsrReadMeter', 'opsrSig', 'opsrRevRows', 'OPSR_REV_AR',
  'opsrCloseWarn', 'OPSR_STALE_MSG', 'opsrHalted', 'opsrRetry', 'opsrAutoLoad', 'opsrOnKick', 'opsrWinVerify', 'opsrWinDay', 'opsrRecWinDay', 'OPSR_WIN_CAP', 'OPSR_NOLOCK_MSG', 'OPSR_CAP_MSG', 'opsrSetView', 'opsrViewStats',
  // v56.78 — المرحلة 3 الأولوية 4: سجلات الخزينة والرواتب المحمية ops_rec (نسخ موازٍ)
  'OPST_KINDS', 'OPST_POLICY', 'OPST_AR', 'OPST_SPECS', 'OPST_DS_APPROVERS', 'opsPolOf', 'opsSpecOf', 'opstOn', 'opstHook', 'opstPlan', 'opstMirror', 'opstQueue', 'opstState', 'opstCompareAll', 'APP_VER', 'OPST_VOID_ROLES', 'OPST_VOID_MSG', 'OPST_READ_ROLES', 'OPST_SENS', 'opstReadKinds', 'opstVoidBlock', 'opsrLockDay', 'opsrSrcOf', 'opsrKeyOf', 'opsrAmtH', 'TR_KEPT_MSG', 'TR_SHORT_MSG', 'TR_DEL_MSG', 'trReceivedOf', 'trRejectPlan', 'trResubmitPlan', 'trDeleteBlock', 'TR_HELD_LBL', 'TR_SHORT_LBL', 'TR_REFUND_CAT', 'trHeldRows', 'trShortRows', 'trRefunded', 'trCloseBlock', 'TR_OVER_LBL', 'trWhyLbl', 'trFlippedRows', 'TR_ORPHAN_LBL', 'trOrphanRows',
  // v56.79 — قرار المالك O1: ثبات السجلات المالية بعد إنشائها (إلغاء/قيد عكسي) + سبب فشل حفظ الإعدادات + ملاحظات المراجعة
  'FI_KINDS', 'FI_CASH_ADV', 'FI_VOID_MIN', 'FI_AR', 'FI_MSG', 'FI_MONTH_MSG', 'FI_ROLE_MSG', 'FI_VOIDED_MSG', 'FI_TRS_NEED_MSG', 'finImmutOn', 'fiVoided', 'fiLive', 'fiPaidMonth', 'fiClass', 'fiLocked', 'fiHeld',
  'fiSame', 'fiIsVoidOf', 'fiCanVoid', 'fiVoidOf', 'fiVoidApply', 'fiReversal', 'fiRevOk', 'fiBlock', 'fiBlockMsg', 'fiToggleOrg', 'fiTrsToggleOrg', 'fiAskReason', 'FI_REASON_MSG',
  'CLOUD_ERR_AR', 'cloudErrCode', 'cloudSaveErrMsg', 'opsrBusy', 'eosState', 'fiRaw', 'fiRepostDate', 'fiPayVoidRows', 'fiPayVoidBlock', 'FI_PAYVOID_LBL',
  'FI_CASH_HINT', 'FI_ADJ_HINT', 'FI_PAID_MSG', 'FI_PARTIAL_MSG', 'FI_REC_MSG', 'fiAdvPaid', 'fiAdjMonth', 'fiAdjItem', 'fiFreeId', 'fiCashAcc', 'fiRecDate', 'fiRecMsg', 'fiIsRealloc', 'fiPayMonthIds', 'fiPayMonthBlock', 'fiPayMonthVoid', 'fiReallocApply', 'fiAddNew', 'opstFixPlan', 'opstFixExec', 'mizanPlan',
  // v56.83 — المرحلة 3 الأولوية 5: سجلات الموارد البشرية المحمية ops_rec (نسخ موازٍ) + يوم الحضور المحلي + رقابة حذف الحضور والنقاط
  'OPSH_KINDS', 'OPSH_POLICY', 'OPSH_AR', 'OPSH_SPECS', 'OPSH_VOID_ROLES', 'OPSH_DATE', 'opshOn', 'opshHook', 'opshPlan', 'opshMirror', 'opshQueue', 'opshState', 'opshCompareAll', 'opshToggleOrg', 'attDay', 'attMonth',
  'HRD_KINDS', 'HRD_KIND_AR', 'HRD_WHY_AR', 'HRD_FIX_AR', 'HRD_REASON_MSG', 'hrdMonthOf', 'hrMonthFrozen', 'hrdMsg', 'hrDelHeld', 'hrDelHeldFn', 'hrDelBlock', 'hrDelMsg', 'nowISO',
  'HRD_MARK_MSG', 'hrdMonthsOf', 'hrMarkWant', 'syncHrMarks', 'attMs', 'attMin', 'attToday', 'attIndex', 'attEvsOn', 'attEmpDays', 'attShiftDay', 'attSpan', 'attNextType', 'ATT_MAX_MS', 'OPSH_GEO_M', 'opshAttData', 'ATT_REVIEW_MS', 'attKioskPlan', 'attLongOuts', 'HRD_EDIT', 'hrCentralOf', 'hrMarkBackfillPlan', 'hrMarkBackfillApply', 'hrMarkSame', 'FI_VOID_KEY', 'fiVoidLbl', 'hrEmpStats', 'hrAttendanceDetail',
  // v56.81 — محرك مكافأة نهاية الخدمة (eosb-core.js) وربطه بالمخصص والتسوية
  'eosAccrualLines', 'eosLeaveDaysAt', 'eosProvOffBlock', 'EOS_AGREE_APPROVERS', 'eosAgreeNeeds', 'eosAgreeState', 'eosAgreeCanApprove', 'lvRequired', 'lvState', 'lvAccrualLines', 'eosAccrualCompare', 'eosLastAsOf', 'eosTrueUpPlan', 'eosSettle', 'eosLegacySettle', 'eosCtx', 'eosbCfg', 'eosbCalc', 'eosbProvisionAt', 'eosbService', 'eosbWage', 'eosbFull', 'eosbUnpaidExcluded', 'eosbReason', 'eosbRuleset', 'eosbYmdTxt', 'EOSB_REASONS', 'EOSB_RULESETS', 'EOSB_WAGE_PARTS', 'EOSB_METHODS', 'EOSB_VER',
  // v56.95 — بطاقة رصيد المورد (قرار المالك 2026-12-02)
  'supBalOn', 'supBalOf', 'closingInvoices', 'morningData',
  // v56.98 — البيان ومركز التكلفة لكل سطر (المرحلة 1)
  'CC_HQ', 'CC_EXCL', 'ccExcluded', 'jeMemoOf', 'lnCc', 'jeDesc', 'ccKey', 'memoClean', 'piiMask', 'memoFix', 'jeEffLines', 'jeRevLines', 'ccInherit', 'ccAggOf', 'ccShiftOf', 'lnCcPL', 'budActualOf',
  // إصلاحات الفحص (الدفعة الأولى): قائمة الدخل من الدفاتر — صفوف الشاشة والتصدير
  'isRowsOf', 'glPnlRows', 'glPnlXRows', 'glPnlCsv', 'glPnlHtml', 'coaUpsert', 'acctRefs', 'bsLayout', 'coaV2On', 'coaDefSub', 'coaSubsOf', 'COA_SUBS', 'cfParts', 'fyStartOfOrg', 'finLiabRecon', 'coaClashNew', 'coaCtlCodes', 'lockedLedgerWhy', 'LOCK_ACC_MSG'];

export async function buildEngine() {
  fs.mkdirSync(cache, { recursive: true });
  // v38.3: النواة تصدّر دوال المحرك نفسها (والتطبيقات في mods/ تستورد منها) — نبني من الملف الأصلي مباشرة
  const src = "export { " + ENGINE_EXPORTS.join(', ') + " } from '../../App.jsx';\n"
    + "export { integrityChecks, groupErrors } from '../../mods/admin/SystemMaintenance.jsx';\n";   // v38.5 صيانة النظام
  // v45.9: ملف لكل عملية — ملفا اختبار يعملان معًا (node --test) كانا يكتبان الملف نفسه فيستورد أحدهما نسخة ناقصة
  const tag = process.pid + '-' + Math.random().toString(36).slice(2, 8);
  const entry = path.join(cache, 'AppEngine-' + tag + '.jsx');
  fs.writeFileSync(entry, src);
  const out = path.join(cache, 'engine-' + tag + '.mjs');
  await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error',
    loader: { '.js': 'jsx' }, define: { 'import.meta.env': '{}' }, jsx: 'automatic',
    external: ['react', 'react-dom', 'react-dom/*', 'lucide-react', 'recharts', 'firebase/*'] });
  try { return await import(out); }
  finally { for (const f of [entry, out]) { try { fs.unlinkSync(f); } catch { } } }
}
