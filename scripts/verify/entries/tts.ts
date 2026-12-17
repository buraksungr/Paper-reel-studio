export {
  edgeVoiceFor,
  isEdgeVoiceName,
  isBusyTtsError,
  withTtsRetry,
  isValidAudioClip,
  isSilentWav,
  wavLevelStats,
  MIN_CLIP_SECONDS,
  pcmToWav,
  wavDurationSeconds,
  geminiTts,
  GeminiTtsError,
  ttsModelChain,
  voiceConfigShapes,
  geminiAudioToWav,
  parseL16Rate,
  isWavBuffer,
  localKeyPoolPort,
  toAttemptInfo,
  TTS_KEY_BACKOFF_MS,
  ttsRequestBody,
  geminiLanguageCode
} from '../../../src/main/services/ttsCore'
export { ttsCacheKey, ttsCacheGet, ttsCachePut } from '../../../src/main/services/ttsCache'
export { sanitizeTtsText, ttsContents, prepareSpeechText, PRONUNCIATION_TR, PRONUNCIATION_SYLLABLES_TR, ENABLE_TR_SHORT_ANSWER_SYLLABIFICATION, TTS_PRONUNCIATION_VERSION } from '../../../src/shared/ttsText'
export {
  parseApiKeys,
  maskApiKey,
  isGeminiKeyShape,
  classifyGeminiError,
  reasonLabel,
  isKeyLevelReason,
  cooldownMsFor,
  statusForReason,
  createKeyPool,
  syncKeyPool,
  usableKeys,
  acquireKey,
  peekKey,
  reportKey,
  keyPoolSnapshot,
  describeKeyAttempt
} from '../../../src/shared/apiKeys'
export {
  ensureSfx,
  runSynthPack,
  isRateLimitedTtsError,
  synthPacingMs,
  SYNTH_PACING_MS,
  SYNTH_PACING_JITTER_MS,
  SYNTH_BACKOFF_MS,
  SYNTH_THROTTLE_STEPS,
  SYNTH_ROTATE_PACING_MS
} from '../../../src/main/services/audio'
export {
  EDGE_VOICE_FEMALE,
  EDGE_VOICE_MALE,
  EDGE_VOICE_FEMALE_EN,
  EDGE_VOICE_MALE_EN,
  defaultEdgeVoice,
  edgeVoicesFor,
  voiceMatchesLanguage
} from '../../../src/shared/voices'
export { synthesizeVoice } from '../../../src/main/services/tts'
export { providerLocalDayKey, emptyProviderRuntime, normalizeProviderRuntime, loadProviderRuntime, saveProviderRuntime } from '../../../src/main/services/providerRuntimeStore'
export { createContentSlotId, createContentSlotIds, rotateContentSlot } from '../../../src/shared/audioProjectIdentity'
export { classifyProviderHttp, retryAfterMsFrom, providerCooldownMs, ProviderError } from '../../../src/main/services/providerHttp'
export {
  syncPoolFromSettings,
  acquirePoolKey,
  peekPoolKey,
  reportPoolKey,
  poolSnapshot,
  resetKeyPool,
  keyCount
} from '../../../src/main/services/keyPool'
export {
  DEFAULT_SETTINGS,
  GEMINI_TTS_MODELS,
  GEMINI_TEXT_MODEL_CHAIN,
  DEFAULT_GEMINI_MODEL,
  GEMINI_CONTENT_MODELS,
  isGeminiTtsModel
} from '../../../src/shared/demo'
