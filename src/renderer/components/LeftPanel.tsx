import React, { useState } from 'react'
import { BACKGROUND_PRESETS } from '@shared/theme'
import { EDGE_VOICES, GEMINI_VOICES } from '@shared/demo'
import type { TemplateId } from '@shared/types'
import { useStudio } from '../store'

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v)

const TEMPLATES: Array<{ id: TemplateId; name: string; desc: string; glyph: React.ReactNode }> = [
  {
    id: 'quiz',
    name: 'Çoktan Seçmeli',
    desc: 'Soru, sıralı şıklar, geri sayım, yeşil doğru cevap.',
    glyph: (
      <>
        <i style={{ left: 6, top: 6, width: 52, height: 8 }} />
        <i style={{ left: 6, top: 18, width: 52, height: 6 }} />
        <i style={{ left: 6, top: 27, width: 52, height: 6 }} />
        <i style={{ left: 44, top: 4, width: 10, height: 10, borderRadius: '50%', background: '#22C55E', border: 0 }} className="badge" />
      </>
    )
  },
  {
    id: 'crossword',
    name: 'Kare Bulmaca',
    desc: 'Numaralı ızgara, ipuçları, harfler tek tek.',
    glyph: (
      <>
        <i style={{ left: 8, top: 6, width: 12, height: 12 }} />
        <i style={{ left: 20, top: 6, width: 12, height: 12 }} />
        <i style={{ left: 32, top: 6, width: 12, height: 12 }} />
        <i style={{ left: 20, top: 18, width: 12, height: 12 }} />
        <i style={{ left: 20, top: 30, width: 12, height: 6, background: '#22C55E' }} />
        <i style={{ left: 48, top: 8, width: 9, height: 9, borderRadius: '50%', background: '#E6392E', border: 0 }} className="badge" />
      </>
    )
  },
  {
    id: 'duel',
    name: 'İkili Düello',
    desc: 'İki kart, VS rozeti, değerler açılır.',
    glyph: (
      <>
        <i style={{ left: 8, top: 8, width: 20, height: 24 }} />
        <i style={{ left: 36, top: 8, width: 20, height: 24, background: '#22C55E' }} />
        <i style={{ left: 27, top: 15, width: 10, height: 10, borderRadius: '50%', background: '#E6392E', border: 0 }} className="badge" />
      </>
    )
  },
  {
    id: 'order',
    name: 'Kronolojik Sıra',
    desc: '4 şerit karışık gelir, doğru sıraya akar.',
    glyph: (
      <>
        <i style={{ left: 8, top: 6, width: 48, height: 6 }} />
        <i style={{ left: 8, top: 15, width: 48, height: 6 }} />
        <i style={{ left: 8, top: 24, width: 48, height: 6, background: '#22C55E' }} />
        <i style={{ left: 8, top: 33, width: 48, height: 6 }} />
      </>
    )
  },
  {
    id: 'shell',
    name: 'Bardakta Top',
    desc: '3 kademeli karıştırma, finalde açılış.',
    glyph: (
      <>
        <i style={{ left: 8, top: 14, width: 13, height: 16, borderRadius: '4px 4px 2px 2px' }} />
        <i style={{ left: 25, top: 14, width: 13, height: 16, borderRadius: '4px 4px 2px 2px' }} />
        <i style={{ left: 42, top: 14, width: 13, height: 16, borderRadius: '4px 4px 2px 2px' }} />
        <i style={{ left: 27, top: 32, width: 9, height: 9, borderRadius: '50%', background: '#E6392E', border: 0 }} className="badge" />
      </>
    )
  },
  {
    id: 'clue',
    name: 'Gazete Kupürü',
    desc: 'Fotoğraf efekti, ipucu, isim açılışı.',
    glyph: (
      <>
        <i style={{ left: 10, top: 5, width: 44, height: 26, background: 'repeating-linear-gradient(-45deg,#ddd 0 3px,#fff 3px 6px)' }} />
        <i style={{ left: 18, top: 33, width: 28, height: 6, background: '#22C55E' }} />
      </>
    )
  }
]

