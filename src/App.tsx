import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  FileSearch,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GrantDetailDrawer } from './components/GrantDetailDrawer';
import { OverviewSection, WorkspaceTab } from './components/OverviewSection';
import { GrantsExplorerSection } from './components/GrantsExplorerSection';
import { CommArtsGrantsSection } from './components/CommArtsGrantsSection';
import { ProposalAnalyzerSection } from './components/ProposalAnalyzerSection';
import { ApplicationTrackerSection } from './components/ApplicationTrackerSection';
import { ResearcherProfileSection } from './components/ResearcherProfileSection';
import {
  DEFAULT_AGENCIES,
  DEFAULT_INTERESTS,
  useResearcherWorkspace,
} from './hooks/useResearcherWorkspace';
import { FundingAgencySource, GrantProgram } from './types/grant';

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'overview',
    label: 'ภาพรวมและแจ้งเตือน',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'grants',
    label: 'ฐานข้อมูลและหลักเกณฑ์ทุน',
    icon: <BookOpen className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'commarts',
    label: 'ทุนวิจัยคณะนิเทศฯ จุฬาฯ',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'analyzer',
    label: 'วิเคราะห์ความสอดคล้อง',
    icon: <FileSearch className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'tracker',
    label: 'ติดตามสถานะการยื่นขอทุน',
    icon: <Activity className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'profile',
    label: 'ความสนใจและแหล่งข้อมูล',
    icon: <SlidersHorizontal className="w-4 h-4 shrink-0" />,
  },
];

const TAB_TITLES: Record<WorkspaceTab, string> = {
  overview: 'ภาพรวมและแจ้งเตือนทุนใหม่',
  grants: 'ฐานข้อมูลทุนและหลักเกณฑ์การขอรับทุน',
  commarts: 'ฐานข้อมูลโครงการที่ได้รับทุนสนับสนุน คณะนิเทศศาสตร์ จุฬาฯ (ปี 2570)',
  analyzer: 'ระบบวิเคราะห์ความสอดคล้องของข้อเสนอโครงการ',
  tracker: 'ระบบติดตามสถานะการยื่นขอทุนแบบเรียลไทม์',
  profile: 'โปรไฟล์ความสนใจนักวิจัยและการเชื่อมต่อหน่วยงานให้ทุน',
};

