export type AgencyCode =
  | 'COMMARTS_CU'
  | 'NRCT'
  | 'PMUC'
  | 'PMUA'
  | 'PMUB'
  | 'TSRI'
  | 'NIA'
  | 'NSTDA'
  | 'TED'
  | 'HORIZON';

export type GrantCallStatus = 'open' | 'closing_soon' | 'upcoming';

export interface EvaluationCriterion {
  name: string;
  weightPercent: number;
  description: string;
}

export interface FundingAgencySource {
  code: AgencyCode;
  shortNameTh: string;
  fullNameTh: string;
  fullNameEn: string;
  portalName: string;
  portalUrl: string;
  lastSyncedAt: string;
  activeCallsCount: number;
  syncStatus: 'connected' | 'syncing';
}

export interface GrantProgram {
  id: string;
  programCode: string;
  agencyCode: AgencyCode;
  agencyShortTh: string;
  agencyFullTh: string;
  titleTh: string;
  titleEn: string;
  category: string;
  fiscalYear: string;
  budgetMaxThb: number;
  budgetDisplayThb: string;
  fundingRate: string;
  durationMonths: number;
  trlRange: string;
  openDate: string;
  deadline: string;
  daysRemaining: number;
  status: GrantCallStatus;
  summary: string;
  eligibilityRules: string[];
  applicantTypes: string[];
  requiredDocuments: string[];
  evaluationRubric: EvaluationCriterion[];
  keywords: string[];
  sourcePortal: string;
  sourceUrl: string;
  isNewlySynced?: boolean;
}

export interface ProposalAnalysisInput {
  grantId: string;
  proposalTitle: string;
  researchDomain: string;
  trlLevel: string;
  requestedBudget: number;
  durationMonths: number;
  applicantType: string;
  abstractText: string;
  methodologyAndOutput: string;
}

export interface CriteriaBreakdownItem {
  criterionName: string;
  weightPercent: number;
  score: number;
  assessment: string;
}

export interface EligibilityCheckItem {
  rule: string;
  status: 'pass' | 'warning' | 'fail';
  note: string;
}

export interface ProposalAnalysisResult {
  overallMatchScore: number;
  readinessVerdict: string;
  summaryFeedback: string;
  criteriaBreakdown: CriteriaBreakdownItem[];
  eligibilityChecks: EligibilityCheckItem[];
  strengths: string[];
  gapsAndRisks: string[];
  actionableRecommendations: string[];
  suggestedKeywords: string[];
}

export type ApplicationStatus =
  | 'draft'
  | 'internal_review'
  | 'submitted'
  | 'under_evaluation'
  | 'revision_requested'
  | 'approved'
  | 'rejected';

export interface ResearcherProfile {
  uid: string;
  displayName: string;
  institution: string;
  faculty: string;
  academicRank: string;
  interests: string[];
  preferredAgencies: string[];
  alertFrequency: 'realtime' | 'daily' | 'weekly';
  minBudgetAlert: number;
  updatedAt?: unknown;
}

export interface GrantAlertItem {
  id: string;
  uid: string;
  grantId: string;
  grantTitle: string;
  agencyCode: string;
  matchScore: number;
  matchedKeywords: string[];
  reason: string;
  isRead: boolean;
  deadline: string;
  createdAt?: unknown;
}

export interface GrantApplicationItem {
  id: string;
  uid: string;
  grantId: string;
  grantTitle: string;
  agencyCode: string;
  proposalTitle: string;
  requestedBudget: number;
  status: ApplicationStatus;
  submissionCode: string;
  currentStageNote: string;
  alignmentScore: number;
  checklistCompleted: number;
  checklistTotal: number;
  submittedDate: string;
  deadline: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedProposalAnalysis {
  id: string;
  uid: string;
  grantId: string;
  grantTitle: string;
  agencyCode: string;
  proposalTitle: string;
  proposalAbstract: string;
  overallMatchScore: number;
  readinessVerdict: string;
  summaryFeedback: string;
  createdAt?: unknown;
}

export type FacultyProjectStatus =
  | 'ongoing'
  | 'extended'
  | 'closing_submitted'
  | 'closed';

export interface FacultyGrantRecord {
  id: string;
  uid: string;
  seqNo: number;
  fundingType: string;
  contractNumber: string;
  contractDate: string;
  powerOfAttorneyNumber: string;
  boardApprovalMeetingNo: string;
  boardApprovalDate: string;
  announcementCode: string;
  fundingSourceName: string;
  projectTitle: string;
  principalInvestigator: string;
  projectBankAccount: string;
  projectDuration: string;
  startDate: string;
  endDate: string;
  extensionInfo: string;
  disbursementEndDate: string;
  installment1: number;
  installment2: number;
  installment3: number;
  installment4: number;
  installment5: number;
  totalBudgetIncome: number;
  cuErpCostCenter: string;
  cuErpVendorCode: string;
  actualRevenue: number;
  actualExpense: number;
  netSurplus: number;
  interestAmount: number;
  institutionalOverhead: number;
  utilityFee: number;
  specialInstallmentK: number;
  projectStatus: FacultyProjectStatus;
  projectStatusNote: string;
  publishedOutputs: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

