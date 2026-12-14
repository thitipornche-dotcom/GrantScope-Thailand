import type { FacultyGrantRecord, FacultyProjectStatus } from '../types/grant';

export const COMM_ARTS_SHEET_METADATA = {
  department: 'คณะนิเทศศาสตร์ จุฬาลงกรณ์มหาวิทยาลัย',
  preparedBy: 'ฝ่ายวิจัย วิรัชกิจ และบริการวิชาการ',
  registryTitle: 'ทะเบียนคุมโครงการวิจัย ปีงบประมาณ 2570',
  objectives: [
    '1. เพื่อจัดเก็บโครงการวิจัยที่ได้รับจากแหล่งทุนภายนอก',
    '2. เพื่อจัดเก็บการปิดโครงการเสนอมหาวิทยาลัย ตามข้อบังคับจุฬาลงกรณ์มหาวิทยาลัยว่าด้วยการบริหารโครงการวิจัย 2559',
  ],
};

export const FUNDING_TYPE_OPTIONS = [
  'ทุนวิจัยภายนอกภาครัฐ (วช. / สกสว. / บพข. / บพท. / บพค.)',
  'ทุนวิจัยจากองค์กรอิสระ / กองทุน (สสส. / กทปส. / กสทช. / กปท.)',
  'ทุนวิจัยภาคเอกชน / อุตสาหกรรมสื่อสาร',
  'ทุนวิจัยความร่วมมือนานาชาติ / มูลนิธิต่างประเทศ',
  'ทุนสนับสนุนการวิจัยภายในจุฬาลงกรณ์มหาวิทยาลัย (กองทุนรัชดาภิเษกสมโภช)',
];

export type FacultyGrantDraft = Omit<FacultyGrantRecord, 'id' | 'uid' | 'createdAt' | 'updatedAt'>;

function parseCsvRows(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    const nextChar = cleaned[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentField.trim());
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField.trim());
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  return rows;
}

function parseThaiNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const normalized = raw.replace(/[,\s฿บาท]/g, '').trim();
  if (!normalized || normalized === '-') return 0;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : 0;
}

function mapStatusFromText(rawStatus: string | undefined, extensionInfo: string): FacultyProjectStatus {
  const text = (rawStatus || '').trim().toLowerCase();
  if (text.includes('ปิดโครงการแล้ว') || text.includes('เสร็จสิ้น') || text.includes('closed')) {
    return 'closed';
  }
  if (text.includes('เสนอปิด') || text.includes('รอปิด') || text.includes('closing')) {
    return 'closing_submitted';
  }
  if (text.includes('ขยาย') || text.includes('extended') || extensionInfo.trim().length > 0) {
    return 'extended';
  }
  return 'ongoing';
}