function PortalShell() {
  const {
    user,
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
  } = useResearcherWorkspace();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [grants, setGrants] = useState<GrantProgram[]>([]);
  const [agencies, setAgencies] = useState<FundingAgencySource[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const [loadingGrants, setLoadingGrants] = useState(true);
  const [grantsError, setGrantsError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [selectedGrant, setSelectedGrant] = useState<GrantProgram | null>(null);
  const [analyzerPreselectGrantId, setAnalyzerPreselectGrantId] = useState<string | null>(null);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const fetchGrantsCatalog = useCallback(async () => {
    setLoadingGrants(true);
    setGrantsError(null);
    try {
      const res = await fetch('/api/grants');
      if (!res.ok) throw new Error('ไม่สามารถโหลดฐานข้อมูลทุนจากเซิร์ฟเวอร์ได้');
      const data = (await res.json()) as {
        grants: GrantProgram[];
        agencies: FundingAgencySource[];
        lastSyncedAt: string;
      };
      setGrants(data.grants);
      setAgencies(data.agencies);
      setLastSyncedAt(data.lastSyncedAt);
    } catch (err) {
      setGrantsError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูลทุน');
    } finally {
      setLoadingGrants(false);
    }
  }, []);

  useEffect(() => {
    void fetchGrantsCatalog();
  }, [fetchGrantsCatalog]);

  const handleSyncAgencies = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/grants/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interests: profile?.interests ?? DEFAULT_INTERESTS,
          preferredAgencies: profile?.preferredAgencies ?? DEFAULT_AGENCIES,
        }),
      });
      if (!res.ok) throw new Error('ซิงค์ฐานข้อมูลหน่วยงานไม่สำเร็จ');
      const data = (await res.json()) as {
        syncedAt: string;
        newlyDiscoveredGrants: GrantProgram[];
        recommendedMatches: {
          grant: GrantProgram;
          matchScore: number;
          matchedKeywords: string[];
        }[];
      };
      await fetchGrantsCatalog();
      setLastSyncedAt(data.syncedAt);

      if (user && data.recommendedMatches.length > 0) {
        const addedAlerts = await createAlertsFromMatches(data.recommendedMatches);
        showToast(
          `ซิงค์ฐานข้อมูล 10 หน่วยงานสำเร็จ · พบทุนใหม่ ${data.newlyDiscoveredGrants.length} รายการ และสร้างการแจ้งเตือนใหม่ ${addedAlerts} รายการ`,
        );
      } else {
        showToast(
          `ซิงค์ฐานข้อมูลสำเร็จ · พบประกาศทุนใหม่ ${data.newlyDiscoveredGrants.length} รายการ`,
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างซิงค์ข้อมูล');
    } finally {
      setIsSyncing(false);
    }
  }, [profile, user, createAlertsFromMatches, fetchGrantsCatalog, showToast]);

  const handleAnalyzeGrant = useCallback((grant: GrantProgram) => {
    setSelectedGrant(null);
    setAnalyzerPreselectGrantId(grant.id);
    setActiveTab('analyzer');
  }, []);

  const handleTrackGrantFromDrawer = useCallback(
    async (grant: GrantProgram) => {
      if (!user) {
        await handleSignIn();
        return;
      }
      setTrackingBusy(true);
      try {
        await createApplication(grant, `ข้อเสนอโครงการ: ${grant.titleTh}`, Math.min(grant.budgetMaxThb, 2500000), 0);
        setSelectedGrant(null);
        setActiveTab('tracker');
        showToast(`เพิ่มทุน ${grant.agencyShortTh} เข้าสู่ระบบติดตามสถานะเรียบร้อยแล้ว`);
      } finally {
        setTrackingBusy(false);
      }
    },
    [user, handleSignIn, createApplication, showToast],
  );

  const unreadAlertsCount = alerts.filter((a) => !a.isRead).length;
  const displayResearcherName =
    profile?.displayName || user?.displayName || 'นักวิจัย (ผู้เยี่ยมชม)';
  const displayInstitution =
    profile?.institution || (user ? 'บัญชีนักวิจัยยืนยันตัวตนแล้ว' : 'ยังไม่เข้าสู่ระบบ');

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Zone */}
      <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setActiveTab('overview');
            setMobileNavOpen(false);
          }}
          className="text-left cursor-pointer"
        >
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            GrantScope
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="ปิดเมนู"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="เมนูหลัก">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer text-left ${
                isActive
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'overview' && unreadAlertsCount > 0 && (
                <span className="font-mono-tabular text-xs font-semibold text-amber-700 shrink-0">
                  {unreadAlertsCount}
                </span>
              )}
              {item.id === 'tracker' && applications.length > 0 && (
                <span className="font-mono-tabular text-xs text-slate-500 shrink-0">
                  {applications.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Researcher Account Card */}
      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="flex items-center gap-3">
          {!avatarError ? (
            <img
              src={user?.photoURL || '/src/assets/images/researcher_avatar_1797232620188.jpg'}
              alt={displayResearcherName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-semibold text-slate-700 shrink-0">
              {displayResearcherName.slice(0, 2)}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {displayResearcherName}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{displayInstitution}</div>
          </div>
        </div>

        {user ? (
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleSignOut()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 border border-slate-300 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleSignIn()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{authBusy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-[270px] max-w-[85vw] h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
              aria-label="เปิดเมนูนำทาง"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">GrantScope</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label="ดูการแจ้งเตือนทุนใหม่"
            >
              <Bell className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">แจ้งเตือน</span>
              <span className="font-mono-tabular font-semibold text-blue-700">
                {user ? unreadAlertsCount : 3}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('analyzer')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSearch className="w-4 h-4" />
              <span>วิเคราะห์ข้อเสนอ</span>
            </button>
          </div>
        </header>

        {/* Notifications / Errors Banner */}
        {(toastMessage || firestoreError || grantsError) && (
          <div className="px-4 sm:px-8 pt-4">
            {toastMessage && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{toastMessage}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setToastMessage(null)}
                  className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                >
                  ปิด
                </button>
              </div>
            )}
            {(firestoreError || grantsError) && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-xs text-red-800 mt-2">
                {firestoreError || grantsError}
              </div>
            )}
          </div>
        )}

        {/* Active Workspace Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {loadingGrants && grants.length === 0 ? (
            <div className="space-y-4">
              <div className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewSection
                  grants={grants}
                  alerts={alerts}
                  applications={applications}
                  profile={profile}
                  isSignedIn={Boolean(user)}
                  isSyncing={isSyncing}
                  lastSyncedAt={lastSyncedAt}
                  onSyncNow={handleSyncAgencies}
                  onMarkAlertRead={markAlertRead}
                  onDeleteAlert={deleteAlert}
                  onNavigate={setActiveTab}
                  onSelectGrant={setSelectedGrant}
                  onSignIn={handleSignIn}
                />
              )}

              {activeTab === 'grants' && (
                <GrantsExplorerSection
                  grants={grants}
                  agencies={agencies}
                  profile={profile}
                  onSelectGrant={setSelectedGrant}
                  onAnalyzeGrant={handleAnalyzeGrant}
                />
              )}

              {activeTab === 'commarts' && (
                <CommArtsGrantsSection
                  records={facultyRecords}
                  facultyPrograms={grants.filter((g) => g.agencyCode === 'COMMARTS_CU')}
                  isSignedIn={Boolean(user)}
                  onSelectGrant={setSelectedGrant}
                  onAnalyzeGrant={handleAnalyzeGrant}
                  onCreateRecord={createFacultyGrantRecord}
                  onImportRecords={importFacultyGrantRecords}
                  onUpdateRecord={updateFacultyGrantRecord}
                  onDeleteRecord={deleteFacultyGrantRecord}
                  onSignIn={handleSignIn}
                />
              )}

              {activeTab === 'analyzer' && (
                <ProposalAnalyzerSection
                  grants={grants}
                  preselectedGrantId={analyzerPreselectGrantId}
                  savedAnalyses={savedAnalyses}
                  isSignedIn={Boolean(user)}
                  onSaveAnalysis={saveProposalAnalysis}
                  onCreateTrackedApplication={async (grant, title, budget, score) => {
                    await createApplication(grant, title, budget, score);
                    setActiveTab('tracker');
                    showToast('บันทึกข้อเสนอเข้าสู่ระบบติดตามสถานะเรียลไทม์แล้ว');
                  }}
                  onSignIn={handleSignIn}
                />
              )}

              {activeTab === 'tracker' && (
                <ApplicationTrackerSection
                  grants={grants}
                  applications={applications}
                  isSignedIn={Boolean(user)}
                  onCreateApplication={async (grant, title, budget, score) => {
                    const id = await createApplication(grant, title, budget, score);
                    showToast('เพิ่มโครงการเข้าสู่ระบบติดตามสถานะแล้ว');
                    return id;
                  }}
                  onUpdateProgress={async (app, updates) => {
                    await updateApplicationProgress(app, updates);
                    showToast('อัปเดตสถานะการยื่นขอทุนเรียบร้อยแล้ว');
                  }}
                  onDeleteApplication={async (appId) => {
                    await deleteApplication(appId);
                    showToast('ลบรายการติดตามเรียบร้อยแล้ว');
                  }}
                  onSignIn={handleSignIn}
                />
              )}

              {activeTab === 'profile' && (
                <ResearcherProfileSection
                  profile={profile}
                  agencies={agencies}
                  isSignedIn={Boolean(user)}
                  isSyncing={isSyncing}
                  lastSyncedAt={lastSyncedAt}
                  onSaveProfile={saveProfile}
                  onSyncNow={handleSyncAgencies}
                  onSignIn={handleSignIn}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Grant Criteria Detail Drawer */}
      <GrantDetailDrawer
        grant={selectedGrant}
        onClose={() => setSelectedGrant(null)}
        onAnalyzeGrant={handleAnalyzeGrant}
        onTrackGrant={(grant) => void handleTrackGrantFromDrawer(grant)}
        isTrackingBusy={trackingBusy}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalShell />
    </ErrorBoundary>
  );
}
