import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  FileSearch,
  Filter,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  FundingAgencySource,
  GrantProgram,
  ResearcherProfile,
} from '../types/grant';
import { RESEARCH_INTEREST_CATALOG } from '../data/grantsCatalog';
import { DEFAULT_INTERESTS } from '../hooks/useResearcherWorkspace';

interface GrantsExplorerSectionProps {
  grants: GrantProgram[];
  agencies: FundingAgencySource[];
  profile: ResearcherProfile | null;
  onSelectGrant: (grant: GrantProgram) => void;
  onAnalyzeGrant: (grant: GrantProgram) => void;
}

export const GrantsExplorerSection: React.FC<GrantsExplorerSectionProps> = ({
  grants,
  agencies,
  profile,
  onSelectGrant,
  onAnalyzeGrant,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAgency, setSelectedAgency] = useState<string>('ALL');
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'open' | 'closing_soon'>('ALL');
  const [sortBy, setSortBy] = useState<'match' | 'deadline' | 'budget'>('match');

  const userInterests = profile?.interests ?? DEFAULT_INTERESTS;

  const filteredGrants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = grants
      .map((grant) => {
        const matchedKeywords = grant.keywords.filter((kw) => userInterests.includes(kw));
        const matchScore = Math.min(98, matchedKeywords.length * 32 + (matchedKeywords.length > 0 ? 18 : 0));
        return { grant, matchedKeywords, matchScore };
      })
      .filter(({ grant }) => {
        if (selectedAgency !== 'ALL' && grant.agencyCode !== selectedAgency) return false;
        if (
          selectedDomain !== 'ALL' &&
          grant.category !== selectedDomain &&
          !grant.keywords.includes(selectedDomain)
        ) {
          return false;
        }
        if (statusFilter !== 'ALL' && grant.status !== statusFilter) return false;
        if (q) {
          const text = [
            grant.titleTh,
            grant.titleEn,
            grant.programCode,
            grant.agencyShortTh,
            grant.agencyFullTh,
            grant.summary,
            ...grant.keywords,
          ]
            .join(' ')
            .toLowerCase();
          if (!text.includes(q)) return false;
        }
        return true;
      });

    list.sort((a, b) => {
      if (sortBy === 'match') {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        return a.grant.daysRemaining - b.grant.daysRemaining;
      }
      if (sortBy === 'deadline') {
        return a.grant.daysRemaining - b.grant.daysRemaining;
      }
      return b.grant.budgetMaxThb - a.grant.budgetMaxThb;
    });

    return list;
  }, [grants, searchQuery, selectedAgency, selectedDomain, statusFilter, sortBy, userInterests]);

  return (
    <div className="space-y-6">
      {/* Search and Controls Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อทุน รหัสโครงการ หน่วยงาน หรือคำสำคัญ เช่น AI, BCG, Deep Tech, EV..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={selectedDomain}
                onChange={(e) => setSelectedDomain(e.target.value)}
                aria-label="กรองตามสาขาวิจัย"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-blue-700"
              >
                <option value="ALL">ทุกสาขาวิจัยและนวัตกรรม</option>
                {RESEARCH_INTEREST_CATALOG.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'match' | 'deadline' | 'budget')}
                aria-label="เรียงลำดับผลลัพธ์"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-blue-700"
              >
                <option value="match">เรียงตามความตรงกับความสนใจ</option>
                <option value="deadline">เรียงตามวันปิดรับใกล้สุด</option>
                <option value="budget">เรียงตามวงเงินสูงสุด</option>
              </select>
            </div>
          </div>
        </div>

        {/* Agency Filter Tabs + Status Segmented Control */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedAgency('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedAgency === 'ALL'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ทุกหน่วยงาน ({grants.length})
            </button>
            {agencies.map((agency) => (
              <button
                key={agency.code}
                type="button"
                onClick={() => setSelectedAgency(agency.code)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedAgency === agency.code
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {agency.shortNameTh} ({agency.activeCallsCount})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('open')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === 'open'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              กำลังเปิดรับ
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('closing_soon')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === 'closing_soon'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ใกล้ปิดรับ
            </button>
          </div>
        </div>
      </section>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-slate-600 px-1">
        <span className="tabular-nums">
          พบประกาศทุนและหลักเกณฑ์ที่ตรงเงื่อนไข {filteredGrants.length} รายการ
        </span>
        <span>คลิกชื่อทุนเพื่อดูหลักเกณฑ์คุณสมบัติและค่าน้ำหนักการประเมินฉบับเต็ม</span>
      </div>

      {/* Grants List */}
      {filteredGrants.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-sm text-slate-600">
            ไม่พบทุนวิจัยที่ตรงกับคำค้นหาหรือตัวกรองที่เลือก
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedAgency('ALL');
              setSelectedDomain('ALL');
              setStatusFilter('ALL');
            }}
            className="px-4 py-2 border border-slate-300 text-xs font-medium text-slate-800 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGrants.map(({ grant, matchedKeywords, matchScore }) => (
            <article
              key={grant.id}
              className="bg-white border border-slate-200 rounded-xl p-6 hover:border-slate-300 transition-colors"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="min-w-0 flex-1 space-y-2.5">
                  {/* Unboxed Typographic Metadata Row (Zero-Pill Discipline) */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">{grant.agencyShortTh}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{grant.programCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{grant.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{grant.trlRange}</span>
                    {grant.isNewlySynced && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-700">ประกาศใหม่จากการซิงค์</span>
                      </>
                    )}
                    {matchScore > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-blue-700 tabular-nums">
                          ตรงความสนใจ ({matchedKeywords.length} หัวข้อ)
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 leading-snug">
                    <button
                      type="button"
                      onClick={() => onSelectGrant(grant)}
                      className="text-left hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      {grant.titleTh}
                    </button>
                  </h3>

                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {grant.summary}
                  </p>

                  {/* Key Metrics Strip */}
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 pt-2 text-xs text-slate-600 tabular-nums">
                    <div>
                      <span className="text-slate-400">วงเงิน: </span>
                      <span className="font-semibold text-slate-900">{grant.budgetDisplayThb}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">ระยะเวลา: </span>
                      <span className="font-medium text-slate-800">{grant.durationMonths} เดือน</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-400">ปิดรับ: </span>
                      <span
                        className={`font-semibold ${
                          grant.status === 'closing_soon' ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        {grant.deadline} (อีก {grant.daysRemaining} วัน)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions Column */}
                <div className="flex sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectGrant(grant)}
                    className="px-4 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    ดูหลักเกณฑ์และเงื่อนไข
                  </button>
                  <button
                    type="button"
                    onClick={() => onAnalyzeGrant(grant)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>วิเคราะห์ข้อเสนอ</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
