import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ApplicationStatus,
  GrantApplicationItem,
  GrantProgram,
} from '../types/grant';

interface ApplicationTrackerSectionProps {
  grants: GrantProgram[];
  applications: GrantApplicationItem[];
  isSignedIn: boolean;
  onCreateApplication: (
    grant: GrantProgram,
    proposalTitle: string,
    requestedBudget: number,
    alignmentScore?: number,
  ) => Promise<string | null | undefined>;
  onUpdateProgress: (
    app: GrantApplicationItem,
    updates: {
      status: ApplicationStatus;
      currentStageNote: string;
      submissionCode?: string;
      submittedDate?: string;
      checklistCompleted: number;
    },
  ) => Promise<void>;
  onDeleteApplication: (appId: string) => Promise<void>;
  onSignIn: () => Promise<void>;
}

const STAGES: { key: ApplicationStatus; label: string }[] = [
  { key: 'draft', label: 'แบบร่าง' },
  { key: 'internal_review', label: 'ตรวจภายในสถาบัน' },
  { key: 'submitted', label: 'ยื่นเสนอแล้ว' },
  { key: 'under_evaluation', label: 'กำลังประเมินผล' },
  { key: 'revision_requested', label: 'ปรับแก้ข้อเสนอ' },
  { key: 'approved', label: 'อนุมัติทุน' },
  { key: 'rejected', label: 'ไม่ผ่านพิจารณา' },
];

function getStatusDisplay(status: ApplicationStatus) {
  switch (status) {
    case 'approved':
      return {
        label: 'อนุมัติทุนแล้ว',
        colorClass: 'text-emerald-700',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
      };
    case 'rejected':
      return {
        label: 'ไม่ผ่านการพิจารณา',
        colorClass: 'text-red-700',
        icon: <XCircle className="w-4 h-4 text-red-600 shrink-0" />,
      };
    case 'revision_requested':
      return {
        label: 'รอปรับแก้ตามความเห็น',
        colorClass: 'text-amber-700',
        icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />,
      };
    case 'submitted':
    case 'under_evaluation':
      return {
        label: status === 'submitted' ? 'ยื่นข้อเสนอแล้ว' : 'อยู่ระหว่างประเมินผล',
        colorClass: 'text-blue-700',
        icon: <Send className="w-4 h-4 text-blue-600 shrink-0" />,
      };
    default:
      return {
        label: status === 'internal_review' ? 'ตรวจสอบภายในสถาบัน' : 'แบบร่างข้อเสนอ',
        colorClass: 'text-slate-700',
        icon: <Clock className="w-4 h-4 text-slate-500 shrink-0" />,
      };
  }
}

