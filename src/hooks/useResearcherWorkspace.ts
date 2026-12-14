import { useCallback, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  signInWithGoogle,
  signOutResearcher,
} from '../lib/firebase';
import type {
  ApplicationStatus,
  FacultyGrantRecord,
  GrantAlertItem,
  GrantApplicationItem,
  GrantProgram,
  ProposalAnalysisInput,
  ProposalAnalysisResult,
  ResearcherProfile,
  SavedProposalAnalysis,
} from '../types/grant';
import type { FacultyGrantDraft } from '../utils/commArtsCsv';

export const DEFAULT_INTERESTS = [
  'AI & Data Science',
  'Medical & Digital Health',
  'BCG Economy',
];

export const DEFAULT_AGENCIES = ['NRCT', 'PMUC', 'PMUB', 'NIA'];

function getTimeMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function useResearcherWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<ResearcherProfile | null>(null);
  const [alerts, setAlerts] = useState<GrantAlertItem[]>([]);
  const [applications, setApplications] = useState<GrantApplicationItem[]>([]);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedProposalAnalysis[]>([]);
  const [facultyRecords, setFacultyRecords] = useState<FacultyGrantRecord[]>([]);
  const [authBusy, setAuthBusy] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setAlerts([]);
        setApplications([]);
        setSavedAnalyses([]);
        setFacultyRecords([]);
      }
    });
    return unsubscribe;
  }, []);

  // Load or initialize researcher profile once signed in
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    const profilePath = `researcherProfiles/${uid}`;
    const profileRef = doc(db, 'researcherProfiles', uid);

    let cancelled = false;

    async function ensureProfile() {
      try {
        const snap = await getDoc(profileRef);
        if (cancelled) return;
        if (snap.exists()) {
          setProfile(snap.data() as ResearcherProfile);
        } else {
          const initialProfile: ResearcherProfile = {
            uid,
            displayName: (user?.displayName || user?.email?.split('@')[0] || 'นักวิจัย').slice(0, 120),
            institution: 'จุฬาลงกรณ์มหาวิทยาลัย',
            faculty: 'คณะวิศวกรรมศาสตร์ / ศูนย์วิจัยนวัตกรรม',
            academicRank: 'ผู้ช่วยศาสตราจารย์ ดร.',
            interests: DEFAULT_INTERESTS,
            preferredAgencies: DEFAULT_AGENCIES,
            alertFrequency: 'realtime',
            minBudgetAlert: 500000,
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, initialProfile);
          if (!cancelled) {
            setProfile(initialProfile);
          }
        }
      } catch (error) {
        if (!cancelled) {
          handleFirestoreError(error, OperationType.GET, profilePath);
        }
      }
    }

    void ensureProfile();

    const unsubscribeProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as ResearcherProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, profilePath);
      },
    );

    return () => {
      cancelled = true;
      unsubscribeProfile();
    };
  }, [authReady, user]);

  // Real-time listeners for alerts, applications, and saved analyses
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const alertsQuery = query(
      collection(db, 'grantAlerts'),
      where('uid', '==', uid),
      limit(40),
    );
    const unsubAlerts = onSnapshot(
      alertsQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<GrantAlertItem, 'id'>),
          id: d.id,
        }));
        rows.sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
        setAlerts(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'grantAlerts');
      },
    );

    const appsQuery = query(
      collection(db, 'grantApplications'),
      where('uid', '==', uid),
      limit(50),
    );
    const unsubApps = onSnapshot(
      appsQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<GrantApplicationItem, 'id'>),
          id: d.id,
        }));
        rows.sort((a, b) => getTimeMillis(b.updatedAt) - getTimeMillis(a.updatedAt));
        setApplications(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'grantApplications');
      },
    );

    const analysesQuery = query(
      collection(db, 'proposalAnalyses'),
      where('uid', '==', uid),
      limit(30),
    );
    const unsubAnalyses = onSnapshot(
      analysesQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<SavedProposalAnalysis, 'id'>),
          id: d.id,
        }));
        rows.sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
        setSavedAnalyses(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'proposalAnalyses');
      },
    );

    const facultyQuery = query(
      collection(db, 'facultyGrantRecords'),
      where('uid', '==', uid),
      limit(100),
    );
    const unsubFaculty = onSnapshot(
      facultyQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<FacultyGrantRecord, 'id'>),
          id: d.id,
        }));
        rows.sort((a, b) => a.seqNo - b.seqNo);
        setFacultyRecords(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'facultyGrantRecords');
      },
    );

    return () => {
      unsubAlerts();
      unsubApps();
      unsubAnalyses();
      unsubFaculty();
    };
  }, [authReady, user]);

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setFirestoreError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้';
      setFirestoreError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutResearcher();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const saveProfile = useCallback(
    async (updates: Omit<ResearcherProfile, 'uid' | 'updatedAt'>) => {
      if (!user) return;
      const uid = user.uid;
      const payload: ResearcherProfile = {
        uid,
        displayName: updates.displayName.trim().slice(0, 120) || 'นักวิจัย',
        institution: updates.institution.trim().slice(0, 150),
        faculty: updates.faculty.trim().slice(0, 150),
        academicRank: updates.academicRank.trim().slice(0, 60),
        interests: updates.interests.map((s) => s.slice(0, 80)).slice(0, 12),
        preferredAgencies: updates.preferredAgencies.map((s) => s.slice(0, 32)).slice(0, 10),
        alertFrequency: updates.alertFrequency,
        minBudgetAlert: Math.max(0, Math.min(100000000, Number(updates.minBudgetAlert) || 0)),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'researcherProfiles', uid), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `researcherProfiles/${uid}`);
      }
    },
    [user],
  );

  const createAlertsFromMatches = useCallback(
    async (matches: { grant: GrantProgram; matchScore: number; matchedKeywords: string[] }[]) => {
      if (!user) return 0;
      const uid = user.uid;
      const existingGrantIds = new Set(alerts.map((a) => a.grantId));
      let createdCount = 0;

      for (const item of matches) {
        if (existingGrantIds.has(item.grant.id)) continue;
        const alertId = sanitizeId(`alert_${uid.slice(0, 16)}_${item.grant.id}`);
        const reasonText =
          item.matchedKeywords.length > 0
            ? `ตรงกับความสนใจ: ${item.matchedKeywords.slice(0, 3).join(', ')}`
            : `ประกาศใหม่จากหน่วยงานเป้าหมาย (${item.grant.agencyShortTh})`;
        try {
          await setDoc(doc(db, 'grantAlerts', alertId), {
            uid,
            grantId: sanitizeId(item.grant.id).slice(0, 64),
            grantTitle: item.grant.titleTh.slice(0, 240),
            agencyCode: item.grant.agencyCode.slice(0, 32),
            matchScore: Math.max(0, Math.min(100, Math.round(item.matchScore))),
            matchedKeywords: item.matchedKeywords.map((k) => k.slice(0, 80)).slice(0, 10),
            reason: reasonText.slice(0, 400),
            isRead: false,
            deadline: item.grant.deadline.slice(0, 40),
            createdAt: serverTimestamp(),
          });
          createdCount += 1;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `grantAlerts/${alertId}`);
        }
      }

      return createdCount;
    },
    [user, alerts],
  );

  const markAlertRead = useCallback(
    async (alertId: string, isRead: boolean) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'grantAlerts', alertId), { isRead });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `grantAlerts/${alertId}`);
      }
    },
    [user],
  );

  const deleteAlert = useCallback(
    async (alertId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'grantAlerts', alertId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `grantAlerts/${alertId}`);
      }
    },
    [user],
  );

  const createApplication = useCallback(
    async (
      grant: GrantProgram,
      proposalTitle: string,
      requestedBudget: number,
      alignmentScore = 0,
    ) => {
      if (!user) return null;
      const uid = user.uid;
      const appId = sanitizeId(`app_${uid.slice(0, 12)}_${Date.now()}`);
      const checklistTotal = Math.max(1, Math.min(20, grant.requiredDocuments.length));
      const payload = {
        uid,
        grantId: sanitizeId(grant.id).slice(0, 64),
        grantTitle: grant.titleTh.slice(0, 240),
        agencyCode: grant.agencyCode.slice(0, 32),
        proposalTitle: proposalTitle.trim().slice(0, 240) || grant.titleTh.slice(0, 240),
        requestedBudget: Math.max(0, Math.min(500000000, Number(requestedBudget) || 0)),
        status: 'draft' as ApplicationStatus,
        submissionCode: `${grant.agencyCode}-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
        currentStageNote: 'สร้างร่างข้อเสนอโครงการและเริ่มจัดเตรียมเอกสารประกอบตามหลักเกณฑ์',
        alignmentScore: Math.max(0, Math.min(100, Math.round(alignmentScore))),
        checklistCompleted: 1,
        checklistTotal,
        submittedDate: '',
        deadline: grant.deadline.slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'grantApplications', appId), payload);
        return appId;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `grantApplications/${appId}`);
      }
    },
    [user],
  );

  const updateApplicationProgress = useCallback(
    async (
      app: GrantApplicationItem,
      updates: {
        status: ApplicationStatus;
        currentStageNote: string;
        submissionCode?: string;
        submittedDate?: string;
        checklistCompleted: number;
      },
    ) => {
      if (!user) return;
      if (app.status === 'approved' || app.status === 'rejected') {
        return;
      }
      const nextCompleted = Math.max(0, Math.min(app.checklistTotal, Math.round(updates.checklistCompleted)));
      const submittedDateValue =
        updates.submittedDate !== undefined
          ? updates.submittedDate.slice(0, 40)
          : updates.status === 'submitted' && !app.submittedDate
            ? new Date().toISOString().slice(0, 10)
            : app.submittedDate;

      try {
        await updateDoc(doc(db, 'grantApplications', app.id), {
          status: updates.status,
          currentStageNote: updates.currentStageNote.slice(0, 500),
          submissionCode: (updates.submissionCode ?? app.submissionCode).slice(0, 64),
          submittedDate: submittedDateValue,
          checklistCompleted: nextCompleted,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `grantApplications/${app.id}`);
      }
    },
    [user],
  );

  const deleteApplication = useCallback(
    async (appId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'grantApplications', appId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `grantApplications/${appId}`);
      }
    },
    [user],
  );

  const saveProposalAnalysis = useCallback(
    async (
      grant: GrantProgram,
      input: ProposalAnalysisInput,
      result: ProposalAnalysisResult,
    ) => {
      if (!user) return null;
      const uid = user.uid;
      const analysisId = sanitizeId(`ana_${uid.slice(0, 12)}_${Date.now()}`);
      try {
        await setDoc(doc(db, 'proposalAnalyses', analysisId), {
          uid,
          grantId: sanitizeId(grant.id).slice(0, 64),
          grantTitle: grant.titleTh.slice(0, 240),
          agencyCode: grant.agencyCode.slice(0, 32),
          proposalTitle: input.proposalTitle.trim().slice(0, 240),
          proposalAbstract: input.abstractText.trim().slice(0, 4000),
          overallMatchScore: Math.max(0, Math.min(100, Math.round(result.overallMatchScore))),
          readinessVerdict: result.readinessVerdict.slice(0, 120),
          summaryFeedback: result.summaryFeedback.slice(0, 1500),
          createdAt: serverTimestamp(),
        });
        return analysisId;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `proposalAnalyses/${analysisId}`);
      }
    },
    [user],
  );

  const sanitizeFacultyDraft = (uid: string, draft: FacultyGrantDraft) => {
    const clampNum = (v: number, min: number, max: number) =>
      Math.max(min, Math.min(max, Number.isFinite(Number(v)) ? Number(v) : 0));

    return {
      uid,
      seqNo: Math.max(1, Math.min(100000, Math.round(Number(draft.seqNo) || 1))),
      fundingType: (draft.fundingType || '').trim().slice(0, 120),
      contractNumber: (draft.contractNumber || '').trim().slice(0, 80),
      contractDate: (draft.contractDate || '').trim().slice(0, 40),
      powerOfAttorneyNumber: (draft.powerOfAttorneyNumber || '').trim().slice(0, 80),
      boardApprovalMeetingNo: (draft.boardApprovalMeetingNo || '').trim().slice(0, 60),
      boardApprovalDate: (draft.boardApprovalDate || '').trim().slice(0, 40),
      announcementCode: (draft.announcementCode || '').trim().slice(0, 80),
      fundingSourceName: ((draft.fundingSourceName || '').trim() || 'ไม่ระบุแหล่งทุน').slice(0, 200),
      projectTitle: ((draft.projectTitle || '').trim() || 'โครงการวิจัยไม่ระบุชื่อ').slice(0, 300),
      principalInvestigator: ((draft.principalInvestigator || '').trim() || 'ไม่ระบุหัวหน้าโครงการ').slice(0, 160),
      projectBankAccount: (draft.projectBankAccount || '').trim().slice(0, 80),
      projectDuration: (draft.projectDuration || '').trim().slice(0, 80),
      startDate: (draft.startDate || '').trim().slice(0, 40),
      endDate: (draft.endDate || '').trim().slice(0, 40),
      extensionInfo: (draft.extensionInfo || '').trim().slice(0, 120),
      disbursementEndDate: (draft.disbursementEndDate || '').trim().slice(0, 40),
      installment1: clampNum(draft.installment1, 0, 500000000),
      installment2: clampNum(draft.installment2, 0, 500000000),
      installment3: clampNum(draft.installment3, 0, 500000000),
      installment4: clampNum(draft.installment4, 0, 500000000),
      installment5: clampNum(draft.installment5, 0, 500000000),
      totalBudgetIncome: clampNum(draft.totalBudgetIncome, 0, 500000000),
      cuErpCostCenter: (draft.cuErpCostCenter || '').trim().slice(0, 80),
      cuErpVendorCode: (draft.cuErpVendorCode || '').trim().slice(0, 80),
      actualRevenue: clampNum(draft.actualRevenue, 0, 500000000),
      actualExpense: clampNum(draft.actualExpense, 0, 500000000),
      netSurplus: clampNum(draft.netSurplus, -500000000, 500000000),
      interestAmount: clampNum(draft.interestAmount, 0, 100000000),
      institutionalOverhead: clampNum(draft.institutionalOverhead, 0, 100000000),
      utilityFee: clampNum(draft.utilityFee, 0, 100000000),
      specialInstallmentK: clampNum(draft.specialInstallmentK, 0, 100000000),
      projectStatus: draft.projectStatus,
      projectStatusNote: (draft.projectStatusNote || '').trim().slice(0, 300),
      publishedOutputs: (draft.publishedOutputs || '').trim().slice(0, 600),
    };
  };

  const createFacultyGrantRecord = useCallback(
    async (draft: FacultyGrantDraft) => {
      if (!user) return null;
      const uid = user.uid;
      const recordId = sanitizeId(`ca_${uid.slice(0, 10)}_${Date.now()}_${Math.floor(Math.random() * 1000)}`);
      const payload = {
        ...sanitizeFacultyDraft(uid, draft),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'facultyGrantRecords', recordId), payload);
        return recordId;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `facultyGrantRecords/${recordId}`);
      }
    },
    [user],
  );

  const importFacultyGrantRecords = useCallback(
    async (drafts: FacultyGrantDraft[]) => {
      if (!user) return 0;
      const uid = user.uid;
      let count = 0;
      for (let i = 0; i < drafts.length; i++) {
        const recordId = sanitizeId(`ca_${uid.slice(0, 10)}_${Date.now()}_${i}`);
        const payload = {
          ...sanitizeFacultyDraft(uid, drafts[i]),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        try {
          await setDoc(doc(db, 'facultyGrantRecords', recordId), payload);
          count += 1;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `facultyGrantRecords/${recordId}`);
        }
      }
      return count;
    },
    [user],
  );

  const updateFacultyGrantRecord = useCallback(
    async (existingRecord: FacultyGrantRecord, draft: FacultyGrantDraft) => {
      if (!user) return;
      if (existingRecord.projectStatus === 'closed') return;
      const sanitized = sanitizeFacultyDraft(user.uid, draft);
      const { uid: _uid, ...updatableFields } = sanitized;
      try {
        await updateDoc(doc(db, 'facultyGrantRecords', existingRecord.id), {
          ...updatableFields,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `facultyGrantRecords/${existingRecord.id}`);
      }
    },
    [user],
  );

  const deleteFacultyGrantRecord = useCallback(
    async (recordId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'facultyGrantRecords', recordId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `facultyGrantRecords/${recordId}`);
      }
    },
    [user],
  );

  return {
    user,
    authReady,
    authBusy,
    firestoreError,
    profile,
    alerts,
    applications,
    savedAnalyses,
    facultyRecords,
    handleSignIn,
    handleSignOut,
    saveProfile,
    createAlertsFromMatches,
    markAlertRead,
    deleteAlert,
    createApplication,
    updateApplicationProgress,
    deleteApplication,
    saveProposalAnalysis,
    createFacultyGrantRecord,
    importFacultyGrantRecords,
    updateFacultyGrantRecord,
    deleteFacultyGrantRecord,
  };
}
