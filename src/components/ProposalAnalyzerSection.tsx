import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSearch,
  History,
  Loader2,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  GrantProgram,
  ProposalAnalysisInput,
  ProposalAnalysisResult,
  SavedProposalAnalysis,
} from '../types/grant';
import { RESEARCH_INTEREST_CATALOG } from '../data/grantsCatalog';

interface ProposalAnalyzerSectionProps {
  grants: GrantProgram[];
  preselectedGrantId?: string | null;
  savedAnalyses: SavedProposalAnalysis[];
  isSignedIn: boolean;
  onSaveAnalysis: (
    grant: GrantProgram,
    input: ProposalAnalysisInput,
    result: ProposalAnalysisResult,
  ) => Promise<string | null | undefined>;
  onCreateTrackedApplication: (
    grant: GrantProgram,
    proposalTitle: string,
    requestedBudget: number,
    alignmentScore: number,
  ) => Promise<void>;
  onSignIn: () => Promise<void>;
}

export const ProposalAnalyzerSection: React.FC<ProposalAnalyzerSectionProps> = ({
  grants,
  preselectedGrantId,
  savedAnalyses,
  isSignedIn,
  onSaveAnalysis,
  onCreateTrackedApplication,
  onSignIn,
}) => {
  const [selectedGrantId, setSelectedGrantId] = useState<string>(
    preselectedGrantId || grants[0]?.id || '',
  );
  const [proposalTitle, setProposalTitle] = useState(
    'ระบบปัญญาประดิษฐ์ช่วยคัดกรองภาพถ่ายจอประสาทตาผู้ป่วยเบาหวานสำหรับโรงพยาบาลชุมชน',
  );
  const [researchDomain, setResearchDomain] = useState('Medical & Digital Health');
  const [trlLevel, setTrlLevel] = useState('TRL 5 (ทดสอบต้นแบบในสภาพแวดล้อมจำลอง)');
  const [applicantType, setApplicantType] = useState('อาจารย์ / นักวิจัยมหาวิทยาลัย ร่วมกับโรงพยาบาล');
  const [requestedBudget, setRequestedBudget] = useState(3800000);
  const [durationMonths, setDurationMonths] = useState(24);
  const [abstractText, setAbstractText] = useState(
    'โครงการวิจัยนี้พัฒนาโมเดล Deep Learning สำหรับตรวจจับภาวะเบาหวานขึ้นจอตา (Diabetic Retinopathy) จากภาพถ่ายจอประสาทตาความละเอียดปานกลางในโรงพยาบาลส่งเสริมสุขภาพตำบลและโรงพยาบาลชุมชน โดยออกแบบให้ทำงานร่วมกับระบบเวชระเบียนเดิม ผ่านการทดสอบความแม่นยำเบื้องต้นจากชุดข้อมูลทางคลินิก 4,500 ภาพ และอยู่ระหว่างการยื่นขอจริยธรรมการวิจัยในมนุษย์ร่วมกับโรงพยาบาลเครือข่าย 3 แห่ง',
  );
  const [methodologyAndOutput, setMethodologyAndOutput] = useState(
    'แบ่งการวิจัยเป็น 3 ระยะ: (1) พัฒนาและปรับแต่งโมเดล Vision Transformer บนข้อมูลผู้ป่วยไทยให้มี Sensitivity >= 92% (2) ทดสอบภาคสนามระดับ TRL 6–7 ในโรงพยาบาลชุมชน 3 แห่งพร้อมประเมินมาตรฐาน PDPA (3) ส่งมอบซอฟต์แวร์ต้นแบบ คู่มือการใช้งานทางคลินิก และตีพิมพ์ผลงานในวารสารระดับนานาชาติ Q1 อย่างน้อย 1 เรื่อง',
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ProposalAnalysisResult | null>(null);
  const [analyzedGrant, setAnalyzedGrant] = useState<GrantProgram | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [trackingBusy, setTrackingBusy] = useState(false);

  useEffect(() => {
    if (preselectedGrantId) {
      setSelectedGrantId(preselectedGrantId);
    } else if (!selectedGrantId && grants.length > 0) {
      setSelectedGrantId(grants[0].id);
    }
  }, [preselectedGrantId, grants, selectedGrantId]);

  const currentGrant = grants.find((g) => g.id === selectedGrantId) || grants[0];

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGrant) return;
    setIsAnalyzing(true);
    setErrorMsg(null);
    setSaveNotice(null);

    try {
      const payload: ProposalAnalysisInput = {
        grantId: currentGrant.id,
        proposalTitle,
        researchDomain,
        trlLevel,
        requestedBudget,
        durationMonths,
        applicantType,
        abstractText,
        methodologyAndOutput,
      };

      const res = await fetch('/api/analyze-proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        analysis?: ProposalAnalysisResult;
        error?: string;
      };

      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'ไม่สามารถวิเคราะห์ข้อเสนอโครงการได้');
      }

      setResult(data.analysis);
      setAnalyzedGrant(currentGrant);

      if (isSignedIn) {
        await onSaveAnalysis(currentGrant, payload, data.analysis);
        setSaveNotice('บันทึกผลวิเคราะห์ลงในประวัติส่วนตัวของคุณเรียบร้อยแล้ว');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อระบบวิเคราะห์');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAddToTracker = async () => {
    const targetGrant = analyzedGrant || currentGrant;
    if (!targetGrant) return;
    if (!isSignedIn) {
      await onSignIn();
      return;
    }
    setTrackingBusy(true);
    try {
      await onCreateTrackedApplication(
        targetGrant,
        proposalTitle,
        requestedBudget,
        result?.overallMatchScore || 0,
      );
      setSaveNotice('เพิ่มข้อเสนอโครงการเข้าสู่ระบบติดตามสถานะเรียบร้อยแล้ว');
    } finally {
      setTrackingBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 5 Cols: Proposal Form */}
      <form
        onSubmit={handleAnalyze}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="pb-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <FileSearch className="w-4 h-4 text-blue-700" />
            <span>กรอกข้อมูลข้อเสนอโครงการเพื่อวิเคราะห์</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ระบบจะเปรียบเทียบข้อเสนอของคุณกับหลักเกณฑ์บังคับและเกณฑ์ให้คะแนนจริงของทุนเป้าหมาย
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ทุนวิจัยเป้าหมายที่ต้องการเปรียบเทียบ
            </label>
            <select
              value={selectedGrantId}
              onChange={(e) => setSelectedGrantId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-700"
            >
              {grants.map((g) => (
                <option key={g.id} value={g.id}>
                  [{g.agencyShortTh}] {g.titleTh}
                </option>
              ))}
            </select>
            {currentGrant && (
              <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                วงเงิน {currentGrant.budgetDisplayThb} · {currentGrant.trlRange} · ปิดรับ {currentGrant.deadline}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ชื่อโครงการวิจัย / นวัตกรรม
            </label>
            <input
              type="text"
              required
              value={proposalTitle}
              onChange={(e) => setProposalTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                สาขาวิจัยหลัก
              </label>
              <select
                value={researchDomain}
                onChange={(e) => setResearchDomain(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-700"
              >
                {RESEARCH_INTEREST_CATALOG.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ระดับ TRL ปัจจุบัน
              </label>
              <select
                value={trlLevel}
                onChange={(e) => setTrlLevel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-700"
              >
                <option value="TRL 1–3 (วิจัยพื้นฐานและพิสูจน์แนวคิด)">TRL 1–3 (วิจัยพื้นฐาน)</option>
                <option value="TRL 4 (ทดสอบระดับห้องปฏิบัติการ)">TRL 4 (ห้องปฏิบัติการ)</option>
                <option value="TRL 5 (ทดสอบต้นแบบในสภาพแวดล้อมจำลอง)">TRL 5 (ต้นแบบจำลอง)</option>
                <option value="TRL 6–7 (ทดสอบต้นแบบในสภาพแวดล้อมจริง)">TRL 6–7 (ทดสอบภาคสนาม)</option>
                <option value="TRL 8–9 (พร้อมขยายผลเชิงพาณิชย์)">TRL 8–9 (เชิงพาณิชย์)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                งบประมาณที่เสนอขอ (บาท)
              </label>
              <input
                type="number"
                min={0}
                max={500000000}
                value={requestedBudget}
                onChange={(e) => setRequestedBudget(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ระยะเวลาโครงการ (เดือน)
              </label>
              <input
                type="number"
                min={3}
                max={60}
                value={durationMonths}
                onChange={(e) => setDurationMonths(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              สถานะผู้ยื่นขอทุนและภาคีร่วมวิจัย
            </label>
            <input
              type="text"
              value={applicantType}
              onChange={(e) => setApplicantType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              บทคัดย่อและวัตถุประสงค์โครงการ
            </label>
            <textarea
              rows={4}
              required
              value={abstractText}
              onChange={(e) => setAbstractText(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 leading-relaxed focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ระเบียบวิธีวิจัย ผลผลิต และหน่วยงานผู้ใช้ประโยชน์
            </label>
            <textarea
              rows={3}
              value={methodologyAndOutput}
              onChange={(e) => setMethodologyAndOutput(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 leading-relaxed focus:outline-none focus:border-blue-700"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isAnalyzing}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-60"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>กำลังวิเคราะห์ความสอดคล้องกับเกณฑ์ทุน...</span>
            </>
          ) : (
            <>
              <FileSearch className="w-4 h-4" />
              <span>เริ่มวิเคราะห์ความสอดคล้องโครงการ</span>
            </>
          )}
        </button>
      </form>

      {/* Right 7 Cols: Structured Analysis Results & History */}
      <div className="lg:col-span-7 space-y-6">
        {errorMsg && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-sm text-red-800">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">ไม่สามารถวิเคราะห์ข้อเสนอโครงการได้</div>
              <div className="mt-0.5 text-red-700">{errorMsg}</div>
            </div>
          </div>
        )}

        {saveNotice && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3 text-sm text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}

        {!result && !isAnalyzing ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              ผลการวิเคราะห์ความสอดคล้องตามเกณฑ์ผู้ทรงคุณวุฒิ
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              เลือกทุนเป้าหมายและกรอกรายละเอียดข้อเสนอโครงการทางด้านซ้าย จากนั้นกดปุ่มเริ่มวิเคราะห์ ระบบจะตรวจทานความครบถ้วนของคุณสมบัติ เงื่อนไขงบประมาณ ระดับ TRL และประเมินคะแนนตามค่าน้ำหนักจริงของแต่ละหน่วยงานให้ทุน
            </p>
            <div className="border-t border-slate-200 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
              <div>
                <div className="font-semibold text-slate-900 mb-1">1. ตรวจคุณสมบัติบังคับ</div>
                <div>ตรวจสอบเกณฑ์งบประมาณ ระยะเวลา และประเภทผู้มีสิทธิ์ขอทุน</div>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">2. ประเมินรายหมวดคะแนน</div>
                <div>ให้คะแนนเทียบค่าน้ำหนัก Rubric ของแหล่งทุนนั้นๆ</div>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">3. ข้อเสนอแนะปรับแก้</div>
                <div>ชี้จุดเสี่ยงและแนวทางเสริมความแข็งแกร่งก่อนยื่นจริง</div>
              </div>
            </div>
          </div>
        ) : isAnalyzing ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-blue-700 animate-spin mx-auto" />
            <div className="text-sm font-semibold text-slate-900">
              กำลังประเมินความสอดคล้องเทียบกับเกณฑ์ทุน {currentGrant?.agencyShortTh}
            </div>
            <p className="text-xs text-slate-500">
              กำลังตรวจสอบขอบเขต งบประมาณ ระดับ TRL และค่าน้ำหนักการประเมินแต่ละด้าน...
            </p>
          </div>
        ) : result ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            {/* Result Summary Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="space-y-1">
                <div className="text-xs text-slate-500">
                  {analyzedGrant?.agencyShortTh} · {analyzedGrant?.programCode}
                </div>
                <h3 className="text-lg font-semibold text-slate-900">
                  {result.readinessVerdict}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {result.summaryFeedback}
                </p>
              </div>
              <div className="shrink-0 sm:text-right">
                <div className="text-xs text-slate-500">คะแนนความสอดคล้องรวม</div>
                <div
                  className={`text-3xl font-bold font-mono-tabular ${
                    result.overallMatchScore >= 80
                      ? 'text-emerald-700'
                      : result.overallMatchScore >= 60
                        ? 'text-amber-700'
                        : 'text-red-700'
                  }`}
                >
                  {result.overallMatchScore}/100
                </div>
              </div>
            </div>

            {/* Mandatory Eligibility Checks */}
            <section className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-900">
                ผลการตรวจสอบเงื่อนไขบังคับของแหล่งทุน
              </h4>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {result.eligibilityChecks.map((check, i) => (
                  <div key={i} className="p-3.5 flex items-start gap-3">
                    {check.status === 'pass' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : check.status === 'warning' ? (
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900">{check.rule}</span>
                        <span
                          className={`text-xs font-semibold ${
                            check.status === 'pass'
                              ? 'text-emerald-700'
                              : check.status === 'warning'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {check.status === 'pass'
                            ? 'ผ่านเกณฑ์'
                            : check.status === 'warning'
                              ? 'ควรตรวจสอบเพิ่มเติม'
                              : 'ไม่สอดคล้อง'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{check.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Rubric Breakdown */}
            <section className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-900">
                คะแนนประเมินรายหมวดตามเกณฑ์ผู้ทรงคุณวุฒิ
              </h4>
              <div className="space-y-3">
                {result.criteriaBreakdown.map((item, i) => (
                  <div key={i} className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3 text-sm mb-1">
                      <span className="font-medium text-slate-900">
                        {item.criterionName}{' '}
                        <span className="text-xs font-normal text-slate-500 tabular-nums">
                          (น้ำหนัก {item.weightPercent}%)
                        </span>
                      </span>
                      <span className="font-mono-tabular font-semibold text-blue-700">
                        {item.score}/100
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1.5">
                      <div
                        className="h-full bg-blue-700"
                        style={{ width: `${Math.min(100, Math.max(0, item.score))}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-600">{item.assessment}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Strengths, Gaps, Actionable Recommendations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-200">
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-emerald-800">จุดแข็งของข้อเสนอ</h4>
                <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                  {result.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-600 font-bold">+</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-amber-800">จุดเสี่ยงและสิ่งที่ควรเสริม</h4>
                <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                  {result.gapsAndRisks.map((g, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-600 font-bold">!</span>
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <section className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
              <h4 className="text-sm font-semibold text-slate-900">
                คำแนะนำเชิงปฏิบัติเพื่อยกระดับคะแนนก่อนยื่นข้อเสนอ
              </h4>
              <ol className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                {result.actionableRecommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono-tabular font-semibold text-blue-700">
                      {i + 1}.
                    </span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ol>
              {result.suggestedKeywords.length > 0 && (
                <div className="pt-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">คำสำคัญแนะนำในข้อเสนอ: </span>
                  {result.suggestedKeywords.join(' · ')}
                </div>
              )}
            </section>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => void handleAddToTracker()}
                disabled={trackingBusy}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {trackingBusy
                    ? 'กำลังบันทึก...'
                    : isSignedIn
                      ? 'บันทึกและติดตามสถานะการยื่นขอทุน'
                      : 'เข้าสู่ระบบเพื่อบันทึกเข้าติดตามสถานะ'}
                </span>
              </button>
            </div>
          </div>
        ) : null}

        {/* Saved Analyses History */}
        {isSignedIn && savedAnalyses.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-slate-500" />
              <span>ประวัติการวิเคราะห์ข้อเสนอที่บันทึกไว้</span>
            </h4>
            <div className="divide-y divide-slate-200">
              {savedAnalyses.slice(0, 5).map((item) => (
                <div key={item.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">{item.agencyCode}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.readinessVerdict}</span>
                    </div>
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {item.proposalTitle}
                    </div>
                    <div className="text-xs text-slate-500 line-clamp-1">
                      {item.summaryFeedback}
                    </div>
                  </div>
                  <div className="font-mono-tabular text-sm font-semibold text-slate-900 shrink-0">
                    {item.overallMatchScore}/100
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
