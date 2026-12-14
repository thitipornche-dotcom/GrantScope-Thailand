import React, { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock,
  FileSearch,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  GrantAlertItem,
  GrantApplicationItem,
  GrantProgram,
  ResearcherProfile,
} from '../types/grant';
import { DEFAULT_AGENCIES, DEFAULT_INTERESTS } from '../hooks/useResearcherWorkspace';

export type WorkspaceTab = 'overview' | 'grants' | 'commarts' | 'analyzer' | 'tracker' | 'profile';

interface OverviewSectionProps {
  grants: GrantProgram[];
  alerts: GrantAlertItem[];
  applications: GrantApplicationItem[];
  profile: ResearcherProfile | null;
  isSignedIn: boolean;
  isSyncing: boolean;
  lastSyncedAt: string;
  onSyncNow: () => Promise<void>;
  onMarkAlertRead: (alertId: string, isRead: boolean) => Promise<void>;
  onDeleteAlert: (alertId: string) => Promise<void>;
  onNavigate: (tab: WorkspaceTab) => void;
  onSelectGrant: (grant: GrantProgram) => void;
  onSignIn: () => Promise<void>;
}

const STATUS_LABEL_MAP: Record<string, string> = {
  draft: 'แบบร่างข้อเสนอ',
  internal_review: 'ตรวจสอบภายในสถาบัน',
  submitted: 'ยื่นข้อเสนอแล้ว',
  under_evaluation: 'อยู่ระหว่างประเมินผู้ทรงคุณวุฒิ',
  revision_requested: 'รอปรับแก้ตามความเห็น',
  approved: 'อนุมัติทุน',
  rejected: 'ไม่ผ่านการพิจารณา',
};

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  grants,
  alerts,
  applications,
  profile,
  isSignedIn,
  isSyncing,
  lastSyncedAt,
  onSyncNow,
  onMarkAlertRead,
  onDeleteAlert,
  onNavigate,
  onSelectGrant,
  onSignIn,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);

  const activeInterests = profile?.interests ?? DEFAULT_INTERESTS;
  const activeAgencies = profile?.preferredAgencies ?? DEFAULT_AGENCIES;

  const matchedGrants = grants
    .map((grant) => {
      const matched = grant.keywords.filter((k) => activeInterests.includes(k));
      const agencyMatch = activeAgencies.includes(grant.agencyCode);
      const score = Math.min(
        98,
        matched.length * 30 + (agencyMatch ? 20 : 0) + (matched.length > 0 ? 15 : 0),
      );
      return { grant, matched, score };
    })
    .filter((m) => m.matched.length > 0 || activeAgencies.includes(m.grant.agencyCode))
    .sort((a, b) => b.score - a.score);

  const unreadCount = alerts.filter((a) => !a.isRead).length;
  const activeApplicationsCount = applications.filter(
    (app) => app.status !== 'approved' && app.status !== 'rejected',
  ).length;

  const formattedSyncTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString('th-TH', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'ล่าสุดวันนี้';

  return (
    <div className="space-y-8">
      {/* Editorial Hero Split (items-stretch) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-blue-700">ศูนย์ข้อมูลทุนวิจัยและนวัตกรรมแห่งชาติ</span>
              <span aria-hidden="true">·</span>
              <span>อัปเดตฐานข้อมูลล่าสุด {formattedSyncTime}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight [text-wrap:balance]">
              ค้นหาหลักเกณฑ์ทุนวิจัย แจ้งเตือนตรงความสนใจ และวิเคราะห์ข้อเสนอโครงการในที่เดียว
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              เชื่อมต่อประกาศรับข้อเสนอทุนจาก วช. บพข. บพท. บพค. สกสว. NIA สวทช. TED Fund และ Horizon Europe พร้อมประเมินความสอดคล้องข้อเสนอโครงการและติดตามสถานะการยื่นขอทุนแบบเรียลไทม์
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('grants')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>สำรวจฐานข้อมูลทุนและหลักเกณฑ์</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analyzer')}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-300 bg-white text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSearch className="w-4 h-4 text-blue-700" />
              <span>วิเคราะห์ความสอดคล้องข้อเสนอ</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-slate-100 border-t lg:border-t-0 lg:border-l border-slate-200">
          {!heroImgError ? (
            <img
              src="/src/assets/images/research_grant_hero_1797232620431.jpg"
              alt="ศูนย์วิจัยและนวัตกรรมมหาวิทยาลัยสมัยใหม่"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 to-blue-50">
              <FileSearch className="w-10 h-10 text-blue-700 mb-2" />
              <div className="text-sm font-semibold text-slate-800">Research & Innovation Hub</div>
            </div>
          )}
        </div>
      </section>

      {/* 4-Column Full-Width KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">ทุนเปิดรับในฐานข้อมูล</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {grants.length} <span className="text-sm font-normal text-slate-500">โครงการ</span>
          </div>
          <div className="text-xs text-slate-500 mt-2">ครอบคลุม 10 หน่วยงานให้ทุนหลัก</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">ทุนที่ตรงความสนใจของคุณ</div>
          <div className="text-2xl font-bold text-blue-700 tabular-nums">
            {matchedGrants.length}{' '}
            <span className="text-sm font-normal text-slate-500">ทุนแนะนำ</span>
          </div>
          <div className="text-xs text-slate-500 mt-2 truncate">
            สาขา: {activeInterests.slice(0, 2).join(', ')}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">แจ้งเตือนทุนใหม่</div>
          <div className="text-2xl font-bold text-amber-700 tabular-nums">
            {isSignedIn ? unreadCount : matchedGrants.slice(0, 3).length}{' '}
            <span className="text-sm font-normal text-slate-500">
              {isSignedIn ? 'รายการยังไม่อ่าน' : 'รายการแนะนำ'}
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-2">จับคู่จากคำสำคัญและหน่วยงานเป้าหมาย</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">โครงการที่กำลังติดตามสถานะ</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {isSignedIn ? activeApplicationsCount : 0}{' '}
            <span className="text-sm font-normal text-slate-500">คำขอ</span>
          </div>
          <div className="text-xs text-slate-500 mt-2">ซิงค์สถานะแบบเรียลไทม์ผ่านคลาวด์</div>
        </div>
      </section>

      {/* Main Split Panels: Personalized Alerts + Live Tracker Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Personalized Grant Alerts */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <BellRing className="w-4 h-4 text-blue-700" />
                <span>แจ้งเตือนทุนใหม่ตามความสนใจของนักวิจัย</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                ซิงค์ประกาศทุนจากหน่วยงานให้ทุนเพื่อค้นหาทุนที่ตรงกับสาขาความเชี่ยวชาญของคุณ
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>ตั้งค่าความสนใจ</span>
              </button>
              <button
                type="button"
                onClick={() => void onSyncNow()}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'กำลังดึงข้อมูล...' : 'ซิงค์ทุนใหม่ล่าสุด'}</span>
              </button>
            </div>
          </div>

          {!isSignedIn ? (
            <div className="py-5 space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-slate-700">
                  <div className="font-semibold text-slate-900">
                    เข้าสู่ระบบเพื่อรับการแจ้งเตือนและบันทึกความสนใจส่วนตัว
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    ระบบแสดงตัวอย่างทุนแนะนำเบื้องต้นจากสาขา AI, Medical Health และ BCG Economy
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  เข้าสู่ระบบด้วย Google
                </button>
              </div>

              <div className="divide-y divide-slate-200">
                {matchedGrants.slice(0, 4).map(({ grant, matched, score }) => (
                  <div
                    key={grant.id}
                    className="py-4 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-blue-700">{grant.agencyShortTh}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{grant.programCode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-emerald-700 font-medium">
                          สอดคล้อง {score}%
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectGrant(grant)}
                        className="text-left text-sm font-semibold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        {grant.titleTh}
                      </button>
                      <div className="text-xs text-slate-500">
                        {matched.length > 0
                          ? `ตรงกับหัวข้อ: ${matched.join(' · ')}`
                          : `หน่วยงานเป้าหมาย · ปิดรับ ${grant.deadline}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectGrant(grant)}
                      className="px-3 py-1.5 border border-slate-300 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      ดูหลักเกณฑ์
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : alerts.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-600">
                ยังไม่มีรายการแจ้งเตือนใหม่ในกล่องข้อความของคุณ กดซิงค์เพื่อตรวจจับทุนที่ตรงกับความสนใจล่าสุด
              </p>
              <button
                type="button"
                onClick={() => void onSyncNow()}
                disabled={isSyncing}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>ซิงค์และสร้างการแจ้งเตือนทันที</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {alerts.slice(0, 6).map((alert) => {
                const matchedGrant = grants.find((g) => g.id === alert.grantId);
                return (
                  <div
                    key={alert.id}
                    className={`py-4 flex items-start justify-between gap-4 ${
                      alert.isRead ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-blue-700">{alert.agencyCode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums font-medium text-emerald-700">
                          ตรงความสนใจ {alert.matchScore}%
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">ปิดรับ {alert.deadline}</span>
                        {!alert.isRead && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-700">ทุนใหม่</span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => matchedGrant && onSelectGrant(matchedGrant)}
                        className="text-left text-sm font-semibold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        {alert.grantTitle}
                      </button>
                      <div className="text-xs text-slate-600">{alert.reason}</div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!alert.isRead && (
                        <button
                          type="button"
                          onClick={() => void onMarkAlertRead(alert.id, true)}
                          title="ทำเครื่องหมายว่าอ่านแล้ว"
                          className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeleteAlert(alert.id)}
                        title="ลบการแจ้งเตือน"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 5 cols: Real-Time Tracker Snapshot */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-700" />
                <span>ติดตามสถานะการยื่นขอทุนล่าสุด</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                อัปเดตสถานะเอกสารและการพิจารณาแบบเรียลไทม์
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              ดูทั้งหมด
            </button>
          </div>

          {!isSignedIn ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-slate-600">
                เข้าสู่ระบบด้วยบัญชี Google เพื่อบันทึกข้อเสนอและติดตามสถานะการยื่นขอทุนแบบเรียลไทม์ข้ามอุปกรณ์
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                เข้าสู่ระบบเพื่อเริ่มติดตามทุน
              </button>
            </div>
          ) : applications.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-slate-600">
                ยังไม่มีโครงการที่กำลังยื่นขอทุน เลือกทุนจากฐานข้อมูลเพื่อเริ่มต้นติดตามสถานะ
              </p>
              <button
                type="button"
                onClick={() => onNavigate('grants')}
                className="px-4 py-2 border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                เลือกทุนเพื่อเพิ่มเข้าติดตาม
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {applications.slice(0, 5).map((app) => (
                <div key={app.id} className="py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-mono-tabular font-medium text-slate-700">
                      {app.submissionCode}
                    </span>
                    <span className="font-medium text-blue-700">
                      {STATUS_LABEL_MAP[app.status] || app.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                    {app.proposalTitle}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                    <span>
                      {app.agencyCode} · เอกสาร {app.checklistCompleted}/{app.checklistTotal}
                    </span>
                    <span>ปิดรับ {app.deadline}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
