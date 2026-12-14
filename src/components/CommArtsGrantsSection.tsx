import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileSearch,
  FileSpreadsheet,
  Lock,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { FacultyGrantRecord, FacultyProjectStatus, GrantProgram } from '../types/grant';
import {
  COMM_ARTS_SHEET_METADATA,
  FUNDING_TYPE_OPTIONS,
  FacultyGrantDraft,
  exportCommArtsCsv,
  parseCommArtsSheetCsv,
} from '../utils/commArtsCsv';

interface CommArtsGrantsSectionProps {
  records: FacultyGrantRecord[];
  facultyPrograms: GrantProgram[];
  isSignedIn: boolean;
  onSelectGrant: (grant: GrantProgram) => void;
  onAnalyzeGrant: (grant: GrantProgram) => void;
  onCreateRecord: (draft: FacultyGrantDraft) => Promise<string | null | undefined>;
  onImportRecords: (drafts: FacultyGrantDraft[]) => Promise<number>;
  onUpdateRecord: (existing: FacultyGrantRecord, draft: FacultyGrantDraft) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onSignIn: () => Promise<void>;
}

const PROJECT_STATUS_META: Record<
  FacultyProjectStatus,
  { label: string; textClass: string }
> = {
  ongoing: { label: 'อยู่ระหว่างดำเนินการ', textClass: 'text-blue-700' },
  extended: { label: 'ขอขยายระยะเวลา', textClass: 'text-amber-700' },
  closing_submitted: { label: 'เสนอปิดโครงการแล้ว', textClass: 'text-indigo-700' },
  closed: { label: 'ปิดโครงการแล้ว', textClass: 'text-emerald-700' },
};

function createEmptyDraft(nextSeq: number): FacultyGrantDraft {
  return {
    seqNo: nextSeq,
    fundingType: FUNDING_TYPE_OPTIONS[0],
    contractNumber: '',
    contractDate: '',
    powerOfAttorneyNumber: '',
    boardApprovalMeetingNo: '',
    boardApprovalDate: '',
    announcementCode: '',
    fundingSourceName: '',
    projectTitle: '',
    principalInvestigator: '',
    projectBankAccount: '',
    projectDuration: '',
    startDate: '',
    endDate: '',
    extensionInfo: '',
    disbursementEndDate: '',
    installment1: 0,
    installment2: 0,
    installment3: 0,
    installment4: 0,
    installment5: 0,
    totalBudgetIncome: 0,
    cuErpCostCenter: '',
    cuErpVendorCode: '',
    actualRevenue: 0,
    actualExpense: 0,
    netSurplus: 0,
    interestAmount: 0,
    institutionalOverhead: 0,
    utilityFee: 0,
    specialInstallmentK: 0,
    projectStatus: 'ongoing',
    projectStatusNote: '',
    publishedOutputs: '',
  };
}

