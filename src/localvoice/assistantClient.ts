import { resolveLocalizedText, t } from '../i18n/translations';
import type { CountryCode, HerbalKnowledgeRecord, Language } from '../api/types';
import {
  EDUCATIONAL_PACKS,
  type EducationalPack,
  type LocalVoiceTopic,
} from './knowledgeData';
import {
  HERBAL_REPOSITORY_SEED,
  type HerbalReferenceRecord,
} from './knowledgeData';

export interface LocalVoiceFarmContext {
  farmName: string;
  location: string;
  houseCount: number;
  liveBirds: number;
  recordedMortality: number;
}

export interface LocalVoiceMediaContext {
  fileName: string;
  mediaType: 'image' | 'video';
  cvAvailable: boolean;
  birdCountDetected: number | null;
  confidencePercent: number | null;
  sampleFrames: number;
  modelVersion: string;
  statusMessage: string;
}

export interface LocalVoiceQueryResult {
  answer: string;
  mode: 'online-ai-backend' | 'offline-reference-retrieval';
  matchedPacks: EducationalPack[];
  matchedHerbs: HerbalReferenceRecord[];
  disclaimer: string;
  urgentVetWarning: string | null;
  spokenSummary: string;
  timestampIso: string;
}

const AI_API_BASE = (import.meta.env.VITE_FLOCKORA_AI_API_URL as string | undefined)?.trim() || '';

const URGENT_SYMPTOM_KEYWORDS = [
  'blood', 'bloody', 'newcastle', 'oruhuga', 'dying', 'dead', 'okufa',
  'mortality', 'paralys', 'twisted', 'gasp', 'gasping', 'swollen eyes',
  'coccidiosis', 'sudden death', 'cough', 'sneeze', 'okukolola',
];

const LOCALIZED_URGENT_WARNING: Partial<Record<Language, string>> = {
  en: 'Urgent clinical sign mentioned: Isolate affected birds immediately, check water/feed hygiene, and contact a qualified veterinarian for proper diagnosis.',
  lg: 'Akabonero ak’obulwadde obukambwe kalabiddwa: Yawula enkoko ezirwadde amangu, kebera obuyonjo bw’amazzi n’emmere, era oyite omusawo w’ebisolo.',
  nyn: 'Akamanyiso k’endwara y’amaani kareebirwe: Taanisa enkoko ezirwaire ahonaaho, shwijuma obuyonjo bw’amaizi n’emere, kandi oyete omushaho w’amatungo.',
  ttj: 'Akamanyiso k’endwara y’amaani karorwirwe: Taanisa enkoko ezirwaire ahonaho, kebera obuyonjo bw’amaizi n’ebyokulya, kandi oyete omusawo w’ebisoro.',
  sw: 'Dalili hatari imetajwa: Tenga kuku walioathirika mara moja, kagua usafi wa maji na chakula, na wasiliana na daktari wa mifugo haraka.',
};

const LOCALIZED_NO_MATCH_FALLBACK: Partial<Record<Language, string>> = {
  en: 'Based on FLOCKORA verified local guides, maintain dry litter, clean drinkers daily, follow vaccination schedules, and escalate abnormal mortality or respiratory distress early.',
  lg: 'Okusinziira ku ndagiriro za FLOCKORA: kuuma olubimbi nga lukalu, yoza ebikozesebwa mu kunywa buli lunaku, gonderera okugema, era tegeeza omusawo singa olaba obubenje.',
  nyn: 'Kurugiirira omu ndagiiriro za FLOCKORA: biika oburiri bwomire, ozye eby’okunywera buri izooba, kurata okugema, kandi omanyise omushaho waareeba oburemeezi.',
  ttj: 'Kurugiirira omu ndagiiriro za FLOCKORA: biika oburiri bwomere, ozye eby’okunywera buli kiro, hondera okugema, kandi omanyise omusawo waabona okufa okutali kwa buliijo.',
  sw: 'Kwa mujibu wa mwongozo wa FLOCKORA: weka matandiko makavu, safisha vyombo vya maji kila siku, fuata chanjo, na wasiliana na daktari ukiona dalili zisizo za kawaida.',
};

function convertNetworkHerbsToReferences(records?: HerbalKnowledgeRecord[]): HerbalReferenceRecord[] {
  if (!records || records.length === 0) {
    return HERBAL_REPOSITORY_SEED.filter(
      (item) => item.reviewStatus === 'approved_for_educational_publication',
    );
  }
  return records
    .filter((rec) => rec.reviewStatus === 'approved_for_educational_publication')
    .map((rec) => ({
      id: rec.id,
      commonName: rec.commonName,
      scientificName: rec.scientificName,
      localNames: rec.localNames,
      plantPartsUsed: rec.plantPartsUsed,
      traditionalReportedUses: rec.traditionalReportedUses,
      availableResearch: rec.availableResearch,
      evidenceLimitations: rec.evidenceLimitations,
      safetyInformation: rec.safetyInformation,
      veterinaryGuidance: rec.veterinaryGuidance,
      references: rec.references,
      contributor: rec.contributorName,
      reviewStatus: rec.reviewStatus,
      keywords: rec.keywords,
    }));
}