export const ApplicationTrackerSection: React.FC<ApplicationTrackerSectionProps> = ({
  grants,
  applications,
  isSignedIn,
  onCreateApplication,
  onUpdateProgress,
  onDeleteApplication,
  onSignIn,
}) => {
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'DONE'>('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newGrantId, setNewGrantId] = useState(grants[0]?.id || '');
  const [newProposalTitle, setNewProposalTitle] = useState('');
  const [newBudget, setNewBudget] = useState(2500000);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<ApplicationStatus>('draft');
  const [editNote, setEditNote] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editChecklist, setEditChecklist] = useState(1);
  const [savingId, setSavingId] = useState<string | null>(null);

  if (!isSignedIn) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto space-y-4">
        <Clock className="w-10 h-10 text-blue-700 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900">
          ระบบติดตามสถานะการยื่นขอทุนแบบเรียลไทม์
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          กรุณาเข้าสู่ระบบด้วยบัญชี Google เพื่อบันทึกโครงการที่อยู่ระหว่างยื่นขอทุน อัปเดตความคืบหน้าเอกสาร และติดตามผลการพิจารณาจากหน่วยงานให้ทุนแบบเรียลไทม์
        </p>
        <button
          type="button"
          onClick={() => void onSignIn()}
          className="px-5 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
        >
          เข้าสู่ระบบด้วย Google
        </button>
      </div>
    );
  }

  const filteredApps = applications.filter((app) => {
    if (filterStatus === 'ACTIVE') {
      return app.status !== 'approved' && app.status !== 'rejected';
    }
    if (filterStatus === 'DONE') {
      return app.status === 'approved' || app.status === 'rejected';
    }
    return true;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const grant = grants.find((g) => g.id === newGrantId);
    if (!grant || !newProposalTitle.trim()) return;
    setCreating(true);
    try {
      await onCreateApplication(grant, newProposalTitle, newBudget, 0);
      setNewProposalTitle('');
      setShowCreateForm(false);
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (app: GrantApplicationItem) => {
    setEditingId(app.id);
    setEditStatus(app.status);
    setEditNote(app.currentStageNote);
    setEditCode(app.submissionCode);
    setEditChecklist(app.checklistCompleted);
  };

  const submitEdit = async (app: GrantApplicationItem) => {
    setSavingId(app.id);
    try {
      await onUpdateProgress(app, {
        status: editStatus,
        currentStageNote: editNote,
        submissionCode: editCode,
        checklistCompleted: editChecklist,
      });
      setEditingId(null);
    } finally {
      setSavingId(null);
    }
  };

  const approvedCount = applications.filter((a) => a.status === 'approved').length;
  const inProgressCount = applications.filter(
    (a) => a.status !== 'approved' && a.status !== 'rejected',
  ).length;
  const totalRequestedThb = applications.reduce((sum, a) => sum + (a.requestedBudget || 0), 0);

  return (
    <div className="space-y-6">
      {/* Pipeline Summary Header */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">คำขอที่กำลังดำเนินการ</div>
          <div className="text-2xl font-bold text-blue-700 tabular-nums">
            {inProgressCount} <span className="text-sm font-normal text-slate-500">โครงการ</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">ได้รับอนุมัติทุนแล้ว</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums">
            {approvedCount} <span className="text-sm font-normal text-slate-500">โครงการ</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">วงเงินเสนอขอรวม</div>
          <div className="text-2xl font-bold text-slate-900 font-mono-tabular">
            {totalRequestedThb.toLocaleString('th-TH')}{' '}
            <span className="text-sm font-sans font-normal text-slate-500">บาท</span>
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setFilterStatus('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filterStatus === 'ALL'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ทั้งหมด ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('ACTIVE')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filterStatus === 'ACTIVE'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            กำลังดำเนินการ ({inProgressCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('DONE')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              filterStatus === 'DONE'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ปิดการพิจารณา ({applications.length - inProgressCount})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มคำขอรับทุนใหม่</span>
        </button>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              บันทึกโครงการใหม่เข้าสู่ระบบติดตามสถานะเรียลไทม์
            </h3>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              ยกเลิก
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เลือกแหล่งทุนและประกาศรับสมัคร
              </label>
              <select
                value={newGrantId}
                onChange={(e) => setNewGrantId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
              >
                {grants.map((g) => (
                  <option key={g.id} value={g.id}>
                    [{g.agencyShortTh}] {g.titleTh}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                งบประมาณที่เสนอขอ (บาท)
              </label>
              <input
                type="number"
                min={0}
                max={500000000}
                value={newBudget}
                onChange={(e) => setNewBudget(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono-tabular"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ชื่อข้อเสนอโครงการของคุณ
            </label>
            <input
              type="text"
              required
              placeholder="เช่น ระบบตรวจจับความผิดปกติทางการแพทย์ด้วย Deep Learning..."
              value={newProposalTitle}
              onChange={(e) => setNewProposalTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer disabled:opacity-60"
            >
              {creating ? 'กำลังบันทึก...' : 'บันทึกเข้าติดตามสถานะ'}
            </button>
          </div>
        </form>
      )}

      {/* Applications List */}
      {filteredApps.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-sm text-slate-600">
            ยังไม่มีรายการติดตามการยื่นขอทุนในหมวดนี้ กดปุ่ม &ldquo;เพิ่มคำขอรับทุนใหม่&rdquo; เพื่อเริ่มต้น
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApps.map((app) => {
            const statusInfo = getStatusDisplay(app.status);
            const isTerminal = app.status === 'approved' || app.status === 'rejected';
            const isEditing = editingId === app.id;
            const currentStageIndex = STAGES.findIndex((s) => s.key === app.status);

            return (
              <div
                key={app.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">{app.agencyCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{app.submissionCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">ปิดรับ {app.deadline}</span>
                      {app.alignmentScore > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular text-emerald-700 font-medium">
                            ผลวิเคราะห์ {app.alignmentScore}/100
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-slate-900">
                      {app.proposalTitle}
                    </h3>
                    <div className="text-xs text-slate-500 line-clamp-1">{app.grantTitle}</div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      {statusInfo.icon}
                      <span className={statusInfo.colorClass}>{statusInfo.label}</span>
                    </div>
                    {isTerminal && (
                      <span
                        title="สถานะสุดท้ายถูกล็อกแล้ว"
                        className="inline-flex items-center gap-1 text-xs text-slate-500"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Visual Stage Progress Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                  {STAGES.slice(0, 5).map((stage, idx) => {
                    const reached =
                      app.status === 'approved'
                        ? true
                        : app.status === 'rejected'
                          ? idx <= 3
                          : currentStageIndex >= idx;
                    return (
                      <div key={stage.key} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-full ${
                            reached ? 'bg-blue-700' : 'bg-slate-200'
                          }`}
                        />
                        <div
                          className={`text-[11px] truncate ${
                            reached ? 'text-slate-900 font-medium' : 'text-slate-400'
                          }`}
                        >
                          {stage.label}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Metadata & Current Stage Note */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
                  <div className="space-y-1">
                    <div>
                      <span className="text-slate-400">บันทึกความคืบหน้า: </span>
                      <span className="text-slate-800">{app.currentStageNote}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 tabular-nums text-slate-500">
                      <span>
                        งบประมาณเสนอขอ: {app.requestedBudget.toLocaleString('th-TH')} บาท
                      </span>
                      <span>
                        ความครบถ้วนเอกสาร: {app.checklistCompleted}/{app.checklistTotal} รายการ
                      </span>
                      {app.submittedDate && <span>วันที่ยื่นจริง: {app.submittedDate}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isTerminal && !isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(app)}
                        className="px-3 py-1.5 border border-slate-300 text-xs font-medium text-slate-800 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        อัปเดตสถานะ
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteApplication(app.id)}
                      title="ลบรายการติดตาม"
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Inline Progress Editor */}
                {isEditing && !isTerminal && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          สถานะปัจจุบัน
                        </label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as ApplicationStatus)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                        >
                          {STAGES.map((st) => (
                            <option key={st.key} value={st.key}>
                              {st.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          รหัสอ้างอิงระบบแหล่งทุน
                        </label>
                        <input
                          type="text"
                          value={editCode}
                          onChange={(e) => setEditCode(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          เอกสารที่เตรียมแล้ว (สูงสุด {app.checklistTotal})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={app.checklistTotal}
                          value={editChecklist}
                          onChange={(e) => setEditChecklist(Number(e.target.value))}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-mono-tabular"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        หมายเหตุ / ความเห็นจากสถาบันหรือผู้ทรงคุณวุฒิ
                      </label>
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        disabled={savingId === app.id}
                        onClick={() => void submitEdit(app)}
                        className="px-4 py-1.5 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer disabled:opacity-60"
                      >
                        {savingId === app.id ? 'กำลังบันทึก...' : 'บันทึกการอัปเดต'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
