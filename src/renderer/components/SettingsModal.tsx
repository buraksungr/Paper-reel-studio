import React, { useState } from 'react'
import { GEMINI_CONTENT_MODELS } from '@shared/demo'
import { useStudio } from '../store'

export const SettingsModal: React.FC = () => {
  const { settings, settingsOpen, setSettingsOpen, patchSettings, notify } = useStudio()
  const [key, setKey] = useState(settings.apiKey ?? '')
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<string | null>(null)

  if (!settingsOpen) return null

  const save = () => {
    patchSettings({ apiKey: key.trim() })
    notify('Ayarlar kaydedildi. API anahtarı işletim sistemi anahtarlığında şifreli saklanır.')
    setSettingsOpen(false)
  }

  return (
    <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Ayarlar</h2>
        <p className="hint" style={{ marginTop: 0 }}>
          Google AI Studio (Gemini) API anahtarınız içerik üretimi ve Gemini TTS için kullanılır. Anahtar olmadan
          uygulama örnek içerikle ve ücretsiz edge-tts seslendirmesiyle çalışır.
        </p>
        <label className="label" htmlFor="apikey">
          Google AI Studio API Key
        </label>
        <input
          id="apikey"
          type="password"
          value={key}
          placeholder="AIza…"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setKey(e.target.value)}
        />
        <div className="row" style={{ marginTop: 8 }}>
          <button
            className="btn small"
            disabled={testing || !key.trim()}
            onClick={async () => {
              setTesting(true)
              setTestResult(null)
              const res = await window.studio.settings.testKey(key.trim())
              setTestResult(res.ok ? '✓ Anahtar geçerli.' : `✗ ${res.error ?? 'Bilinmeyen hata'}`)
              setTesting(false)
            }}
          >
            {testing ? 'Test…' : 'Anahtarı Test Et'}
          </button>
          <button
            className="btn small"
            onClick={() => window.studio.system.openExternal('https://aistudio.google.com/app/apikey')}
          >
            Anahtar Al →
          </button>
        </div>
        {testResult ? <div className={testResult.startsWith('✓') ? 'ok-line' : 'err'}>{testResult}</div> : null}

        <label className="label">İçerik Üretim Modeli</label>
        <select value={settings.geminiModel} onChange={(e) => patchSettings({ geminiModel: e.target.value })}>
          {GEMINI_CONTENT_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>

        <div className="row" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={() => setSettingsOpen(false)}>
            Kapat
          </button>
          <button className="btn primary" onClick={save}>
            Kaydet
          </button>
        </div>
      </div>
    </div>
  )
}