function formatThb(value: number): string {
  return Number(value || 0).toLocaleString('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export const CommArtsGrantsSection: React.FC<CommArtsGrantsSectionProps> = ({
  records,
  facultyPrograms,
  isSignedIn,
  onSelectGrant,
  onAnalyzeGrant,
  onCreateRecord,
  onImportRecords,
  onUpdateRecord,
  onDeleteRecord,
  onSignIn,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Local preview buffer when user imports CSV before signing in
  const [localPreviewRecords, setLocalPreviewRecords] = useState<FacultyGrantRecord[]>([]);

  const activeRecords = isSignedIn ? records : localPreviewRecords;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FacultyProjectStatus>('ALL');
  const [viewMode, setViewMode] = useState<'summary' | 'full34'>('summary');

  const [showSheetSyncPanel, setShowSheetSyncPanel] = useState(false);
  const [sheetUrl, setSheetUrl] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Create / Edit Modal state
  const [editingTarget, setEditingTarget] = useState<FacultyGrantRecord | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formTab, setFormTab] = useState<'project' | 'budget' | 'cuerp' | 'status'>('project');
  const [draft, setDraft] = useState<FacultyGrantDraft>(() => createEmptyDraft(1));
  const [savingForm, setSavingForm] = useState(false);

  // Detail Drawer state
  const [inspectedRecord, setInspectedRecord] = useState<FacultyGrantRecord | null>(null);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeRecords.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.projectStatus !== statusFilter) return false;
      if (q) {
        const haystack = [
          rec.projectTitle,
          rec.principalInvestigator,
          rec.fundingSourceName,
          rec.fundingType,
          rec.contractNumber,
          rec.announcementCode,
          rec.cuErpCostCenter,
          rec.cuErpVendorCode,
          rec.publishedOutputs,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [activeRecords, searchQuery, statusFilter]);

  // Financial aggregates
  const totals = useMemo(() => {
    return activeRecords.reduce(
      (acc, r) => {
        acc.totalBudget += r.totalBudgetIncome || 0;
        acc.totalRevenue += r.actualRevenue || 0;
        acc.totalExpense += r.actualExpense || 0;
        acc.totalSurplus += r.netSurplus || 0;
        acc.totalOverheadAndUtility += (r.institutionalOverhead || 0) + (r.utilityFee || 0);
        if (r.projectStatus === 'closed') acc.closedCount += 1;
        else acc.ongoingCount += 1;
        return acc;
      },
      {
        totalBudget: 0,
        totalRevenue: 0,
        totalExpense: 0,
        totalSurplus: 0,
        totalOverheadAndUtility: 0,
        ongoingCount: 0,
        closedCount: 0,
      },
    );
  }, [activeRecords]);

  const handleParsedDrafts = async (parsedDrafts: FacultyGrantDraft[], sourceLabel: string) => {
    if (parsedDrafts.length === 0) {
      setFeedbackBanner({
        type: 'err',
        text: `ไม่พบแถวข้อมูลโครงการวิจัยใน${sourceLabel} (ไฟล์มีเฉพาะแถวหัวตาราง 9 แถว หรือยังไม่มีรายการโครงการ)`,
      });
      return;
    }

    if (isSignedIn) {
      const savedCount = await onImportRecords(parsedDrafts);
      setFeedbackBanner({
        type: 'ok',
        text: `นำเข้าข้อมูลจาก${sourceLabel} และบันทึกลงฐานข้อมูลสำเร็จ ${savedCount} โครงการ`,
      });
    } else {
      const tempRows: FacultyGrantRecord[] = parsedDrafts.map((d, i) => ({
        ...d,
        id: `preview_${Date.now()}_${i}`,
        uid: 'preview',
      }));
      setLocalPreviewRecords((prev) => [...prev, ...tempRows]);
      setFeedbackBanner({
        type: 'ok',
        text: `โหลดข้อมูลตัวอย่างจาก${sourceLabel} สำเร็จ ${tempRows.length} โครงการ (เข้าสู่ระบบด้วย Google เพื่อบันทึกถาวรลงฐานข้อมูล)`,
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedbackBanner(null);
    try {
      const text = await file.text();
      const { records: parsed } = parseCommArtsSheetCsv(text);
      await handleParsedDrafts(parsed, `ไฟล์ ${file.name}`);
    } catch (err) {
      setFeedbackBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ CSV ได้',
      });
    }
  };

  const handleFetchGoogleSheetUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetUrl.trim()) return;
    setSyncBusy(true);
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/commarts-sheet/fetch-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetUrl: sheetUrl.trim() }),
      });
      const data = (await res.json()) as { csvText?: string; error?: string };
      if (!res.ok || !data.csvText) {
        throw new Error(data.error || 'ไม่สามารถดึงข้อมูลจาก Google Sheet ได้');
      }
      const { records: parsed } = parseCommArtsSheetCsv(data.csvText);
      await handleParsedDrafts(parsed, 'Google Sheet');
      setShowSheetSyncPanel(false);
    } catch (err) {
      setFeedbackBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'ไม่สามารถซิงค์ข้อมูลจาก Google Sheet ได้',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleExportCsv = () => {
    const csvContent = exportCommArtsCsv(activeRecords);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'commarts_chula_grants_2570.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openCreateModal = () => {
    const nextSeq =
      activeRecords.length > 0
        ? Math.max(...activeRecords.map((r) => r.seqNo)) + 1
        : 1;
    setEditingTarget(null);
    setDraft(createEmptyDraft(nextSeq));
    setFormTab('project');
    setFormModalOpen(true);
  };

  const openEditModal = (rec: FacultyGrantRecord) => {
    setEditingTarget(rec);
    const { id: _id, uid: _uid, createdAt: _c, updatedAt: _u, ...rest } = rec;
    setDraft(rest);
    setFormTab('project');
    setInspectedRecord(null);
    setFormModalOpen(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      await onSignIn();
      return;
    }

    const computedBudgetSum =
      draft.installment1 +
      draft.installment2 +
      draft.installment3 +
      draft.installment4 +
      draft.installment5;
    const finalTotalBudget =
      draft.totalBudgetIncome > 0 ? draft.totalBudgetIncome : computedBudgetSum;
    const finalSurplus =
      draft.netSurplus !== 0
        ? draft.netSurplus
        : draft.actualRevenue - draft.actualExpense;

    const preparedDraft: FacultyGrantDraft = {
      ...draft,
      totalBudgetIncome: finalTotalBudget,
      netSurplus: finalSurplus,
    };

    setSavingForm(true);
    try {
      if (editingTarget) {
        await onUpdateRecord(editingTarget, preparedDraft);
        setFeedbackBanner({
          type: 'ok',
          text: `อัปเดตข้อมูลโครงการ "${preparedDraft.projectTitle}" เรียบร้อยแล้ว`,
        });
      } else {
        await onCreateRecord(preparedDraft);
        setFeedbackBanner({
          type: 'ok',
          text: `บันทึกโครงการ "${preparedDraft.projectTitle}" ลงทะเบียนคุมเรียบร้อยแล้ว`,
        });
      }
      setFormModalOpen(false);
    } finally {
      setSavingForm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Institutional Registry Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-blue-700">
                {COMM_ARTS_SHEET_METADATA.department}
              </span>
              <span aria-hidden="true">·</span>
              <span>ผู้จัดทำ: {COMM_ARTS_SHEET_METADATA.preparedBy}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              ฐานข้อมูลโครงการที่ได้รับทุนสนับสนุนอาจารย์ ({COMM_ARTS_SHEET_METADATA.registryTitle})
            </h1>
            <div className="text-xs text-slate-600 space-y-0.5 leading-relaxed">
              {COMM_ARTS_SHEET_METADATA.objectives.map((obj, idx) => (
                <div key={idx}>{obj}</div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-slate-600" />
              <span>นำเข้าไฟล์ CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSheetSyncPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>ดึงจาก Google Sheet</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>ส่งออก CSV (34 คอลัมน์)</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มโครงการรับทุน</span>
            </button>
          </div>
        </div>

        {/* Google Sheet URL Sync Panel */}
        {showSheetSyncPanel && (
          <form
            onSubmit={handleFetchGoogleSheetUrl}
            className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900">
                เชื่อมต่อลิงก์ Google Sheet ทะเบียนคุมโครงการวิจัย ปีงบประมาณ 2570
              </div>
              <button
                type="button"
                onClick={() => setShowSheetSyncPanel(false)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                ปิด
              </button>
            </div>
            <p className="text-xs text-slate-600">
              วางลิงก์ Google Sheet (ที่เปิดสิทธิ์ &ldquo;ทุกคนที่มีลิงก์ดูได้&rdquo; หรือ Publish to web เป็น CSV) ระบบจะแปลงข้อมูลทั้ง 34 คอลัมน์เข้าสู่ตารางโดยอัตโนมัติ
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                required
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
              />
              <button
                type="submit"
                disabled={syncBusy}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {syncBusy ? 'กำลังดึงข้อมูล...' : 'ซิงค์ข้อมูลจากชีต'}
              </button>
            </div>
          </form>
        )}

        {/* Template download reference */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs text-slate-500">
          <span>
            โครงสร้างรองรับข้อมูล 34 คอลัมน์ตรงตามไฟล์ต้นฉบับ: โครงการและงบประมาณ (งวด 1–5) · ระบบ CU-eRP (ศูนย์ต้นทุน/รหัสเจ้าหนี้) · รายรับจ่ายจริง · ค่าอุดหนุนสถาบัน/สาธารณูปโภค · ผลงานเผยแพร่
          </span>
          <a
            href="/assets/aistudio/___________________________03c7c082"
            download="commarts_template_2570.csv"
            className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium shrink-0"
          >
            <span>ดาวน์โหลดไฟล์ต้นฉบับที่แนบ</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </section>

      {/* CommArts Chula Faculty Grant Programs (2 Programs) */}
      {facultyPrograms.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-semibold text-slate-900">
              ทุนสนับสนุนภายในคณะนิเทศศาสตร์ จุฬาลงกรณ์มหาวิทยาลัย ({facultyPrograms.length} ทุน)
            </h2>
            <span className="text-xs text-slate-500">
              ตรวจสอบหลักเกณฑ์ เอกสารประกอบ และวิเคราะห์ความสอดคล้องข้อเสนอก่อนยื่นขอรับทุน
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {facultyPrograms.map((program) => (
              <article
                key={program.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">{program.agencyShortTh}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{program.programCode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{program.trlRange}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 leading-snug">
                    <button
                      type="button"
                      onClick={() => onSelectGrant(program)}
                      className="text-left hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      {program.titleTh}
                    </button>
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {program.summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-1 text-xs text-slate-600 tabular-nums">
                    <div>
                      <span className="text-slate-400">กรอบวงเงิน: </span>
                      <span className="font-semibold text-slate-900">{program.budgetDisplayThb}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">ปิดรับ: </span>
                      <span className="font-medium text-slate-900">{program.deadline}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onSelectGrant(program)}
                    className="px-3.5 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    ดูหลักเกณฑ์และเงื่อนไข
                  </button>
                  <button
                    type="button"
                    onClick={() => onAnalyzeGrant(program)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>วิเคราะห์ข้อเสนอ</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`border rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
            feedbackBanner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="underline cursor-pointer shrink-0"
          >
            ปิด
          </button>
        </div>
      )}

      {/* 4-Column Financial & Registry KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">โครงการวิจัยในทะเบียนคุม</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {activeRecords.length} <span className="text-sm font-normal text-slate-500">โครงการ</span>
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            ดำเนินการ {totals.ongoingCount} · ปิดโครงการแล้ว {totals.closedCount}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">วงเงินงบประมาณรวมตามสัญญา</div>
          <div className="text-2xl font-bold text-blue-700 font-mono-tabular">
            {formatThb(totals.totalBudget)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5">บาท (รวมงวดที่ 1–5)</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">รายรับจริงสะสม (CU-eRP)</div>
          <div className="text-2xl font-bold text-emerald-700 font-mono-tabular">
            {formatThb(totals.totalRevenue)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            รายจ่ายจริง: {formatThb(totals.totalExpense)} บาท
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">ค่าอุดหนุนสถาบันและสาธารณูปโภค</div>
          <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
            {formatThb(totals.totalOverheadAndUtility)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            รายได้เหนือรายจ่าย: {formatThb(totals.totalSurplus)} บาท
          </div>
        </div>
      </section>

      {/* Filter & View Switcher Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อโครงการ, หัวหน้าโครงการ, ชื่อแหล่งทุน, เลขที่สัญญา, ศูนย์ต้นทุน CU-eRP..."
            className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['ALL', 'ทั้งหมด'],
                ['ongoing', 'ดำเนินการ'],
                ['extended', 'ขอขยาย'],
                ['closing_submitted', 'เสนอปิด'],
                ['closed', 'ปิดโครงการ'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('summary')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'summary'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              มุมมองสรุป
            </button>
            <button
              type="button"
              onClick={() => setViewMode('full34')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'full34'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ตาราง 34 คอลัมน์ (CU-eRP)
            </button>
          </div>
        </div>
      </section>

      {/* Main Data View or Empty State */}
      {filteredRecords.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <FileSpreadsheet className="w-10 h-10 text-blue-700 mx-auto" />
          <div className="space-y-1.5 max-w-xl mx-auto">
            <h2 className="text-base font-semibold text-slate-900">
              {activeRecords.length === 0
                ? 'พร้อมรองรับข้อมูลทะเบียนคุมโครงการวิจัย ปีงบประมาณ 2570'
                : 'ไม่พบรายการโครงการที่ตรงกับเงื่อนไขการค้นหา'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {activeRecords.length === 0
                ? 'ไฟล์ Google Sheet ที่แนบมามีโครงสร้างหัวตารางครบทั้ง 34 คอลัมน์แล้วแต่ยังไม่มีแถวข้อมูลโครงการ คุณสามารถนำเข้าไฟล์ CSV ที่มีรายชื่อโครงการ ดึงข้อมูลจากลิงก์ Google Sheet หรือกดเพิ่มโครงการวิจัยของอาจารย์ในคณะได้ทันที'
                : 'ลองล้างตัวกรองหรือเปลี่ยนคำค้นหาใหม่'}
            </p>
          </div>
          {activeRecords.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>นำเข้าไฟล์ CSV จาก Google Sheet</span>
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มรายการโครงการวิจัยแรก</span>
              </button>
            </div>
          )}
        </section>
      ) : viewMode === 'summary' ? (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="py-3 px-4 font-medium whitespace-nowrap">ลำดับ</th>
                  <th className="py-3 px-4 font-medium">ชื่อโครงการ / หัวหน้าโครงการ</th>
                  <th className="py-3 px-4 font-medium">แหล่งทุน / สัญญา</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">CU-eRP ศูนย์ต้นทุน</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">วงเงินรวม (บาท)</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">รับจริง / จ่ายจริง</th>
                  <th className="py-3 px-4 font-medium whitespace-nowrap">สถานะโครงการ</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRecords.map((rec) => {
                  const st = PROJECT_STATUS_META[rec.projectStatus];
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono-tabular text-xs text-slate-500 align-top">
                        {rec.seqNo}
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-md">
                        <button
                          type="button"
                          onClick={() => setInspectedRecord(rec)}
                          className="text-left font-semibold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer"
                        >
                          {rec.projectTitle}
                        </button>
                        <div className="text-xs text-slate-600 mt-1">
                          หัวหน้าโครงการ: <span className="font-medium text-slate-800">{rec.principalInvestigator}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          ระยะเวลา: {rec.projectDuration || '-'} ({rec.startDate || '-'} ถึง {rec.endDate || '-'})
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs">
                        <div className="font-medium text-slate-900">{rec.fundingSourceName}</div>
                        <div className="text-slate-500 mt-0.5">{rec.fundingType}</div>
                        {rec.contractNumber && (
                          <div className="font-mono-tabular text-slate-500 mt-0.5">
                            สัญญา {rec.contractNumber} ({rec.contractDate || '-'})
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs font-mono-tabular text-slate-700 whitespace-nowrap">
                        <div>{rec.cuErpCostCenter || '-'}</div>
                        <div className="text-[11px] text-slate-400">{rec.cuErpVendorCode || ''}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                        {formatThb(rec.totalBudgetIncome)}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono-tabular text-xs whitespace-nowrap">
                        <div className="text-emerald-700 font-medium">
                          +{formatThb(rec.actualRevenue)}
                        </div>
                        <div className="text-slate-500">-{formatThb(rec.actualExpense)}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs whitespace-nowrap">
                        <div className={`font-semibold flex items-center gap-1 ${st.textClass}`}>
                          {rec.projectStatus === 'closed' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{st.label}</span>
                        </div>
                        {rec.projectStatusNote && (
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-[160px] truncate">
                            {rec.projectStatusNote}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectedRecord(rec)}
                            className="px-2.5 py-1 border border-slate-300 text-xs font-medium text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                          >
                            รายละเอียด
                          </button>
                          {isSignedIn && (
                            <button
                              type="button"
                              onClick={() => void onDeleteRecord(rec.id)}
                              title="ลบรายการ"
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* Full 34-Column Registry View matching exact Google Sheet columns */
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold">
                  <th colSpan={23} className="py-2 px-3 border-r border-slate-200">
                    โครงการและงบประมาณ
                  </th>
                  <th colSpan={2} className="py-2 px-3 border-r border-slate-200">
                    ข้อมูลระบบ CU-eRP
                  </th>
                  <th colSpan={7} className="py-2 px-3 border-r border-slate-200">
                    รายการรับจ่ายจริง · สถานะการจ่ายค่าอุดหนุนและค่าสาธารณูปโภค
                  </th>
                  <th colSpan={2} className="py-2 px-3">
                    สถานะโครงการและผลงาน
                  </th>
                </tr>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 whitespace-nowrap">
                  <th className="py-2.5 px-3 font-medium">ลำดับ</th>
                  <th className="py-2.5 px-3 font-medium">ประเภทแหล่งทุน</th>
                  <th className="py-2.5 px-3 font-medium">เลขที่สัญญา</th>
                  <th className="py-2.5 px-3 font-medium">วันที่สัญญา</th>
                  <th className="py-2.5 px-3 font-medium">หนังสือมอบอำนาจ</th>
                  <th className="py-2.5 px-3 font-medium">กก.บริหาร ครั้งที่</th>
                  <th className="py-2.5 px-3 font-medium">วันที่อนุมัติ</th>
                  <th className="py-2.5 px-3 font-medium">รหัสประกาศโครงการ</th>
                  <th className="py-2.5 px-3 font-medium">ชื่อแหล่งทุน</th>
                  <th className="py-2.5 px-3 font-medium">ชื่อโครงการ</th>
                  <th className="py-2.5 px-3 font-medium">หัวหน้าโครงการ</th>
                  <th className="py-2.5 px-3 font-medium">บัญชีเงินฝากโครงการ</th>
                  <th className="py-2.5 px-3 font-medium">ระยะเวลา</th>
                  <th className="py-2.5 px-3 font-medium">วันเริ่มต้น</th>
                  <th className="py-2.5 px-3 font-medium">วันสิ้นสุด</th>
                  <th className="py-2.5 px-3 font-medium">ขอขยาย</th>
                  <th className="py-2.5 px-3 font-medium">สิ้นสุดเบิกจ่าย</th>
                  <th className="py-2.5 px-3 font-medium text-right">งวดที่ 1</th>
                  <th className="py-2.5 px-3 font-medium text-right">งวดที่ 2</th>
                  <th className="py-2.5 px-3 font-medium text-right">งวดที่ 3</th>
                  <th className="py-2.5 px-3 font-medium text-right">งวดที่ 4</th>
                  <th className="py-2.5 px-3 font-medium text-right">งวดที่ 5</th>
                  <th className="py-2.5 px-3 font-medium text-right border-r border-slate-200">รวมรายรับ</th>
                  <th className="py-2.5 px-3 font-medium">ศูนย์ต้นทุน</th>
                  <th className="py-2.5 px-3 font-medium border-r border-slate-200">รหัสเจ้าหนี้</th>
                  <th className="py-2.5 px-3 font-medium text-right">รายรับ</th>
                  <th className="py-2.5 px-3 font-medium text-right">รายจ่าย</th>
                  <th className="py-2.5 px-3 font-medium text-right">รายได้เหนือรายจ่าย</th>
                  <th className="py-2.5 px-3 font-medium text-right">ดอกเบี้ย</th>
                  <th className="py-2.5 px-3 font-medium text-right">ค่าอุดหนุนสถาบัน</th>
                  <th className="py-2.5 px-3 font-medium text-right">ค่าสาธารณูปโภค</th>
                  <th className="py-2.5 px-3 font-medium text-right border-r border-slate-200">งวดพิเศษ ก.</th>
                  <th className="py-2.5 px-3 font-medium">สถานะโครงการ</th>
                  <th className="py-2.5 px-3 font-medium">ผลงานที่เผยแพร่</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 whitespace-nowrap">
                {filteredRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    onClick={() => setInspectedRecord(rec)}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.seqNo}</td>
                    <td className="py-2.5 px-3">{rec.fundingType}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.contractNumber || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.contractDate || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.powerOfAttorneyNumber || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.boardApprovalMeetingNo || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.boardApprovalDate || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.announcementCode || '-'}</td>
                    <td className="py-2.5 px-3 max-w-[180px] truncate">{rec.fundingSourceName}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 max-w-[260px] truncate">
                      {rec.projectTitle}
                    </td>
                    <td className="py-2.5 px-3 font-medium">{rec.principalInvestigator}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.projectBankAccount || '-'}</td>
                    <td className="py-2.5 px-3">{rec.projectDuration || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.startDate || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.endDate || '-'}</td>
                    <td className="py-2.5 px-3">{rec.extensionInfo || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.disbursementEndDate || '-'}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.installment1)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.installment2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.installment3)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.installment4)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.installment5)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold border-r border-slate-200">
                      {formatThb(rec.totalBudgetIncome)}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular">{rec.cuErpCostCenter || '-'}</td>
                    <td className="py-2.5 px-3 font-mono-tabular border-r border-slate-200">
                      {rec.cuErpVendorCode || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-emerald-700">
                      {formatThb(rec.actualRevenue)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.actualExpense)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.netSurplus)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.interestAmount)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">
                      {formatThb(rec.institutionalOverhead)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{formatThb(rec.utilityFee)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular border-r border-slate-200">
                      {formatThb(rec.specialInstallmentK)}
                    </td>
                    <td className="py-2.5 px-3 font-medium">
                      {PROJECT_STATUS_META[rec.projectStatus].label}
                    </td>
                    <td className="py-2.5 px-3 max-w-[220px] truncate">{rec.publishedOutputs || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Detail Inspection Drawer */}
      {inspectedRecord && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">
                  ลำดับที่ {inspectedRecord.seqNo} · {inspectedRecord.fundingSourceName}
                </div>
                <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                  {inspectedRecord.projectTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRecord(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1 text-sm">
              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-500">1. โครงการและข้อมูลสัญญา</h4>
                <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
                  <div>
                    <span className="text-slate-500">หัวหน้าโครงการ:</span>{' '}
                    <span className="font-semibold text-slate-900">{inspectedRecord.principalInvestigator}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">ประเภทแหล่งทุน:</span>{' '}
                    <span className="text-slate-900">{inspectedRecord.fundingType}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">เลขที่สัญญา / วันที่:</span>{' '}
                    <span className="font-mono-tabular text-slate-900">
                      {inspectedRecord.contractNumber || '-'} ({inspectedRecord.contractDate || '-'})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">หนังสือมอบอำนาจ:</span>{' '}
                    <span className="font-mono-tabular text-slate-900">
                      {inspectedRecord.powerOfAttorneyNumber || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">อนุมัติ กก.บริหารคณะฯ:</span>{' '}
                    <span className="font-mono-tabular text-slate-900">
                      ครั้งที่ {inspectedRecord.boardApprovalMeetingNo || '-'} ({inspectedRecord.boardApprovalDate || '-'})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">รหัสประกาศโครงการ:</span>{' '}
                    <span className="font-mono-tabular text-slate-900">
                      {inspectedRecord.announcementCode || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">บัญชีเงินฝากโครงการ:</span>{' '}
                    <span className="font-mono-tabular text-slate-900">
                      {inspectedRecord.projectBankAccount || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">ระยะเวลา / วันเริ่ม-สิ้นสุด:</span>{' '}
                    <span className="font-mono-tabular text-slate-900">
                      {inspectedRecord.projectDuration || '-'} ({inspectedRecord.startDate || '-'} - {inspectedRecord.endDate || '-'})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">ขอขยายเวลา:</span>{' '}
                    <span className="text-slate-900">{inspectedRecord.extensionInfo || 'ไม่มี'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">สิ้นสุดระยะเวลาเบิกจ่าย:</span>{' '}
                    <span className="font-mono-tabular text-slate-900">
                      {inspectedRecord.disbursementEndDate || '-'}
                    </span>
                  </div>
                </div>
              </section>

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-500">2. วงเงินงบประมาณรายงวด (บาท)</h4>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 border border-slate-200 rounded-lg p-3 text-xs font-mono-tabular">
                  <div>
                    <div className="text-slate-400">งวด 1</div>
                    <div className="font-semibold">{formatThb(inspectedRecord.installment1)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">งวด 2</div>
                    <div className="font-semibold">{formatThb(inspectedRecord.installment2)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">งวด 3</div>
                    <div className="font-semibold">{formatThb(inspectedRecord.installment3)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">งวด 4</div>
                    <div className="font-semibold">{formatThb(inspectedRecord.installment4)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">งวด 5</div>
                    <div className="font-semibold">{formatThb(inspectedRecord.installment5)}</div>
                  </div>
                  <div>
                    <div className="text-blue-700 font-medium">รวมรายรับ</div>
                    <div className="font-bold text-blue-700">
                      {formatThb(inspectedRecord.totalBudgetIncome)}
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-500">
                  3. ข้อมูลระบบ CU-eRP และรายการรับจ่ายจริง / ค่าอุดหนุนสถาบัน
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border border-slate-200 rounded-lg p-4 text-xs">
                  <div>
                    <div className="text-slate-400">ศูนย์ต้นทุน (CU-eRP)</div>
                    <div className="font-mono-tabular font-semibold">{inspectedRecord.cuErpCostCenter || '-'}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">รหัสเจ้าหนี้โครงการ</div>
                    <div className="font-mono-tabular font-semibold">{inspectedRecord.cuErpVendorCode || '-'}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">รายรับจริง</div>
                    <div className="font-mono-tabular font-semibold text-emerald-700">
                      {formatThb(inspectedRecord.actualRevenue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">รายจ่ายจริง</div>
                    <div className="font-mono-tabular font-semibold">{formatThb(inspectedRecord.actualExpense)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">รายได้เหนือรายจ่าย</div>
                    <div className="font-mono-tabular font-semibold">{formatThb(inspectedRecord.netSurplus)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">ดอกเบี้ย</div>
                    <div className="font-mono-tabular font-semibold">{formatThb(inspectedRecord.interestAmount)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">ค่าอุดหนุนสถาบัน</div>
                    <div className="font-mono-tabular font-semibold">
                      {formatThb(inspectedRecord.institutionalOverhead)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">ค่าสาธารณูปโภค</div>
                    <div className="font-mono-tabular font-semibold">{formatThb(inspectedRecord.utilityFee)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">งวดพิเศษ ก.</div>
                    <div className="font-mono-tabular font-semibold">
                      {formatThb(inspectedRecord.specialInstallmentK)}
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-500">4. สถานะโครงการและผลงานที่เผยแพร่</h4>
                <div className="border border-slate-200 rounded-lg p-4 text-xs space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">สถานะโครงการ:</span>
                    <span className={`font-semibold ${PROJECT_STATUS_META[inspectedRecord.projectStatus].textClass}`}>
                      {PROJECT_STATUS_META[inspectedRecord.projectStatus].label}
                    </span>
                    {inspectedRecord.projectStatus === 'closed' && (
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <span className="text-slate-500">บันทึกสถานะ:</span>{' '}
                    <span className="text-slate-900">{inspectedRecord.projectStatusNote || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">ผลงานที่เผยแพร่:</span>{' '}
                    <span className="text-slate-900">{inspectedRecord.publishedOutputs || '-'}</span>
                  </div>
                </div>
              </section>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setInspectedRecord(null)}
                className="px-4 py-2 border border-slate-300 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
              {isSignedIn && inspectedRecord.projectStatus !== 'closed' && (
                <button
                  type="button"
                  onClick={() => openEditModal(inspectedRecord)}
                  className="px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer"
                >
                  แก้ไขข้อมูลโครงการ
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {formModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveModal}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingTarget ? 'แก้ไขข้อมูลโครงการในทะเบียนคุม' : 'เพิ่มโครงการรับทุนวิจัย (คณะนิเทศศาสตร์ จุฬาฯ)'}
              </h3>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Section Tabs */}
            <div className="px-6 pt-3 border-b border-slate-200 flex flex-wrap gap-1.5">
              {(
                [
                  ['project', '1. โครงการและสัญญา'],
                  ['budget', '2. งบประมาณ (งวด 1–5)'],
                  ['cuerp', '3. ระบบ CU-eRP และรับจ่ายจริง'],
                  ['status', '4. สถานะและผลงานเผยแพร่'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setFormTab(tabKey)}
                  className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    formTab === tabKey
                      ? 'border-blue-700 text-blue-700'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
              {formTab === 'project' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ลำดับที่</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={draft.seqNo}
                      onChange={(e) => setDraft({ ...draft, seqNo: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ประเภทของแหล่งทุน</label>
                    <select
                      value={draft.fundingType}
                      onChange={(e) => setDraft({ ...draft, fundingType: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      {FUNDING_TYPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-slate-700 mb-1">ชื่อโครงการ *</label>
                    <input
                      type="text"
                      required
                      value={draft.projectTitle}
                      onChange={(e) => setDraft({ ...draft, projectTitle: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ชื่อหัวหน้าโครงการ *</label>
                    <input
                      type="text"
                      required
                      placeholder="เช่น รศ.ดร. ..."
                      value={draft.principalInvestigator}
                      onChange={(e) =>
                        setDraft({ ...draft, principalInvestigator: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ชื่อแหล่งทุน *</label>
                    <input
                      type="text"
                      required
                      placeholder="เช่น วช., สกสว., บพข., สสส., กทปส."
                      value={draft.fundingSourceName}
                      onChange={(e) => setDraft({ ...draft, fundingSourceName: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">เลขที่สัญญา</label>
                    <input
                      type="text"
                      value={draft.contractNumber}
                      onChange={(e) => setDraft({ ...draft, contractNumber: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">วันที่สัญญา</label>
                    <input
                      type="text"
                      placeholder="เช่น 15 ต.ค. 2569"
                      value={draft.contractDate}
                      onChange={(e) => setDraft({ ...draft, contractDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">หนังสือมอบอำนาจเลขที่</label>
                    <input
                      type="text"
                      value={draft.powerOfAttorneyNumber}
                      onChange={(e) =>
                        setDraft({ ...draft, powerOfAttorneyNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">รหัสประกาศโครงการ</label>
                    <input
                      type="text"
                      value={draft.announcementCode}
                      onChange={(e) => setDraft({ ...draft, announcementCode: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      อนุมัติ กก.บริหารคณะนิเทศศาสตร์ (ครั้งที่)
                    </label>
                    <input
                      type="text"
                      value={draft.boardApprovalMeetingNo}
                      onChange={(e) =>
                        setDraft({ ...draft, boardApprovalMeetingNo: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">วันที่อนุมัติ กก.บริหาร</label>
                    <input
                      type="text"
                      value={draft.boardApprovalDate}
                      onChange={(e) => setDraft({ ...draft, boardApprovalDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">บัญชีเงินฝากโครงการ</label>
                    <input
                      type="text"
                      value={draft.projectBankAccount}
                      onChange={(e) => setDraft({ ...draft, projectBankAccount: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ระยะเวลาโครงการ</label>
                    <input
                      type="text"
                      placeholder="เช่น 12 เดือน"
                      value={draft.projectDuration}
                      onChange={(e) => setDraft({ ...draft, projectDuration: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">วันเริ่มต้น</label>
                    <input
                      type="text"
                      value={draft.startDate}
                      onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">วันสิ้นสุด</label>
                    <input
                      type="text"
                      value={draft.endDate}
                      onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ขอขยายเวลา</label>
                    <input
                      type="text"
                      value={draft.extensionInfo}
                      onChange={(e) => setDraft({ ...draft, extensionInfo: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      วันสิ้นสุดระยะเวลาการเบิกจ่าย
                    </label>
                    <input
                      type="text"
                      value={draft.disbursementEndDate}
                      onChange={(e) =>
                        setDraft({ ...draft, disbursementEndDate: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {formTab === 'budget' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(
                    [
                      ['installment1', 'งบประมาณ งวดที่ 1 (บาท)'],
                      ['installment2', 'งบประมาณ งวดที่ 2 (บาท)'],
                      ['installment3', 'งบประมาณ งวดที่ 3 (บาท)'],
                      ['installment4', 'งบประมาณ งวดที่ 4 (บาท)'],
                      ['installment5', 'งบประมาณ งวดที่ 5 (บาท)'],
                      ['totalBudgetIncome', 'รวมรายรับทั้งโครงการ (เว้นว่างเพื่อคำนวณอัตโนมัติ)'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block font-medium text-slate-700 mb-1">{label}</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={draft[field]}
                        onChange={(e) => setDraft({ ...draft, [field]: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                      />
                    </div>
                  ))}
                </div>
              )}

              {formTab === 'cuerp' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ศูนย์ต้นทุน (CU-eRP)</label>
                    <input
                      type="text"
                      value={draft.cuErpCostCenter}
                      onChange={(e) => setDraft({ ...draft, cuErpCostCenter: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">รหัสเจ้าหนี้โครงการ</label>
                    <input
                      type="text"
                      value={draft.cuErpVendorCode}
                      onChange={(e) => setDraft({ ...draft, cuErpVendorCode: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                    />
                  </div>
                  {(
                    [
                      ['actualRevenue', 'จำนวนเงินรับจริง - รายรับ (บาท)'],
                      ['actualExpense', 'จำนวนเงินจ่ายจริง - รายจ่าย (บาท)'],
                      ['netSurplus', 'รายได้เหนือรายจ่าย (บาท)'],
                      ['interestAmount', 'ดอกเบี้ย (บาท)'],
                      ['institutionalOverhead', 'ค่าอุดหนุนสถาบัน (บาท)'],
                      ['utilityFee', 'ค่าสาธารณูปโภค (บาท)'],
                      ['specialInstallmentK', 'งวดพิเศษ ก. (บาท)'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block font-medium text-slate-700 mb-1">{label}</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft[field]}
                        onChange={(e) => setDraft({ ...draft, [field]: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono-tabular"
                      />
                    </div>
                  ))}
                </div>
              )}

              {formTab === 'status' && (
                <div className="space-y-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">สถานะโครงการ</label>
                    <select
                      value={draft.projectStatus}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          projectStatus: e.target.value as FacultyProjectStatus,
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="ongoing">อยู่ระหว่างดำเนินการ</option>
                      <option value="extended">ขอขยายระยะเวลาโครงการ</option>
                      <option value="closing_submitted">อยู่ระหว่างเสนอปิดโครงการตามข้อบังคับ 2559</option>
                      <option value="closed">ปิดโครงการแล้ว (ล็อกสถานะ)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">หมายเหตุสถานะโครงการ</label>
                    <input
                      type="text"
                      value={draft.projectStatusNote}
                      onChange={(e) => setDraft({ ...draft, projectStatusNote: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ผลงานที่เผยแพร่</label>
                    <textarea
                      rows={3}
                      value={draft.publishedOutputs}
                      onChange={(e) => setDraft({ ...draft, publishedOutputs: e.target.value })}
                      placeholder="เช่น บทความวิจัยวารสาร Scopus Q1 / รายงานวิจัยฉบับสมบูรณ์ / สิ่งประดิษฐ์..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <span className="text-xs text-slate-500">
                {isSignedIn
                  ? 'ข้อมูลจะถูกบันทึกแบบเรียลไทม์ลงในทะเบียนคุมคลาวด์'
                  : 'กรุณาเข้าสู่ระบบด้วย Google เพื่อบันทึกข้อมูล'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="px-5 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer disabled:opacity-60"
                >
                  {savingForm
                    ? 'กำลังบันทึก...'
                    : isSignedIn
                      ? 'บันทึกข้อมูลโครงการ'
                      : 'เข้าสู่ระบบและบันทึก'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