function buildMediaExplanationText(
  media: LocalVoiceMediaContext,
  language: Language,
): string {
  const mediaLabel = media.mediaType === 'video' ? 'video' : 'photo';
  const hasCount = media.cvAvailable && media.birdCountDetected !== null;
  const count = media.birdCountDetected ?? 0;
  const conf = media.confidencePercent ?? 0;
  const frameInfo =
    media.mediaType === 'video' && media.sampleFrames > 1
      ? ` across ${media.sampleFrames} sampled frames`
      : '';

  if (language === 'lg') {
    return hasCount
      ? `Okukebera ${media.mediaType === 'video' ? 'vidiyo' : 'ekifaananyi'} "${media.fileName}": Kompyuta (${media.modelVersion}) erabye enkoko ~${count} (${conf}% okwesiga${frameInfo}). Kino kikebera obungi n’entambula kwokka; okuzuula obulwadde mu bujjuvu kwetaaga omusawo w’ebisolo oba modeli ya ModelArts.`
      : `Ekifaananyi/vidiyo "${media.fileName}" kiyungiddwa ku kubuuza kwo (${media.statusMessage}). Tegeeza obubonero bw’enkoko (okukolola, olubuto, oba okutereera) oba webuuze ku musawo w’ebisolo.`;
  }
  if (language === 'nyn' || language === 'ttj') {
    return hasCount
      ? `Okushwijuma "${media.fileName}": Kompyuta (${media.modelVersion}) yaareeba enkoko ~${count} (${conf}% okwikiriza${frameInfo}). Eki nikishwijuma emibaro n’okugyenda kusha; okukyebera endwara nikyetaaga omushaho w’amatungo.`
      : `"${media.fileName}" kyaheerezibwa hamwe n’ekibuuzo kyawe (${media.statusMessage}). Shoboorora obumanyiso bw’enkoko ninga obuuze omushaho w’amatungo.`;
  }
  return hasCount
    ? `Uploaded ${mediaLabel} "${media.fileName}" inspected with ${media.modelVersion}: detected ${count} bird(s)${frameInfo} at ~${conf}% average confidence. Visual bird counting and flock crowding can be reviewed here, while clinical pathology diagnosis still requires a qualified veterinarian or trained ModelArts pathology model.`
    : `Uploaded ${mediaLabel} "${media.fileName}" attached (${media.statusMessage}). Share observable flock signs such as posture, droppings, sneezing, or feed intake so LocalVoice can match verified care guides or escalate to a veterinarian.`;
}

function buildFarmContextText(
  farm: LocalVoiceFarmContext,
  language: Language,
): string {
  if (language === 'lg') {
    return `Ebyafaayo by’ekifo kyo (${farm.farmName}, ${farm.location}): Amayumba ${farm.houseCount}, enkoko eziriwo ${farm.liveBirds}, okufa okuwandiikiddwa ${farm.recordedMortality}.`;
  }
  if (language === 'nyn' || language === 'ttj') {
    return `Eby’omu faamu yaawe (${farm.farmName}, ${farm.location}): Amaju ${farm.houseCount}, enkoko eziriho ${farm.liveBirds}, okufa okuhandikirwe ${farm.recordedMortality}.`;
  }
  return `Authorized farm context (${farm.farmName}, ${farm.location}): ${farm.houseCount} house(s), ${farm.liveBirds} live birds, ${farm.recordedMortality} recorded flock mortality.`;
}

