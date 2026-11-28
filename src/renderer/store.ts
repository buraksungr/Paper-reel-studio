import { create } from 'zustand'
import type {
  AppSettings,
  CrosswordProjectContent,
  QuizProjectContent,
  RenderProgressEvent,
  SettingsPatch,
  TemplateId
} from '@shared/types'
import { DEFAULT_SETTINGS, SAMPLE_CROSSWORD, SAMPLE_QUIZ } from '@shared/demo'
import { prepareCrossword } from '@shared/puzzle'

export interface RenderUiState {
  active: boolean
  percent: number
  phase: string | null
  message: string
  outputPath: string | null
  error: string | null
}

export interface SynthUiState {
  status: 'idle' | 'working' | 'done' | 'error'
  message: string
}

interface StudioState {
  loaded: boolean
  settings: AppSettings
  template: TemplateId
  quiz: QuizProjectContent
  crossword: CrosswordProjectContent
  safeZone: boolean
  settingsOpen: boolean
  generating: boolean
  generateError: string | null
  synth: SynthUiState
  render: RenderUiState
  outputDir: string | null
  toast: string | null

  init: () => Promise<void>
  setTemplate: (t: TemplateId) => void
  patchSettings: (patch: SettingsPatch) => void
  setQuiz: (q: QuizProjectContent) => void
  setCrossword: (c: CrosswordProjectContent) => void
  setSafeZone: (v: boolean) => void
  setSettingsOpen: (v: boolean) => void
  setOutputDir: (dir: string | null) => void
  notify: (msg: string | null) => void
  generate: (topic: string, count: number) => Promise<void>
  synthesize: () => Promise<void>
  applyProgress: (ev: RenderProgressEvent) => void
  startExport: () => Promise<void>
  cancelExport: () => Promise<void>
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export const useStudio = create<StudioState>((set, get) => ({
  loaded: false,
  settings: clone(DEFAULT_SETTINGS),
  template: 'quiz',
  quiz: { ...clone(SAMPLE_QUIZ), audio: {} },
  crossword: { ...clone(SAMPLE_CROSSWORD), audio: {} },
  safeZone: true,
  settingsOpen: false,
  generating: false,
  generateError: null,
  synth: { status: 'idle', message: '' },
  render: { active: false, percent: 0, phase: null, message: '', outputPath: null, error: null },
  outputDir: null,
  toast: null,

  init: async () => {
    try {
      const s = await window.studio.settings.get()
      const dir = s.lastExportDir ?? null
      set({ settings: s, loaded: true, outputDir: dir })
    } catch {
      set({ loaded: true })
    }
    window.studio.render.onProgress((ev) => get().applyProgress(ev))
  },

  setTemplate: (t) => set({ template: t }),

  patchSettings: (patch) => {
    const next = {
      ...get().settings,
      ...patch,
      theme: { ...get().settings.theme, ...(patch.theme ?? {}) },
      voice: { ...get().settings.voice, ...(patch.voice ?? {}) },
      render: { ...get().settings.render, ...(patch.render ?? {}) }
    }
    set({ settings: next })
    window.studio.settings.patch(patch).catch(() => undefined)
  },

  setQuiz: (quiz) => set({ quiz }),
  setCrossword: (crossword) => set({ crossword }),
  setSafeZone: (safeZone) => set({ safeZone }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setOutputDir: (outputDir) => set({ outputDir }),
  notify: (toast) => set({ toast }),

  generate: async (topic, count) => {
    const { template, settings } = get()
    set({ generating: true, generateError: null })
    try {
      const res = await window.studio.content.generate({
        template,
        topic,
        count,
        language: 'tr'
      })
      if (!res.ok || !res.content) {
        set({ generating: false, generateError: res.error ?? 'İçerik üretilemedi.' })
        return
      }
      if (template === 'quiz') {
        set({ quiz: { ...(res.content as QuizProjectContent), audio: {} }, generating: false })
      } else {
        set({ crossword: { ...(res.content as CrosswordProjectContent), audio: {} }, generating: false })
      }
      set({ toast: 'İçerik üretildi ve editöre dolduruldu.' })
      if (settings.voice.enabled) {
        await get().synthesize()
      }
    } catch (err) {
      set({ generating: false, generateError: err instanceof Error ? err.message : String(err) })
    }
  },

  synthesize: async () => {
    const { template, quiz, crossword, settings } = get()
    const items: Array<{ key: string; kind: 'question' | 'answer'; text: string }> = []
    if (template === 'quiz') {
      quiz.questions.forEach((q, i) => {
        const key = `q${i + 1}`
        items.push({ key, kind: 'question', text: q.question })
        const correct = q.options.find((o) => o.correct)
        items.push({
          key,
          kind: 'answer',
          text: `Doğru cevap: ${correct?.text ?? ''}.${q.explanation ? ` ${q.explanation}` : ''}`
        })
      })
    } else {
      const prepared = prepareCrossword(crossword)
      prepared.clues.forEach((c, i) => {
        const key = `c${i + 1}`
        items.push({ key, kind: 'question', text: c.clue })
        items.push({ key, kind: 'answer', text: `Cevap: ${c.answer}.` })
      })
    }
    const readable = items.filter((it) => it.text.trim().length > 0)
    if (readable.length === 0) return
    set({ synth: { status: 'working', message: `Seslendirme üretiliyor (0/${readable.length})…` } })
    try {
      const pack = await window.studio.audio.synthPack({
        engine: settings.voice.engine,
        voice: settings.voice.engine === 'gemini' ? settings.voice.geminiVoice : settings.voice.edgeVoice,
        rate: settings.voice.rate,
        volume: settings.voice.volume,
        apiKey: settings.apiKey || undefined,
        model: settings.geminiModel,
        items: readable
      })
      const map: Record<string, { kind: 'question' | 'answer'; file: string; durationSeconds: number }> = {}
      for (const f of pack.files) {
        if (f.file) map[f.key] = { kind: f.kind, file: f.file, durationSeconds: f.durationSeconds }
      }
      if (template === 'quiz') {
        set({ quiz: { ...get().quiz, audio: map } })
      } else {
        set({ crossword: { ...get().crossword, audio: map } })
      }
      const made = pack.files.filter((f) => f.file).length
      set({
        synth: {
          status: pack.ok ? 'done' : 'error',
          message: pack.ok
            ? `${made} ses dosyası üretildi.${pack.warnings.length ? ` Uyarı: ${pack.warnings[0]}` : ''}`
            : pack.warnings.join(' | ') || 'Ses üretilemedi.'
        }
      })
    } catch (err) {
      set({ synth: { status: 'error', message: err instanceof Error ? err.message : String(err) } })
    }
  },

  applyProgress: (ev) => {
    set({
      render: {
        active: ev.phase !== 'done' && ev.phase !== 'error',
        percent: ev.percent,
        phase: ev.phase,
        message: ev.message,
        outputPath: ev.outputPath ?? null,
        error: ev.error ?? null
      }
    })
  },

  startExport: async () => {
    const { template, quiz, crossword, settings, outputDir } = get()
    set({
      render: { active: true, percent: 0, phase: 'preparing', message: 'Hazırlanıyor…', outputPath: null, error: null }
    })
    const content = template === 'quiz' ? clone(quiz) : clone(crossword)
    const res = await window.studio.render.start({
      template,
      content,
      theme: settings.theme,
      render: settings.render,
      voice: settings.voice,
      outputDir: outputDir ?? undefined
    })
    if (!res.ok) {
      set({
        render: {
          active: false,
          percent: 100,
          phase: 'error',
          message: res.error ?? 'Render başarısız.',
          outputPath: null,
          error: res.error ?? null
        }
      })
    }
  },

  cancelExport: async () => {
    await window.studio.render.cancel()
  }
}))