export function parseCommArtsSheetCsv(csvText: string): {
  records: FacultyGrantDraft[];
  detectedHeaderRows: number;
} {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return { records: [], detectedHeaderRows: 0 };
  }

  // Locate header row starting with ลำดับ and ประเภทของแหล่งทุน
  let dataStartIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const col0 = (rows[i][0] || '').trim();
    const col1 = (rows[i][1] || '').trim();
    if (col0 === 'ลำดับ' || col1.includes('ประเภทของแหล่งทุน')) {
      // Skip the main column header row + the subheader row (เลขที่, วันที่, งวดที่ 1..5...)
      dataStartIdx = i + 2;
      break;
    }
  }

  // Fallback if standard 9-row template is present
  if (dataStartIdx === 0 && rows.length >= 9 && (rows[0][0] || '').includes('หน่วยงาน')) {
    dataStartIdx = 9;
  }

  const records: FacultyGrantDraft[] = [];
  let seqCounter = 1;

  for (let i = dataStartIdx; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length === 0) continue;

    // Skip empty separator rows or summary rows
    const joined = r.join('').trim();
    if (!joined) continue;

    const projectTitle = (r[9] || '').trim();
    const principalInvestigator = (r[10] || '').trim();
    const fundingSourceName = (r[8] || '').trim();

    if (!projectTitle && !principalInvestigator && !fundingSourceName) {
      continue;
    }

    const seqRaw = parseInt((r[0] || '').replace(/[^\d]/g, ''), 10);
    const seqNo = Number.isFinite(seqRaw) && seqRaw > 0 ? seqRaw : seqCounter;
    seqCounter = Math.max(seqCounter + 1, seqNo + 1);

    const inst1 = parseThaiNumber(r[17]);
    const inst2 = parseThaiNumber(r[18]);
    const inst3 = parseThaiNumber(r[19]);
    const inst4 = parseThaiNumber(r[20]);
    const inst5 = parseThaiNumber(r[21]);
    const parsedTotal = parseThaiNumber(r[22]);
    const totalBudgetIncome = parsedTotal > 0 ? parsedTotal : inst1 + inst2 + inst3 + inst4 + inst5;

    const actualRevenue = parseThaiNumber(r[25]);
    const actualExpense = parseThaiNumber(r[26]);
    const parsedSurplus = parseThaiNumber(r[27]);
    const netSurplus = (r[27] || '').trim() ? parsedSurplus : actualRevenue - actualExpense;

    const extensionInfo = (r[15] || '').trim();
    const rawStatusNote = (r[32] || '').trim();

    records.push({
      seqNo,
      fundingType: (r[1] || FUNDING_TYPE_OPTIONS[0]).slice(0, 120),
      contractNumber: (r[2] || '').slice(0, 80),
      contractDate: (r[3] || '').slice(0, 40),
      powerOfAttorneyNumber: (r[4] || '').slice(0, 80),
      boardApprovalMeetingNo: (r[5] || '').slice(0, 60),
      boardApprovalDate: (r[6] || '').slice(0, 40),
      announcementCode: (r[7] || '').slice(0, 80),
      fundingSourceName: (fundingSourceName || 'ไม่ระบุแหล่งทุน').slice(0, 200),
      projectTitle: (projectTitle || 'โครงการวิจัยไม่ระบุชื่อ').slice(0, 300),
      principalInvestigator: (principalInvestigator || 'ไม่ระบุหัวหน้าโครงการ').slice(0, 160),
      projectBankAccount: (r[11] || '').slice(0, 80),
      projectDuration: (r[12] || '').slice(0, 80),
      startDate: (r[13] || '').slice(0, 40),
      endDate: (r[14] || '').slice(0, 40),
      extensionInfo: extensionInfo.slice(0, 120),
      disbursementEndDate: (r[16] || '').slice(0, 40),
      installment1: inst1,
      installment2: inst2,
      installment3: inst3,
      installment4: inst4,
      installment5: inst5,
      totalBudgetIncome,
      cuErpCostCenter: (r[23] || '').slice(0, 80),
      cuErpVendorCode: (r[24] || '').slice(0, 80),
      actualRevenue,
      actualExpense,
      netSurplus,
      interestAmount: parseThaiNumber(r[28]),
      institutionalOverhead: parseThaiNumber(r[29]),
      utilityFee: parseThaiNumber(r[30]),
      specialInstallmentK: parseThaiNumber(r[31]),
      projectStatus: mapStatusFromText(rawStatusNote, extensionInfo),
      projectStatusNote: rawStatusNote.slice(0, 300),
      publishedOutputs: (r[33] || '').slice(0, 600),
    });
  }

  return {
    records,
    detectedHeaderRows: dataStartIdx,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const STATUS_EXPORT_LABEL: Record<FacultyProjectStatus, string> = {
  ongoing: 'อยู่ระหว่างดำเนินการ',
  extended: 'ขอขยายระยะเวลาโครงการ',
  closing_submitted: 'อยู่ระหว่างเสนอปิดโครงการ',
  closed: 'ปิดโครงการแล้ว',
};

export function exportCommArtsCsv(records: FacultyGrantRecord[]): string {
  const headerLines = [
    'หน่วยงาน: คณะนิเทศศาสตร์ จุฬาลงกรณ์มหาวิทยาลัย,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    'ผู้จัดทำ: ฝ่ายวิจัย วิรัชกิจ และบริการวิชาการ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    'ทะเบียนคุมโครงการวิจัย ปีงบประมาณ 2570,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    'วัตถุประสงค์,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    '1. เพื่อจัดเก็บโครงการวิจัยที่ได้รับจากแหล่งทุนภายนอก,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    '2. เพื่อจัดเก็บการปิดโครงการเสนอมหาวิทยาลัย ตามข้อบังคับจุฬาลงกรณ์มหาวิทยาลัยว่าด้วยการบริหารโครงการวิจัย 2559,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
    'โครงการและงบประมาณ,,,,,,,,,,,,,,,,,,,,,,,ข้อมูลระบบ CU-eRP,,รายการรับจ่ายจริง,,,,,,,สถานะโครงการ,ผลงานที่เผยแพร่',
    'ลำดับ,ประเภทของแหล่งทุน,สัญญา,,หนังสือมอบอำนาจ,เสนออนุมัติผ่านคณะกรรมการบริหารคณะนิเทศศาสตร์,,รหัสประกาศโครงการ,ชื่อแหล่งทุน,ชื่อโครงการ,ชื่อหัวหน้าโครงการ,บัญชีเงินฝากโครงการ,ระยะเวลาโครงการ,วันเริ่มต้น,วันสิ้นสุด,ขอขยาย,วันสิ้นสุดระยะเวลาการเบิกจ่าย,วงเงินงบประมาณ,,,,,,ศูนย์ต้นทุน,รหัสเจ้าหนี้โครงการ,จำนวนเงินรับจ่ายจริง,,,, สถานะการจ่ายค่าอุดหนุนและค่าสาธารณูปโภค ,,,,',
    ',,เลขที่,วันที่,เลขที่,ครั้งที่,วันที่,,,,,,,,,,,งวดที่ 1,งวดที่ 2,งวดที่ 3,งวดที่ 4,งวดที่ 5, รวมรายรับ ,,, รายรับ , รายจ่าย , รายได้เหนือรายจ่าย , ดอกเบี้ย , ค่าอุดหนุนสถาบัน , ค่าสาธารณูปโภค , งวดพิเศษ ก. ,,',
  ];

  const dataLines = records.map((rec) => {
    const cells: (string | number)[] = [
      rec.seqNo,
      rec.fundingType,
      rec.contractNumber,
      rec.contractDate,
      rec.powerOfAttorneyNumber,
      rec.boardApprovalMeetingNo,
      rec.boardApprovalDate,
      rec.announcementCode,
      rec.fundingSourceName,
      rec.projectTitle,
      rec.principalInvestigator,
      rec.projectBankAccount,
      rec.projectDuration,
      rec.startDate,
      rec.endDate,
      rec.extensionInfo,
      rec.disbursementEndDate,
      rec.installment1,
      rec.installment2,
      rec.installment3,
      rec.installment4,
      rec.installment5,
      rec.totalBudgetIncome,
      rec.cuErpCostCenter,
      rec.cuErpVendorCode,
      rec.actualRevenue,
      rec.actualExpense,
      rec.netSurplus,
      rec.interestAmount,
      rec.institutionalOverhead,
      rec.utilityFee,
      rec.specialInstallmentK,
      rec.projectStatusNote || STATUS_EXPORT_LABEL[rec.projectStatus],
      rec.publishedOutputs,
    ];
    return cells.map(escapeCsvCell).join(',');
  });

  return '\uFEFF' + [...headerLines, ...dataLines].join('\r\n');
}
