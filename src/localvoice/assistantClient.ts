import type { CountryCode, HerbalKnowledgeRecord, Language } from '../api/types';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { resolveLocalizedText, t } from '../i18n/translations';
import {
  EDUCATIONAL_PACKS,
  type EducationalPack,
  type LocalVoiceTopic,
} from './knowledgeData';

export interface LocalVoiceQueryResult {
  mode: 'online-ai-backend' | 'offline-reference-retrieval';
  answerText: string;
  matchedPacks: EducationalPack[];
  matchedHerbs: HerbalKnowledgeRecord[];
  disclaimer: string;
  statusNote: string;
}

const AI_API_BASE = (import.meta.env.VITE_AI_API_URL as string | undefined)?.replace(/\/+$/, '') || '';

export async function askLocalVoice(params: {
  question: string;
  topic: LocalVoiceTopic;
  language: Language;
  country: CountryCode;
  offlineMode: boolean;
  herbalRecords?: HerbalKnowledgeRecord[];
}): Promise<LocalVoiceQueryResult> {
  const query = params.question.trim().toLowerCase();
  const terms = query.split(/\s+/).filter((w) => w.length >= 3);

  const matchedPacks = EDUCATIONAL_PACKS.filter(
    (pack) =>
      pack.topic === params.topic
      || terms.some((term) => pack.keywords.some((kw) => kw.includes(term) || term.includes(kw))),
  ).slice(0, 3);

  const sourceHerbs = params.herbalRecords ?? SEED_HERBAL_NETWORK.records;
  const approvedHerbs = sourceHerbs.filter(
    (herb) => herb.reviewStatus === 'approved_for_educational_publication',
  );
  const matchedHerbs = approvedHerbs.filter((herb) =>
    terms.some(
      (term) =>
        herb.commonName.toLowerCase().includes(term)
        || herb.scientificName.toLowerCase().includes(term)
        || herb.keywords.some((kw) => kw.includes(term)),
    ),
  );

  const disclaimer = t(params.language, 'vetDisclaimer');

  if (!params.offlineMode && AI_API_BASE) {
    try {
      const response = await fetch(`${AI_API_BASE}/api/v1/localvoice/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: params.question,
          topic: params.topic,
          language: params.language,
          country: params.country,
        }),
      });
      if (response.ok) {
        const payload = (await response.json()) as { answer: string };
        return {
          mode: 'online-ai-backend',
          answerText: payload.answer,
          matchedPacks,
          matchedHerbs,
          disclaimer,
          statusNote: 'Answered via secure backend AI service (online).',
        };
      }
    } catch {
      // Fall through cleanly to offline grounded retrieval without fabricating AI output
    }
  }

  const primaryPack = matchedPacks[0] ?? EDUCATIONAL_PACKS[0]!;
  const resolvedTitle = resolveLocalizedText(params.language, primaryPack.titles);
  const resolvedSummary = resolveLocalizedText(params.language, primaryPack.summaries);
  const resolvedGuidance = resolveLocalizedText(params.language, primaryPack.guidance);

  const herbSnippet =
    matchedHerbs.length > 0
      ? `\n\n${t(params.language, 'herbalGuidanceHeading')}: ${matchedHerbs
          .map((h) => `${h.commonName} (${h.scientificName}) — ${resolveLocalizedText(params.language, h.traditionalReportedUses).text}`)
          .join(' | ')}`
      : '';

  return {
    mode: 'offline-reference-retrieval',
    answerText: `${resolvedTitle.text}\n${resolvedSummary.text}\n${resolvedGuidance.text}${herbSnippet}`,
    matchedPacks,
    matchedHerbs,
    disclaimer,
    statusNote: params.offlineMode
      ? 'Offline mode active — retrieved from locally stored educational packs and reviewed herbal records.'
      : 'Online AI backend not connected — displaying grounded offline educational & reviewed herbal references only (no fabricated AI response).',
  };
}
