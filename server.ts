import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  DISCOVERABLE_SYNC_GRANTS,
  FUNDING_AGENCIES,
  INITIAL_GRANTS_CATALOG,
} from './src/data/grantsCatalog.ts';
import type {
  GrantProgram,
  ProposalAnalysisInput,
  ProposalAnalysisResult,
} from './src/types/grant.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// In-memory agency feed catalog hydrated from authoritative grant sources
let syncedGrantIds = new Set<string>();
let lastFeedSyncAt = '2026-12-14T06:45:00Z';

function getAllGrants(): GrantProgram[] {
  const extra = DISCOVERABLE_SYNC_GRANTS.filter((g) => syncedGrantIds.has(g.id));
  return [...extra, ...INITIAL_GRANTS_CATALOG];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/grants', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const agency = typeof req.query.agency === 'string' ? req.query.agency.trim() : '';
  const domain = typeof req.query.domain === 'string' ? req.query.domain.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

  let grants = getAllGrants();

  if (agency && agency !== 'ALL') {
    grants = grants.filter((g) => g.agencyCode === agency);
  }
  if (domain && domain !== 'ALL') {
    grants = grants.filter(
      (g) => g.category === domain || g.keywords.includes(domain),
    );
  }
  if (status && status !== 'ALL') {
    grants = grants.filter((g) => g.status === status);
  }
  if (q) {
    grants = grants.filter((g) => {
      const haystack = [
        g.titleTh,
        g.titleEn,
        g.programCode,
        g.agencyShortTh,
        g.agencyFullTh,
        g.category,
        g.summary,
        ...g.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  const agencies = FUNDING_AGENCIES.map((agencyItem) => ({
    ...agencyItem,
    lastSyncedAt: lastFeedSyncAt,
    activeCallsCount: getAllGrants().filter((g) => g.agencyCode === agencyItem.code).length,
  }));

  res.json({
    grants,
    agencies,
    lastSyncedAt: lastFeedSyncAt,
    totalCount: grants.length,
  });
});

app.post('/api/grants/sync', (req, res) => {
  const interests: string[] = Array.isArray(req.body?.interests)
    ? req.body.interests.filter((x: unknown): x is string => typeof x === 'string')
    : [];
  const preferredAgencies: string[] = Array.isArray(req.body?.preferredAgencies)
    ? req.body.preferredAgencies.filter((x: unknown): x is string => typeof x === 'string')
    : [];

  const newlyAdded: GrantProgram[] = [];
  for (const candidate of DISCOVERABLE_SYNC_GRANTS) {
    if (!syncedGrantIds.has(candidate.id)) {
      syncedGrantIds.add(candidate.id);
      newlyAdded.push(candidate);
    }
  }

  lastFeedSyncAt = new Date().toISOString();
  const allGrants = getAllGrants();

  // Compute personalized matches across synced or top matching grants
  const scoredMatches = allGrants
    .map((grant) => {
      const matchedKeywords = grant.keywords.filter((kw) => interests.includes(kw));
      const agencyBoost = preferredAgencies.includes(grant.agencyCode) ? 15 : 0;
      const baseScore =
        interests.length > 0
          ? Math.min(100, Math.round((matchedKeywords.length / Math.max(1, Math.min(3, interests.length))) * 80 + agencyBoost))
          : agencyBoost > 0
            ? 75
            : 60;

      return {
        grant,
        matchScore: matchedKeywords.length > 0 ? Math.max(72, baseScore) : baseScore,
        matchedKeywords,
      };
    })
    .filter((entry) => entry.matchedKeywords.length > 0 || preferredAgencies.includes(entry.grant.agencyCode))
    .sort((a, b) => b.matchScore - a.matchScore);

  res.json({
    syncedAt: lastFeedSyncAt,
    newlyDiscoveredGrants: newlyAdded,
    recommendedMatches: scoredMatches.slice(0, 5),
    totalGrants: allGrants.length,
  });
});

app.post('/api/analyze-proposal', async (req, res) => {
  try {
    const body = req.body as Partial<ProposalAnalysisInput>;
    if (!body || !body.grantId || !body.proposalTitle || !body.abstractText) {
      res.status(400).json({
        error: 'กรุณาระบุทุนเป้าหมาย ชื่อโครงการ และบทคัดย่อข้อเสนอโครงการให้ครบถ้วน',
      });
      return;
    }

    const grant = getAllGrants().find((g) => g.id === body.grantId);
    if (!grant) {
      res.status(404).json({ error: 'ไม่พบข้อมูลทุนวิจัยที่เลือกในฐานข้อมูล' });
      return;
    }

    const ai = getGeminiClient();

    const prompt = `คุณคือผู้เชี่ยวชาญประเมินข้อเสนอโครงการวิจัยและนวัตกรรมระดับประเทศ (Peer Reviewer) ของหน่วยงาน ${grant.agencyFullTh} (${grant.agencyShortTh})
จงวิเคราะห์ความสอดคล้องของข้อเสนอโครงการต่อไปนี้เทียบกับหลักเกณฑ์และเกณฑ์ให้คะแนนของทุนอย่างละเอียด ตรงไปตรงมา และสร้างสรรค์เป็นภาษาไทย

=== ข้อมูลทุนเป้าหมาย ===
รหัสทุน: ${grant.programCode}
ชื่อทุน: ${grant.titleTh} (${grant.titleEn})
หน่วยงาน: ${grant.agencyFullTh}
กรอบงบประมาณ: ${grant.budgetDisplayThb} (${grant.fundingRate})
ระยะเวลาสูงสุด: ${grant.durationMonths} เดือน
ระดับ TRL เป้าหมาย: ${grant.trlRange}
สาระสำคัญของทุน: ${grant.summary}
หลักเกณฑ์และเงื่อนไขบังคับ:
${grant.eligibilityRules.map((r, i) => `${i + 1}. ${r}`).join('\n')}
ผู้มีสิทธิ์ขอรับทุน: ${grant.applicantTypes.join(', ')}
เกณฑ์การประเมินและค่าน้ำหนัก:
${grant.evaluationRubric.map((c) => `- ${c.name} (${c.weightPercent}%): ${c.description}`).join('\n')}

=== ข้อเสนอโครงการของนักวิจัย ===
ชื่อโครงการ: ${body.proposalTitle}
สาขา/ขอบเขตวิจัย: ${body.researchDomain || 'ไม่ระบุ'}
ระดับ TRL ปัจจุบัน: ${body.trlLevel || 'ไม่ระบุ'}
ประเภทผู้ยื่นขอทุน: ${body.applicantType || 'ไม่ระบุ'}
งบประมาณที่เสนอขอ: ${Number(body.requestedBudget || 0).toLocaleString('th-TH')} บาท
ระยะเวลาดำเนินการที่เสนอ: ${body.durationMonths || 12} เดือน
บทคัดย่อ / วัตถุประสงค์:
${body.abstractText}
ระเบียบวิธีวิจัยและผลผลิตที่คาดหวัง:
${body.methodologyAndOutput || 'ไม่ระบุเพิ่มเติม'}

คำสั่ง:
1. ประเมินคะแนนความสอดคล้องรวม (0-100) จากเกณฑ์จริงของทุน
2. ตรวจสอบเงื่อนไขบังคับทีละข้อ (pass / warning / fail) เช่น งบประมาณเกินเพดานหรือไม่ TRL ตรงช่วงหรือไม่ ประเภทผู้ยื่นตรงหรือไม่ ความร่วมมือเอกชน/ผู้ใช้ประโยชน์ครบหรือไม่
3. ให้คะแนนย่อยตามเกณฑ์ประเมินของทุน (criteriaBreakdown) ให้ครบทุกหัวข้อ
4. สรุปจุดแข็ง (strengths), จุดเสี่ยง/สิ่งที่ขาด (gapsAndRisks), และคำแนะนำเชิงปฏิบัติที่ปรับแก้ได้จริงก่อนยื่น (actionableRecommendations)`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You are an expert Thai research grant reviewer. Respond strictly in valid JSON matching the requested schema, using clear professional Thai.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallMatchScore: {
              type: Type.NUMBER,
              description: 'Overall alignment score from 0 to 100.',
            },
            readinessVerdict: {
              type: Type.STRING,
              description:
                'Short Thai verdict such as เหมาะสมมาก พร้อมยื่นขอทุน, สอดคล้องปานกลาง ควรปรับแก้บางส่วน, or ความสอดคล้องต่ำ ควรปรับขอบเขต',
            },
            summaryFeedback: {
              type: Type.STRING,
              description: 'Executive summary in Thai (2-3 sentences).',
            },
            criteriaBreakdown: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  criterionName: { type: Type.STRING },
                  weightPercent: { type: Type.NUMBER },
                  score: { type: Type.NUMBER },
                  assessment: { type: Type.STRING },
                },
              },
            },
            eligibilityChecks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  rule: { type: Type.STRING },
                  status: { type: Type.STRING, enum: ['pass', 'warning', 'fail'] },
                  note: { type: Type.STRING },
                },
              },
            },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            gapsAndRisks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            actionableRecommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            suggestedKeywords: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'overallMatchScore',
            'readinessVerdict',
            'summaryFeedback',
            'criteriaBreakdown',
            'eligibilityChecks',
            'strengths',
            'gapsAndRisks',
            'actionableRecommendations',
            'suggestedKeywords',
          ],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'ระบบวิเคราะห์ไม่สามารถสร้างผลลัพธ์ได้ กรุณาลองใหม่อีกครั้ง' });
      return;
    }

    const parsed = JSON.parse(rawText) as ProposalAnalysisResult;
    res.json({
      grant: {
        id: grant.id,
        programCode: grant.programCode,
        titleTh: grant.titleTh,
        agencyCode: grant.agencyCode,
        agencyShortTh: grant.agencyShortTh,
      },
      analysis: parsed,
    });
  } catch (error) {
    console.error('Proposal analysis error:', error);
    const message =
      error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการวิเคราะห์ข้อเสนอโครงการ';
    res.status(500).json({ error: message });
  }
});

