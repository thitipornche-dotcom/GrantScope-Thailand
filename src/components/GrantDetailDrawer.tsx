import React from 'react';
import {
  Building2,
  CalendarClock,
  CheckSquare,
  ExternalLink,
  FileSearch,
  ListChecks,
  Scale,
  Send,
  X,
} from 'lucide-react';
import { GrantProgram } from '../types/grant';

interface GrantDetailDrawerProps {
  grant: GrantProgram | null;
  onClose: () => void;
  onAnalyzeGrant: (grant: GrantProgram) => void;
  onTrackGrant: (grant: GrantProgram) => void;
  isTrackingBusy?: boolean;
}

export const GrantDetailDrawer: React.FC<GrantDetailDrawerProps> = ({
  grant,
  onClose,
  onAnalyzeGrant,
  onTrackGrant,
  isTrackingBusy = false,
}) => {
  if (!grant) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="grant-drawer-title"
    >
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="font-semibold text-blue-700">{grant.agencyShortTh}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{grant.programCode}</span>
              <span aria-hidden="true">·</span>
              <span>ปีงบประมาณ {grant.fiscalYear}</span>
            </div>
            <h2
              id="grant-drawer-title"
              className="text-lg font-semibold text-slate-900 leading-snug"
            >
              {grant.titleTh}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer"
            aria-label="ปิดหน้าต่างรายละเอียดทุน"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8 flex-1">
          {/* Key Figures Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500 mb-1">กรอบวงเงินสูงสุด</div>
              <div className="text-sm font-semibold text-slate-900 tabular-nums">
                {grant.budgetDisplayThb}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">ระยะเวลาโครงการ</div>
              <div className="text-sm font-semibold text-slate-900 tabular-nums">
                ไม่เกิน {grant.durationMonths} เดือน
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">ระดับเทคโนโลยี</div>
              <div className="text-sm font-semibold text-slate-900 font-mono-tabular">
                {grant.trlRange}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">ปิดรับข้อเสนอ</div>
              <div className="text-sm font-semibold text-amber-700 tabular-nums">
                {grant.deadline} ({grant.daysRemaining} วัน)
              </div>
            </div>
          </div>

          {/* Summary & Funding Rate */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-700" />
              <span>ขอบเขตและรายละเอียดการสนับสนุน</span>
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">{grant.summary}</p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-700 space-y-1">
              <div>
                <span className="font-semibold text-slate-900">อัตราการสนับสนุน:</span>{' '}
                {grant.fundingRate}
              </div>
              <div>
                <span className="font-semibold text-slate-900">ผู้มีสิทธิ์ขอรับทุน:</span>{' '}
                {grant.applicantTypes.join(' · ')}
              </div>
              <div>
                <span className="font-semibold text-slate-900">สาขาที่สอดคล้อง:</span>{' '}
                {grant.keywords.join(' · ')}
              </div>
            </div>
          </section>

          {/* Eligibility Rules */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-blue-700" />
              <span>หลักเกณฑ์และเงื่อนไขบังคับ</span>
            </h3>
            <ol className="space-y-2.5">
              {grant.eligibilityRules.map((rule, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
                >
                  <span className="font-mono-tabular text-xs font-semibold text-slate-500 pt-0.5 shrink-0">
                    0{idx + 1}.
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Evaluation Rubric */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Scale className="w-4 h-4 text-blue-700" />
              <span>เกณฑ์การพิจารณาและค่าน้ำหนักคะแนน</span>
            </h3>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <th className="py-2.5 px-4 font-medium">หัวข้อการประเมิน</th>
                    <th className="py-2.5 px-4 font-medium text-right whitespace-nowrap">
                      ค่าน้ำหนัก
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {grant.evaluationRubric.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{item.description}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-blue-700 whitespace-nowrap align-top">
                        {item.weightPercent}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Required Documents */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-blue-700" />
              <span>เอกสารประกอบการยื่นข้อเสนอ</span>
            </h3>
            <ul className="space-y-2 border border-slate-200 rounded-lg p-4 bg-slate-50/60">
              {grant.requiredDocuments.map((docItem, idx) => (
                <li key={idx} className="text-sm text-slate-700 flex items-start gap-2.5">
                  <span className="text-slate-400 font-mono-tabular text-xs pt-0.5">•</span>
                  <span>{docItem}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Source Link */}
          <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-200">
            <span className="flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" />
              <span>แหล่งข้อมูล: {grant.sourcePortal} ({grant.agencyFullTh})</span>
            </span>
            <a
              href={grant.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
            >
              <span>ไปยังพอร์ทัลหน่วยงาน</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onTrackGrant(grant)}
            disabled={isTrackingBusy}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-300 bg-white text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Send className="w-4 h-4 text-slate-600" />
            <span>{isTrackingBusy ? 'กำลังบันทึก...' : 'เพิ่มเข้าติดตามสถานะ'}</span>
          </button>
          <button
            type="button"
            onClick={() => onAnalyzeGrant(grant)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSearch className="w-4 h-4" />
            <span>วิเคราะห์ความสอดคล้องข้อเสนอ</span>
          </button>
        </div>
      </div>
    </div>
  );
};
