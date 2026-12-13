import { runBrowserVisionInference } from '../api/browserVision';
import type { HerbalKnowledgeRecord, Language } from '../api/types';
import { LANGUAGE_METADATA, resolveLocalizedText } from '../i18n/translations';

export interface HerbalRecommendationMatch {
  record: HerbalKnowledgeRecord;
  localName: string;
  traditionalSummary: string;
  scientificSummary: string;
  evidenceLimitations: string;
  safetyNote: string;
  vetGuidance: string;
  matchReason: string;
}

export interface BirdImageInspection {
  fileName: string;
  birdCountDetected: number | null;
  confidencePercent: number | null;
  visualNote: string;
}

export interface HerbalAssistantResponse {
  language: Language;
  languageLabel: string;
  urgentVetWarning: string | null;
  imageInspection: BirdImageInspection | null;
  matches: HerbalRecommendationMatch[];
  generalDisclaimer: string;
  spokenScript: string;
}

const MULTILINGUAL_SYMPTOM_TAGS: Array<{
  patterns: string[];
  herbKeyword: string;
  reason: string;
}> = [
  {
    patterns: [
      'stress', 'water', 'drink', 'kunywa', 'amazzi', 'amaizi', 'kigaji', 'rukaka',
      'aloe', 'immunity', 'gut', 'lubuto', 'omunda', 'diarr', 'droppings', 'heat',
    ],
    herbKeyword: 'aloe',
    reason: 'Matched hydration, gut-flora, or general flock stress indicators against approved botanical records.',
  },
  {
    patterns: [
      'feed', 'nutrition', 'emmere', 'ebyokulya', 'weak', 'weight', 'growth',
      'protein', 'moringa', 'chick', 'obwana', 'appetite', 'egg', 'shell', 'layer',
    ],
    herbKeyword: 'moringa',
    reason: 'Matched supplementary nutrition, appetite, or leaf-protein indicators against approved botanical records.',
  },
];

const URGENT_RED_FLAGS = [
  'blood', 'bloody', 'newcastle', 'oruhuga', 'mortality', 'dying', 'dead',
  'okufa', 'twisted', 'paralys', 'gasp', 'severe', 'swollen eyes', 'coccidiosis',
];

const LOCALIZED_URGENT_NOTICE: Partial<Record<Language, string>> = {
  en: 'Urgent clinical sign detected: Consult a qualified veterinarian immediately. Herbal references are educational support only and do not diagnose or cure acute disease or Newcastle / coccidiosis.',
  lg: 'Akabonero ak’obulwadde obukambwe kalabiddwa: Kebeza enkoko zo omusawo w’ebisolo amangu ddala. Eddagala ly’ebimera liyamba buyambi; teriwonya Newcastle oba coccidiosis.',
  nyn: 'Akamanyiso k’endwara y’amaani kareebirwe: Buuza omushaho w’amatungo ahonaaho. Eby’emibazi y’ebimera n’okuhabura kusha; tibirikutamba Newcastle ninga coccidiosis.',
  ttj: 'Akamanyiso k’endwara y’amaani karorwirwe: Buuza omusawo w’ebisoro ahonaho. Eby’emibazi y’ebimera n’obukonyezi bwonka; tibirukutamba Newcastle oba coccidiosis.',
  sw: 'Dalili hatari imebainika: Wasiliana na daktari wa mifugo haraka. Mimea ni kwa elimu na lishe saidizi pekee na haitibu ugonjwa mkali wa kuku.',
};

const LOCALIZED_DISCLAIMER: Partial<Record<Language, string>> = {
  en: 'Only reviewer-approved educational herbal records are shown. Traditional reported uses are strictly separated from scientific evidence, and no unverified dosages or cure claims are generated.',
  lg: 'Ebimera ebyakkirizibwa abanoonyereza byokka bye biragibwa. Enkozesa ey’obuwangwa eyawulibwa okuva ku bujulizi bwa ssaayansi, era tewali kipimo kya ddagala ekitegekeddwa nga tekiyise mu musawo.',
  nyn: 'Ebimera ebiikiriziibwe abacondozi bonka nibyo birikworekwa. Enkozesa eya kare eyaanisibwa n’obushwijumi bwa sayansi, kandi tiharikuhabwa kipimo ky’omubazi kitahamibwe.',
  ttj: 'Ebimera ebiikiriziibwe abacwera amakuru bonka nibyo birukwolekwa. Enkozesa eya kara eyaanisibwa n’obujulizi bwa sayansi, kandi tiharukuhabwa kipimo ky’omubazi kitahamibwe.',
};