app.post('/api/commarts-sheet/fetch-csv', async (req, res) => {
  try {
    const rawUrl = typeof req.body?.sheetUrl === 'string' ? req.body.sheetUrl.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'กรุณาระบุลิงก์ Google Sheets หรือ Published CSV URL' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'รูปแบบ URL ไม่ถูกต้อง' });
      return;
    }

    if (
      parsedUrl.protocol !== 'https:' ||
      (parsedUrl.hostname !== 'docs.google.com' &&
        parsedUrl.hostname !== 'spreadsheets.google.com')
    ) {
      res.status(400).json({
        error: 'อนุญาตเฉพาะลิงก์จาก Google Sheets (https://docs.google.com/spreadsheets/...) เท่านั้น',
      });
      return;
    }

    // Normalize standard Google Sheet edit/view links into CSV export URL when possible
    let fetchTarget = parsedUrl.toString();
    const sheetMatch = fetchTarget.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (sheetMatch && !fetchTarget.includes('output=csv') && !fetchTarget.includes('format=csv')) {
      const sheetId = sheetMatch[1];
      const gidMatch = fetchTarget.match(/[?#&]gid=(\d+)/);
      const gid = gidMatch ? gidMatch[1] : '0';
      fetchTarget = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const response = await fetch(fetchTarget, {
      signal: controller.signal,
      headers: { Accept: 'text/csv,text/plain;q=0.9' },
    });
    clearTimeout(timeout);

    if (!response.ok) {
      res.status(400).json({
        error:
          'ไม่สามารถดึงข้อมูลจาก Google Sheet ได้ กรุณาตรวจสอบว่าไฟล์ตั้งค่าแชร์แบบ "ทุกคนที่มีลิงก์ดูได้" หรือเผยแพร่เป็น CSV (Publish to web -> CSV)',
      });
      return;
    }

    const csvText = await response.text();
    if (csvText.trim().startsWith('<!DOCTYPE') || csvText.trim().startsWith('<html')) {
      res.status(400).json({
        error:
          'Google Sheet ยังไม่ได้เปิดสิทธิ์สาธารณะสำหรับอ่านแบบ CSV กรุณาเลือก File > Share > Publish to web เป็นรูปแบบ CSV หรือดาวน์โหลดเป็นไฟล์ .csv เพื่อนำเข้า',
      });
      return;
    }

    res.json({ csvText, resolvedUrl: fetchTarget });
  } catch (error) {
    console.error('Google Sheet fetch error:', error);
    res.status(500).json({
      error: 'ไม่สามารถเชื่อมต่อกับ Google Sheet ได้ในขณะนี้ กรุณานำเข้าด้วยไฟล์ .csv แทน',
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist'));

  if (isProd) {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`GrantScope server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
