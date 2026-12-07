export * from '../../../src/shared/timeline'
// v1.5.5: KAVRAM ŞERİDİ (concept line) + karar mührü sesleri
export * from '../../../src/shared/concept'
export { sanitizeRender } from '../../../src/shared/safe'
export * from '../../../src/shared/demo'
export * from '../../../src/shared/normalize'
export * from '../../../src/shared/puzzle'
export * from '../../../src/shared/i18n'
export * from '../../../src/shared/quizCta'
export * from '../../../src/shared/passaparola'
export * from '../../../src/shared/version'
export * from '../../../src/shared/ttsText'
export { difficultyLabel } from '../../../src/shared/i18n'
export * from '../../../src/shared/sfx'
export * from '../../../src/shared/duelBalance'
export * from '../../../src/shared/duelValidation'
export * from '../../../src/shared/passaparolaParts'
export { SAFE_ZONE as SZ, VIDEO as VID } from '../../../src/shared/theme'
export * from '../../../src/shared/providers'
export * from '../../../src/shared/contentHistory'
export * from '../../../src/shared/variety'
export * from '../../../src/shared/regenMerge'
export * from '../../../src/shared/contentItems'
export * from '../../../src/shared/contentPipeline'
export * from '../../../src/shared/leakCheck'
export * from '../../../src/shared/importBuilder'
export * from '../../../src/shared/parts'
export * from '../../../src/shared/clueEffects'
export * from '../../../src/shared/templateMeta'
export * from '../../../src/shared/numberWords'
export * from '../../../src/shared/random'
// v1.6.0 BÖLÜM 2 (2.1): sabit kutu + otomatik punto matematiği (saf TS, Remotion yok)
export * from '../../../src/video/helpers'
export * from '../../../src/shared/flags'
export * from '../../../src/shared/flagSpeech'
export * from '../../../src/shared/proverbs'
export * from '../../../src/shared/anagram'
export * from '../../../src/shared/matching'
export * from '../../../src/shared/script'
// v1.5.4: Ülkeyi Bil — olgu tablosu + ipucu motoru (ad çakışması olmasın diye açık liste)
export {
  COUNTRY_FACTS,
  COUNTRY_FACTS_COUNT,
  FACTS_LICENSE_SHORT,
  FACTS_POPULATION_YEAR,
  FACTS_RETRIEVED,
  factsFor,
  populationTr,
  populationEn,
  areaTr,
  areaEn,
  neighboursTr,
  neighboursEn,
  callingCodeText,
  colorListTr,
  colorListEn,
  roundSignificant,
  groupTr,
  groupEn
} from '../../../src/shared/countryFacts'
export {
  COUNTRY_CLUE_MIN,
  countryTimingWarning,
  COUNTRY_CLUE_MAX,
  COUNTRY_CLUE_DEFAULT,
  COUNTRY_CLUE_MIN_SECONDS,
  CLUE_TYPES_BY_DIFFICULTY,
  clampCountryClues,
  clueTypesFor,
  countryCluesFor,
  countryClueSpeechText,
  countryClueLines,
  countryClueStampFrames,
  countryClueStamps,
  countryClueStampWindow,
  countryClueWindowSeconds,
  // v1.6.0 (2.2): tempo modeli + tekrar denetimi (Ülkeyi Bil / Harita Tanı)
  countryClueGapSeconds,
  countryIntroFrames,
  countryQuestionPhases,
  countryClueGapActualSeconds,
  clueValueKey,
  isDuplicateClue,
  COUNTRY_CLUE_GAP_MIN_SECONDS,
  COUNTRY_CLUE_GAP_MAX_SECONDS,
  COUNTRY_CLUE_GAP_SECONDS,
  COUNTRY_CLUE_TAIL_SECONDS,
  COUNTRY_QUESTION_MAX_SECONDS,
  COUNTRY_COUNTDOWN_MIN_SECONDS,
  COUNTRY_INTRO_MAX_SECONDS,
  COUNTRY_FIRST_CLUE_MAX_DELAY_SECONDS,
  COUNTRY_INTRO_CONCEPT_HOLD_SECONDS,
  CLUE_DUPLICATE_TYPE_PAIRS,
  clueLeaks,
  spellNumberTr,
  spellNumberEn,
  spellCallingCodeTr,
  spellCallingCodeEn,
  spellTld,
  FALLBACK_CLUE_TYPES
} from '../../../src/shared/countryClues'
// v1.6.0: ÜÇ YENİ ŞABLON — üretici/doğrulayıcı modüller + harita siluetleri
export * from '../../../src/shared/sequence'
export * from '../../../src/shared/mapGame'
export {
  MAP_SILHOUETTE_BOX,
  mapShapeCodes,
  hasMapShape,
  mapShapeFor,
  decodeMapPath,
  mapShapeRings,
  mapShapeSvgPath,
  mapShapeCoverage,
  mapPlayableCodes
} from '../../../src/shared/mapShapes'
export { MAP_SOURCE_VERSION, MAP_SOURCE_RETRIEVED, MAP_BOX, MAP_SHAPES } from '../../../src/shared/mapShapesData'
export * from '../../../src/shared/falseOne'
export { FALSE_ONE_SEEDS } from '../../../src/shared/falseOneData'
export { voiceItemsFor, mixedVoiceKeysFor } from '../../../src/renderer/store'
