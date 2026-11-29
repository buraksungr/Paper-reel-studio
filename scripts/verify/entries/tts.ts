export {
  edgeVoiceFor,
  isEdgeVoiceName,
  isBusyTtsError,
  withTtsRetry,
  isValidAudioClip,
  pcmToWav,
  wavDurationSeconds
} from '../../../src/main/services/ttsCore'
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
export {
  DEFAULT_SETTINGS,
  GEMINI_TTS_MODELS,
  GEMINI_TEXT_MODEL_CHAIN,
  DEFAULT_GEMINI_MODEL,
  GEMINI_CONTENT_MODELS
} from '../../../src/shared/demo'