export async function askLocalVoice(params: {
  question: string;
  topic?: LocalVoiceTopic | 'all';
  language: Language;
  country: CountryCode;
  offlineMode: boolean;
  farmContext?: LocalVoiceFarmContext | null;
  mediaContext?: LocalVoiceMediaContext | null;
  networkHerbs?: HerbalKnowledgeRecord[];
}): Promise<LocalVoiceQueryResult> {
  const {
    question,
    topic = 'all',
    language,
    country,
    offlineMode,
    farmContext,
    mediaContext,
    networkHerbs,
  } = params;
  const trimmed = question.trim();
  const normalized = trimmed.toLowerCase();
  const timestampIso = new Date().toISOString();

  const approvedHerbs = convertNetworkHerbsToReferences(networkHerbs);

  const matchedPacks = EDUCATIONAL_PACKS.filter((pack) => {
    const topicMatch = topic === 'all' || pack.topic === topic;
    const textMatch =
      !normalized ||
      pack.keywords.some((kw) => normalized.includes(kw)) ||
      pack.topic.replace('_', ' ').includes(normalized);
    return topicMatch && (normalized ? textMatch || topic !== 'all' : true);
  }).slice(0, 3);

  const matchedHerbs = approvedHerbs.filter(
    (herb) =>
      !normalized ||
      herb.keywords.some((kw) => normalized.includes(kw)) ||
      normalized.includes('herb') ||
      normalized.includes('eddagala') ||
      normalized.includes('omubazi') ||
      normalized.includes('aloe') ||
      normalized.includes('kigaji') ||
      normalized.includes('moringa'),
  );

  const hasUrgentSymptom = URGENT_SYMPTOM_KEYWORDS.some((kw) => normalized.includes(kw));
  const urgentVetWarning = hasUrgentSymptom
    ? (LOCALIZED_URGENT_WARNING[language] ?? LOCALIZED_URGENT_WARNING.en ?? null)
    : null;

  const packSummary = matchedPacks
    .map((pack) => {
      const title = resolveLocalizedText(language, pack.titles).text;
      const summary = resolveLocalizedText(language, pack.summaries).text;
      return `• ${title}: ${summary}`;
    })
    .join('\n');

  const herbSummary =
    matchedHerbs.length > 0
      ? matchedHerbs
          .slice(0, 2)
          .map((herb) => {
            const local = resolveLocalizedText(language, herb.localNames).text;
            const use = resolveLocalizedText(language, herb.traditionalReportedUses).text;
            const safety = resolveLocalizedText(language, herb.safetyInformation).text;
            return `• ${herb.commonName} (${local} — ${herb.scientificName}): ${use} Safety: ${safety}`;
          })
          .join('\n')
      : '';

  const mediaLine = mediaContext ? buildMediaExplanationText(mediaContext, language) : '';
  const farmLine = farmContext ? buildFarmContextText(farmContext, language) : '';

  const localFallbackParts = [
    farmLine,
    mediaLine,
    packSummary || (!mediaLine ? (LOCALIZED_NO_MATCH_FALLBACK[language] ?? LOCALIZED_NO_MATCH_FALLBACK.en ?? '') : ''),
    herbSummary,
    urgentVetWarning ?? '',
  ].filter(Boolean);

  if (offlineMode || !AI_API_BASE) {
    const answerText = localFallbackParts.join('\n\n');
    const modeNote = !offlineMode && !AI_API_BASE
      ? ' (Live AI backend endpoint not configured; serving verified offline reference retrieval with no fabricated AI response.)'
      : '';
    const firstPackText = matchedPacks[0]
      ? resolveLocalizedText(language, matchedPacks[0].summaries).text
      : (LOCALIZED_NO_MATCH_FALLBACK[language] ?? LOCALIZED_NO_MATCH_FALLBACK.en ?? '');
    const spokenSummary = [mediaLine, firstPackText, urgentVetWarning ?? '']
      .filter(Boolean)
      .join(' ');
    return {
      answer: `${answerText}${modeNote}`,
      mode: 'offline-reference-retrieval',
      matchedPacks,
      matchedHerbs: matchedHerbs.slice(0, 3),
      disclaimer: t(language, 'vetDisclaimer'),
      urgentVetWarning,
      spokenSummary,
      timestampIso,
    };
  }

  try {
    const res = await fetch(`${AI_API_BASE.replace(/\/$/, '')}/api/v1/localvoice/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: trimmed,
        topic,
        language,
        country,
        farmContext: farmContext ?? null,
        mediaContext: mediaContext ?? null,
      }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = (await res.json()) as { answer?: string; disclaimer?: string };
    const answer = payload.answer ?? localFallbackParts.join('\n\n');
    return {
      answer,
      mode: 'online-ai-backend',
      matchedPacks,
      matchedHerbs: matchedHerbs.slice(0, 3),
      disclaimer: payload.disclaimer ?? t(language, 'vetDisclaimer'),
      urgentVetWarning,
      spokenSummary: answer.slice(0, 420),
      timestampIso,
    };
  } catch {
    return {
      answer: `${localFallbackParts.join('\n\n')} (Online AI backend unreachable; fell back to verified offline reference retrieval with no fabricated AI response.)`,
      mode: 'offline-reference-retrieval',
      matchedPacks,
      matchedHerbs: matchedHerbs.slice(0, 3),
      disclaimer: t(language, 'vetDisclaimer'),
      urgentVetWarning,
      spokenSummary: localFallbackParts.join(' ').slice(0, 420),
      timestampIso,
    };
  }
}
