import { describe, expect, it } from 'vitest';
import type { Language } from '../api/types';
import { getLanguagesForCountry, resolveLocalizedText, t, translations, type TranslationKey } from './translations';
import { getApprovedHerbalReferences, HERBAL_REPOSITORY_SEED, LOCALVOICE_TOPICS } from '../localvoice/knowledgeData';

describe('Centralized LocalVoice translations and herbal filtering', () => {
  it('provides explicit non-empty translations across en, lg, nyn, and ttj for all keys', () => {
    const languages: Language[] = ['en', 'lg', 'nyn', 'ttj'];
    const keys = Object.keys(translations.en) as TranslationKey[];

    for (const lang of languages) {
      for (const key of keys) {
        const val = t(lang, key);
        expect(val.trim().length).toBeGreaterThan(0);
        expect(val.startsWith('[Missing')).toBe(false);
      }
    }
  });

  it('never silently displays English when a runtime non-English translation is missing', () => {
    const resolved = resolveLocalizedText('ttj', {
      en: 'Only English provided',
    });
    expect(resolved.missingTranslation).toBe(true);
    expect(resolved.text).toContain('[Missing Rutooro translation');
    expect(resolved.text).toContain('Only English provided');
  });

  it('maps country selection to all languages in that country and covers all 11 LocalVoice topics', () => {
    expect(getLanguagesForCountry('UG')).toEqual(['en', 'lg', 'nyn', 'ttj', 'ach', 'xog', 'sw']);
    expect(getLanguagesForCountry('KE')).toEqual(['en', 'sw', 'ki']);
    expect(getLanguagesForCountry('RW')).toEqual(['rw', 'en', 'fr', 'sw']);
    expect(LOCALVOICE_TOPICS).toHaveLength(11);
  });

  it('excludes unapproved herbal submissions from LocalVoice retrieval', () => {
    const approved = getApprovedHerbalReferences();
    expect(approved.length).toBeGreaterThanOrEqual(2);
    expect(approved.every((item) => item.reviewStatus === 'approved_for_educational_publication')).toBe(true);
    expect(HERBAL_REPOSITORY_SEED.some((item) => item.reviewStatus === 'awaiting_review')).toBe(true);
    expect(approved.some((item) => item.id === 'herb-unapproved-sample')).toBe(false);
  });
});