export const LeftPanel: React.FC = () => {
  const { template, setTemplate, settings, patchSettings, themeMode, setThemeMode } = useStudio()
  const [hexDraft, setHexDraft] = useState(settings.theme.background)
  const [keyDraft, setKeyDraft] = useState<string | null>(null)
  const [testMsg, setTestMsg] = useState<string | null>(null)

  const voice = settings.voice

  return (
    <div className="col">
      <div className="card">
        <h2>Şablonlar</h2>
        <div className="tpl-grid">
          {TEMPLATES.map((t) => (
            <button key={t.id} className={`tpl ${template === t.id ? 'active' : ''}`} onClick={() => setTemplate(t.id)}>
              <span className="glyph">{t.glyph}</span>
              <span className="name">{t.name}</span>
              <span className="desc">{t.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Video Arka Planı</h2>
        <div className="swatches">
          {BACKGROUND_PRESETS.map((p) => (
            <button
              key={p.value}
              title={p.name}
              className={`swatch ${settings.theme.background.toLowerCase() === p.value.toLowerCase() ? 'active' : ''}`}
              style={{ background: p.value }}
              onClick={() => {
                patchSettings({ theme: { background: p.value } })
                setHexDraft(p.value)
              }}
            />
          ))}
          <input
            type="color"
            title="Özel renk"
            value={isHex(settings.theme.background) ? settings.theme.background : '#F5F3E8'}
            onChange={(e) => {
              patchSettings({ theme: { background: e.target.value.toUpperCase() } })
              setHexDraft(e.target.value.toUpperCase())
            }}
          />
          <input
            className="hex-input"
            type="text"
            value={hexDraft}
            spellCheck={false}
            onChange={(e) => {
              const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`
              setHexDraft(v)
              if (isHex(v)) patchSettings({ theme: { background: v.toUpperCase() } })
            }}
          />
        </div>
        <p className="hint">Tema dili sabittir; videoda değiştirebileceğiniz tek görsel değişken arka plan rengidir.</p>
      </div>

      <div className="card">
        <h2>Ayarlar</h2>

        <label className="label">Görünüm</label>
        <div className="segmented">
          <button className={themeMode === 'light' ? 'on' : ''} onClick={() => setThemeMode('light')}>
            ☀ Açık
          </button>
          <button className={themeMode === 'dark' ? 'on' : ''} onClick={() => setThemeMode('dark')}>
            ☾ Koyu
          </button>
        </div>

        <label className="label">Google AI Studio API Key</label>
        <input
          type="password"
          placeholder="AIza…"
          autoComplete="off"
          spellCheck={false}
          value={keyDraft ?? settings.apiKey}
          onChange={(e) => {
            setKeyDraft(e.target.value)
            setTestMsg(null)
          }}
        />
        <div className="row" style={{ marginTop: 8 }}>
          <button
            className="btn small primary"
            disabled={keyDraft === null}
            onClick={() => {
              patchSettings({ apiKey: (keyDraft ?? '').trim() })
              setKeyDraft(null)
              setTestMsg('✓ Anahtar kaydedildi (işletim sistemi anahtarlığında şifreli).')
            }}
          >
            Kaydet
          </button>
          <button
            className="btn small"
            disabled={!((keyDraft ?? settings.apiKey) || '').trim()}
            onClick={async () => {
              const res = await window.studio.settings.testKey((keyDraft ?? settings.apiKey).trim())
              setTestMsg(res.ok ? '✓ Anahtar geçerli.' : `✗ ${res.error ?? 'Hata'}`)
            }}
          >
            Test Et
          </button>
          <button className="btn small" onClick={() => window.studio.system.openExternal('https://aistudio.google.com/app/apikey')}>
            Anahtar Al
          </button>
        </div>
        {testMsg ? <div className={testMsg.startsWith('✓') ? 'ok-line' : 'err'}>{testMsg}</div> : null}

        <label className="label">Seslendirme Motoru</label>
        <select value={voice.engine} onChange={(e) => patchSettings({ voice: { engine: e.target.value as 'gemini' | 'edge' } })}>
          <option value="edge">Ücretsiz edge-tts</option>
          <option value="gemini">Gemini TTS (AI Studio)</option>
        </select>

        <label className="label">Ses</label>
        <select
          value={voice.engine === 'gemini' ? voice.geminiVoice : voice.edgeVoice}
          onChange={(e) =>
            patchSettings(voice.engine === 'gemini' ? { voice: { geminiVoice: e.target.value } } : { voice: { edgeVoice: e.target.value } })
          }
        >
          {(voice.engine === 'gemini' ? GEMINI_VOICES : EDGE_VOICES).map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>

        <label className="label">Efekt & Ses Seviyeleri</label>
        <div className="range-row">
          <span style={{ width: 74, fontSize: 11.5, color: 'var(--muted)' }}>Seslendirme</span>
          <input type="range" min={0.4} max={1.3} step={0.05} value={voice.volume} onChange={(e) => patchSettings({ voice: { volume: Number(e.target.value) } })} />
          <span className="val">%{Math.round(voice.volume * 100)}</span>
        </div>
        <div className="range-row">
          <span style={{ width: 74, fontSize: 11.5, color: 'var(--muted)' }}>SFX</span>
          <input
            type="range"
            min={0}
            max={1.2}
            step={0.05}
            value={voice.sfxVolume}
            onChange={(e) => patchSettings({ voice: { sfxVolume: Number(e.target.value) } })}
          />
          <span className="val">%{Math.round(voice.sfxVolume * 100)}</span>
        </div>
        <div className="row" style={{ marginTop: 8, gap: 14 }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, fontWeight: 600 }}>
            <input type="checkbox" checked={voice.enabled} onChange={(e) => patchSettings({ voice: { enabled: e.target.checked } })} />
            Seslendirme
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, fontWeight: 600 }}>
            <input type="checkbox" checked={voice.sfxEnabled} onChange={(e) => patchSettings({ voice: { sfxEnabled: e.target.checked } })} />
            Ses efektleri
          </label>
        </div>

        <label className="label">Kare Hızı</label>
        <select value={settings.render.fps} onChange={(e) => patchSettings({ render: { fps: Number(e.target.value) } })}>
          <option value={24}>24 fps</option>
          <option value={30}>30 fps</option>
          <option value={60}>60 fps</option>
        </select>
        <div className="row" style={{ marginTop: 8 }}>
          <div style={{ flex: 1 }}>
            <label className="label">Geri Sayım (sn)</label>
            <input type="number" min={3} max={15} value={settings.render.countdownSeconds} onChange={(e) => patchSettings({ render: { countdownSeconds: Number(e.target.value) || 5 } })} />
          </div>
          <div style={{ flex: 1 }}>
            <label className="label">Cevap (sn)</label>
            <input type="number" min={2} max={10} value={settings.render.revealSeconds} onChange={(e) => patchSettings({ render: { revealSeconds: Number(e.target.value) || 3.6 } })} />
          </div>
        </div>
      </div>
    </div>
  )
}