export async function inspectUploadedBirdPhoto(file: File): Promise<BirdImageInspection> {
  try {
    const cvRes = await runBrowserVisionInference({ mode: 'flock_vision', file });
    const count = cvRes.detectedCount ?? 0;
    const conf = cvRes.averageConfidence !== null ? Math.round(cvRes.averageConfidence * 100) : null;
    return {
      fileName: file.name,
      birdCountDetected: cvRes.available ? cvRes.detectedCount : null,
      confidencePercent: conf,
      visualNote:
        cvRes.available && count > 0
          ? `Browser COCO-SSD verified ${count} bird(s) in "${file.name}" (${conf ?? 0}% avg confidence). Clinical pathology model weights (Huawei ModelArts) remain awaiting installation, so image context is paired safely with your symptom notes and veterinary escalation rules.`
          : `Image "${file.name}" attached for botanical consultation context. Trained ModelArts poultry pathology diagnosis weights are awaiting installation; review visual signs with a qualified veterinarian.`,
    };
  } catch {
    return {
      fileName: file.name,
      birdCountDetected: null,
      confidencePercent: null,
      visualNote: `Image "${file.name}" preview attached cleanly. Clinical lesion classification requires veterinary inspection.`,
    };
  }
}

export function recommendHerbsForCondition(params: {
  query: string;
  language: Language;
  records: HerbalKnowledgeRecord[];
  imageInspection?: BirdImageInspection | null;
}): HerbalAssistantResponse {
  const { query, language, records, imageInspection = null } = params;
  const approvedRecords = records.filter(
    (r) => r.reviewStatus === 'approved_for_educational_publication',
  );
  const normalized = query.trim().toLowerCase();

  const hasUrgentRedFlag = URGENT_RED_FLAGS.some((flag) => normalized.includes(flag));
  const urgentVetWarning = hasUrgentRedFlag
    ? (LOCALIZED_URGENT_NOTICE[language] ?? LOCALIZED_URGENT_NOTICE.en!)
    : null;

  const matchedIds = new Set<string>();
  const reasonById = new Map<string, string>();

  // 1. Direct keyword matches on approved records (including local language names)
  for (const rec of approvedRecords) {
    const localNamesText = Object.values(rec.localNames).join(' ').toLowerCase();
    const haystack = `${rec.commonName} ${rec.scientificName} ${localNamesText} ${rec.keywords.join(' ')}`.toLowerCase();
    const words = normalized.split(/[\s,.;!?]+/).filter((w) => w.length >= 3);
    if (words.some((w) => haystack.includes(w))) {
      matchedIds.add(rec.id);
      reasonById.set(
        rec.id,
        'Matched approved record botanical keywords and local names for your active language.',
      );
    }
  }

  // 2. Symptom / nutrition / stress tags across local languages
  for (const rule of MULTILINGUAL_SYMPTOM_TAGS) {
    if (rule.patterns.some((p) => normalized.includes(p))) {
      for (const rec of approvedRecords) {
        const text = `${rec.commonName} ${rec.scientificName} ${rec.keywords.join(' ')}`.toLowerCase();
        if (text.includes(rule.herbKeyword)) {
          matchedIds.add(rec.id);
          if (!reasonById.has(rec.id)) {
            reasonById.set(rec.id, rule.reason);
          }
        }
      }
    }
  }

  // 3. If user uploaded an image or typed general poultry question with no specific token match,
  // present verified approved educational botanical references rather than inventing unverified herbs.
  if (matchedIds.size === 0 && (normalized.length > 0 || imageInspection)) {
    for (const rec of approvedRecords.slice(0, 2)) {
      matchedIds.add(rec.id);
      reasonById.set(
        rec.id,
        imageInspection
          ? 'Showing approved supportive educational herbs while clinical image diagnosis awaits veterinary inspection.'
          : 'General approved educational herbal references from the verified library.',
      );
    }
  }

  const matches: HerbalRecommendationMatch[] = approvedRecords
    .filter((rec) => matchedIds.has(rec.id))
    .map((rec) => {
      const localName = rec.localNames[language] ?? rec.localNames.en ?? rec.commonName;
      return {
        record: rec,
        localName,
        traditionalSummary: resolveLocalizedText(language, rec.traditionalReportedUses).text,
        scientificSummary: resolveLocalizedText(language, rec.availableResearch).text,
        evidenceLimitations: resolveLocalizedText(language, rec.evidenceLimitations).text,
        safetyNote: resolveLocalizedText(language, rec.safetyInformation).text,
        vetGuidance: resolveLocalizedText(language, rec.veterinaryGuidance).text,
        matchReason: reasonById.get(rec.id) ?? 'Approved educational botanical record.',
      };
    });

  const generalDisclaimer = LOCALIZED_DISCLAIMER[language] ?? LOCALIZED_DISCLAIMER.en!;
  const langMeta = LANGUAGE_METADATA[language];

  const spokenParts: string[] = [];
  if (urgentVetWarning) spokenParts.push(urgentVetWarning);
  if (matches.length > 0) {
    matches.forEach((m) => {
      spokenParts.push(
        `${m.localName} (${m.record.scientificName}). ${m.traditionalSummary} ${m.safetyNote} ${m.vetGuidance}`,
      );
    });
  } else {
    spokenParts.push(generalDisclaimer);
  }

  return {
    language,
    languageLabel: `${langMeta.label} (${langMeta.nativeName})`,
    urgentVetWarning,
    imageInspection,
    matches,
    generalDisclaimer,
    spokenScript: spokenParts.join(' '),
  };
}
