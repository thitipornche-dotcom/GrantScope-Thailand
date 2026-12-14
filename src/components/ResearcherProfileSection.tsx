import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  ExternalLink,
  RefreshCw,
  Save,
  UserCheck,
} from 'lucide-react';
import {
  FundingAgencySource,
  ResearcherProfile,
} from '../types/grant';
import { RESEARCH_INTEREST_CATALOG } from '../data/grantsCatalog';
import { DEFAULT_AGENCIES, DEFAULT_INTERESTS } from '../hooks/useResearcherWorkspace';

interface ResearcherProfileSectionProps {
  profile: ResearcherProfile | null;
  agencies: FundingAgencySource[];
  isSignedIn: boolean;
  isSyncing: boolean;
  lastSyncedAt: string;
  onSaveProfile: (
    updates: Omit<ResearcherProfile, 'uid' | 'updatedAt'>,
  ) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onSignIn: () => Promise<void>;
}

export const ResearcherProfileSection: React.FC<ResearcherProfileSectionProps> = ({
  profile,
  agencies,
  isSignedIn,
  isSyncing,
  lastSyncedAt,
  onSaveProfile,
  onSyncNow,
  onSignIn,
}) => {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [academicRank, setAcademicRank] = useState(profile?.academicRank || 'ผู้ช่วยศาสตราจารย์ ดร.');
  const [institution, setInstitution] = useState(profile?.institution || 'จุฬาลงกรณ์มหาวิทยาลัย');
  const [faculty, setFaculty] = useState(profile?.faculty || 'คณะวิศวกรรมศาสตร์');
  const [interests, setInterests] = useState<string[]>(profile?.interests || DEFAULT_INTERESTS);
  const [preferredAgencies, setPreferredAgencies] = useState<string[]>(
    profile?.preferredAgencies || DEFAULT_AGENCIES,
  );
  const [alertFrequency, setAlertFrequency] = useState<'realtime' | 'daily' | 'weekly'>(
    profile?.alertFrequency || 'realtime',
  );
  const [minBudgetAlert, setMinBudgetAlert] = useState<number>(profile?.minBudgetAlert ?? 500000);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setAcademicRank(profile.academicRank);
      setInstitution(profile.institution);
      setFaculty(profile.faculty);
      setInterests(profile.interests);
      setPreferredAgencies(profile.preferredAgencies);
      setAlertFrequency(profile.alertFrequency);
      setMinBudgetAlert(profile.minBudgetAlert);
    }
  }, [profile]);

  const toggleInterest = (topic: string) => {
    setInterests((prev) =>
      prev.includes(topic)
        ? prev.filter((item) => item !== topic)
        : prev.length < 12
          ? [...prev, topic]
          : prev,
    );
  };

  const toggleAgency = (code: string) => {
    setPreferredAgencies((prev) =>
      prev.includes(code)
        ? prev.filter((item) => item !== code)
        : prev.length < 10
          ? [...prev, code]
          : prev,
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      await onSignIn();
      return;
    }
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile({
        displayName,
        academicRank,
        institution,
        faculty,
        interests,
        preferredAgencies,
        alertFrequency,
        minBudgetAlert,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 Cols: Researcher Interests & Alert Preferences */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-blue-700" />
              <span>โปรไฟล์ความสนใจและเกณฑ์การแจ้งเตือนทุนใหม่</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              กำหนดสาขาวิจัยและหน่วยงานเป้าหมายเพื่อให้ระบบคัดกรองและแจ้งเตือนทุนเปิดรับใหม่โดยอัตโนมัติ
            </p>
          </div>
          {!isSignedIn && (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              เข้าสู่ระบบด้วย Google
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ตำแหน่งทางวิชาการ
            </label>
            <input
              type="text"
              value={academicRank}
              onChange={(e) => setAcademicRank(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ชื่อ-นามสกุลนักวิจัย
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="เช่น รศ.ดร. ธิติพร ..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              สถาบัน / มหาวิทยาลัย
            </label>
            <input
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              คณะ / ภาควิชา / ศูนย์วิจัย
            </label>
            <input
              type="text"
              value={faculty}
              onChange={(e) => setFaculty(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </div>
        </div>

        {/* Selectable Research Interests */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-900">
              สาขาวิจัยและนวัตกรรมที่สนใจ (เลือกได้สูงสุด 12 หัวข้อ)
            </label>
            <span className="text-xs text-slate-500 tabular-nums">
              เลือกแล้ว {interests.length}/12
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {RESEARCH_INTEREST_CATALOG.map((topic) => {
              const active = interests.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleInterest(topic)}
                  className={`px-3 py-2 text-left text-xs font-medium rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-blue-50 border-blue-700 text-blue-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{topic}</span>
                  {active && <CheckCircle2 className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preferred Agencies */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <label className="block text-xs font-semibold text-slate-900">
            หน่วยงานให้ทุนที่ต้องการติดตามเป็นพิเศษ
          </label>
          <div className="flex flex-wrap gap-2">
            {agencies.map((ag) => {
              const active = preferredAgencies.includes(ag.code);
              return (
                <button
                  key={ag.code}
                  type="button"
                  onClick={() => toggleAgency(ag.code)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {ag.shortNameTh} ({ag.code})
                </button>
              );
            })}
          </div>
        </div>

        {/* Alert Preferences */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ความถี่ในการแจ้งเตือนทุนใหม่
            </label>
            <select
              value={alertFrequency}
              onChange={(e) =>
                setAlertFrequency(e.target.value as 'realtime' | 'daily' | 'weekly')
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              <option value="realtime">ทันทีเมื่อหน่วยงานประกาศเปิดรับ (Real-time)</option>
              <option value="daily">สรุปรายวัน (Daily Digest)</option>
              <option value="weekly">สรุปรายสัปดาห์ (Weekly Digest)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              วงเงินทุนขั้นต่ำที่สนใจ (บาท)
            </label>
            <input
              type="number"
              min={0}
              max={100000000}
              step={100000}
              value={minBudgetAlert}
              onChange={(e) => setMinBudgetAlert(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono-tabular"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          {savedNotice ? (
            <span className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>บันทึกโปรไฟล์ความสนใจลงฐานข้อมูลเรียบร้อยแล้ว</span>
            </span>
          ) : (
            <span className="text-xs text-slate-500">
              ข้อมูลโปรไฟล์จะถูกเก็บเป็นส่วนตัวเฉพาะบัญชีของคุณ
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์นักวิจัย'}</span>
          </button>
        </div>
      </form>

      {/* Right 5 Cols: Connected Funding Agency Databases */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-700" />
              <span>ฐานข้อมูลหน่วยงานให้ทุนที่เชื่อมต่อ</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              ซิงค์ล่าสุด:{' '}
              {lastSyncedAt
                ? new Date(lastSyncedAt).toLocaleString('th-TH', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'วันนี้'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSyncNow()}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'กำลังซิงค์...' : 'ซิงค์ทั้งหมด'}</span>
          </button>
        </div>

        <div className="divide-y divide-slate-200">
          {agencies.map((agency) => (
            <div key={agency.code} className="py-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900">{agency.shortNameTh}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-600 truncate">{agency.portalName}</span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">{agency.fullNameTh}</div>
              </div>
              <div className="text-right shrink-0 space-y-0.5">
                <div className="text-xs font-semibold text-emerald-700 tabular-nums">
                  {agency.activeCallsCount} ทุนเปิดรับ
                </div>
                <a
                  href={agency.portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                >
                  <span>พอร์ทัล</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
