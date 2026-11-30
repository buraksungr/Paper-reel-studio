import React, { useState } from 'react'
import { BACKGROUND_PRESETS, FONT_COLOR_PRESETS } from '@shared/theme'
import { EDGE_VOICES, GEMINI_CONTENT_MODELS, GEMINI_VOICES, edgeVoicesFor } from '@shared/demo'
import type { TemplateId } from '@shared/types'
import { useStudio } from '../store'

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v)

const TEMPLATES: Array<{ id: TemplateId; name: string; desc: string; glyph: React.ReactNode }> = [
  {
    id: 'quiz',
    name: 'Çoktan Seçmeli',
    desc: 'Soru, sıralı şıklar, geri sayım, yeşil doğru cevap.',
    glyph: (
      <span className="glyph g-col">
        <i />
        <i style={{ width: '82%' }} />
        <i style={{ width: '64%' }} />
        <i className="dot" style={{ background: '#22C55E', alignSelf: 'flex-end' }} />
      </span>
    )
  },
  {
    id: 'crossword',
    name: 'Kare Bulmaca',
    desc: 'Numaralı ızgara, ipuçları, harfler tek tek.',
    glyph: (
      <span className="glyph">
        <i style={{ width: 10, height: 10 }} />
        <i style={{ width: 10, height: 10 }} />
        <i style={{ width: 10, height: 10, background: '#DCFCE7' }} />
        <i style={{ width: 10, height: 10 }} />
        <i className="dot" style={{ background: '#E6392E', alignSelf: 'flex-start' }} />
      </span>
    )
  },
  {
    id: 'duel',
    name: 'İkili Düello',
    desc: 'İki kart, VS rozeti, değerler açılır.',
    glyph: (
      <span className="glyph" style={{ alignItems: 'center' }}>
        <i style={{ width: 16, height: 18 }} />
        <i className="dot" style={{ background: '#E6392E', width: 10, height: 10 }} />
        <i style={{ width: 16, height: 18, background: '#22C55E' }} />
      </span>
    )
  },
  {
    id: 'order',
    name: 'Kronolojik Sıra',
    desc: '4 şerit karışık gelir, doğru sıraya akar.',
    glyph: (
      <span className="glyph g-col">
        <i />
        <i />
        <i style={{ background: '#DCFCE7' }} />
        <i />
      </span>
    )
  },
  {
    id: 'shell',
    name: 'Bardakta Top',
    desc: '3 kademeli karıştırma, finalde açılış.',
    glyph: (
      <span className="glyph">
        <i style={{ width: 11, height: 14, borderRadius: '4px 4px 2px 2px' }} />
        <i style={{ width: 11, height: 14, borderRadius: '4px 4px 2px 2px' }} />
        <i style={{ width: 11, height: 14, borderRadius: '4px 4px 2px 2px', background: '#22C55E' }} />
        <i className="dot" style={{ background: '#E6392E' }} />
      </span>
    )
  },
  {
    id: 'arrowword',
    name: 'Çengel Bulmaca',
    desc: 'Gazete bulmaca sayfası: ipuçları ızgara içinde, oklarla.',
    glyph: (
      <span className="glyph" style={{ alignItems: 'center' }}>
        <i style={{ width: 14, height: 14, background: 'repeating-linear-gradient(-45deg,#d9d5c8 0 2px,#fff 2px 5px)' }} />
        <i style={{ width: 12, height: 12 }} />
        <i style={{ width: 12, height: 12, background: '#DCFCE7' }} />
        <i className="dot" style={{ background: '#E6392E', width: 8, height: 8 }} />
      </span>
    )
  },
  {
    id: 'passaparola',
    name: 'Bilgi Çarkı',
    desc: 'Tam alfabe çarkı (TR 28 / EN 26 harf), tanım, geri sayım, yeşil harf.',
    glyph: (
      <span className="glyph" style={{ alignItems: 'center' }}>
        <i style={{ width: 13, height: 13, borderRadius: '50%' }} />
        <i style={{ width: 17, height: 17, borderRadius: '50%', background: '#F4D35E' }} />
        <i style={{ width: 13, height: 13, borderRadius: '50%', background: '#22C55E' }} />
      </span>
    )
  },
  {
    id: 'clue',
    name: 'Ünlüyü Tanı',
    desc: 'Fotoğraf efekti, ipucu, isim açılışı.',
    glyph: (
      <span className="glyph" style={{ alignItems: 'center' }}>
        <i style={{ width: 26, height: 18, background: 'repeating-linear-gradient(-45deg,#d9d5c8 0 3px,#fff 3px 6px)' }} />
        <i style={{ width: 16, height: 7, background: '#22C55E' }} />
      </span>
    )
  }
]

export const LeftPanel: React.FC = () => {
  const { template, setTemplate, settings, patchSettings, themeMode, setThemeMode } = useStudio()
  const [hexDraft, setHexDraft] = useState(settings.theme.background)
  const [fontHexDraft, setFontHexDraft] = useState(settings.theme.fontColor)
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
        <p className="hint">Videoda arka plan ve font rengini özelleştirebilirsiniz.</p>
      </div>

      <div className="card">
        <h2>Video Font Rengi</h2>
        <div className="swatches">
          {FONT_COLOR_PRESETS.map((p) => (
            <button
              key={p.value}
              title={p.name}
              className={`swatch ${settings.theme.fontColor.toLowerCase() === p.value.toLowerCase() ? 'active' : ''}`}
              style={{ background: p.value }}
              onClick={() => {
                patchSettings({ theme: { fontColor: p.value } })
                setFontHexDraft(p.value)
              }}
            />
          ))}
          <input
            type="color"
            title="Özel font rengi"
            value={isHex(settings.theme.fontColor) ? settings.theme.fontColor : '#1E1E1E'}
            onChange={(e) => {
              patchSettings({ theme: { fontColor: e.target.value.toUpperCase() } })
              setFontHexDraft(e.target.value.toUpperCase())
            }}
          />
          <input
            className="hex-input"
            type="text"
            value={fontHexDraft}
            spellCheck={false}
            onChange={(e) => {
              const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`
              setFontHexDraft(v)
              if (isHex(v)) patchSettings({ theme: { fontColor: v.toUpperCase() } })
            }}
          />
        </div>
        <p className="hint">Zemin üzerindeki başlık ve etiketler bu rengi kullanır; beyaz kutu içi yazılar kontrast korumasıyla her zaman okunaklı kalır.</p>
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

        <label className="label" htmlFor="gemini-model">
          Gemini Metin Modeli
        </label>
        <input
          id="gemini-model"
          type="text"
          list="gemini-models"
          spellCheck={false}
          value={settings.geminiModel}
          onChange={(e) => patchSettings({ geminiModel: e.target.value.trim() })}
        />
        <datalist id="gemini-models">
          {GEMINI_CONTENT_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </datalist>
        <p className="hint">
          Model kullanımdan kalkarsa veya 503/429 dönerse uygulama ücretsiz Gemini zincirinde bir alt modele geçer
          (2.5-flash → 2.5-flash-lite → 2.0-flash → 2.0-flash-lite → 1.5-flash).
        </p>

        <label className="label">Kanal Adı (TR / EN)</label>
        <div className="row" style={{ gap: 8 }}>
          <input
            type="text"
            value={settings.channelTr}
            title="Türkçe kanal adı"
            onChange={(e) => patchSettings({ channelTr: e.target.value })}
          />
          <input
            type="text"
            value={settings.channelEn}
            title="English channel name"
            onChange={(e) => patchSettings({ channelEn: e.target.value })}
          />
        </div>
        <p className="hint">Videolarda uygulama adı değil seçili kanal adı kullanılır; içerik, etiketler ve seslendirme dil modunu üst bardan değiştirin.</p>

        <label className="label">Seslendirme Motoru</label>
        <select value={voice.engine} onChange={(e) => patchSettings({ voice: { engine: e.target.value as 'gemini' | 'edge' } })}>
          <option value="gemini">Gemini TTS (varsayılan, ücretsiz katman)</option>
          <option value="edge">Edge TTS (yalnızca elle seçilirse)</option>
        </select>
        <p className="hint">
          {voice.engine === 'gemini'
            ? settings.language === 'en'
              ? 'Gemini TTS walks a chain of free models (2.5-flash → 2.5-flash-lite → 2.5-pro → 3.8-flash) with short retries on 503/429/404. It NEVER drops to Edge TTS automatically; if every Gemini model fails you get a clear message and a retry button.'
              : 'Gemini TTS ücretsiz modeller arasında sırayla dener (2.5-flash → 2.5-flash-lite → 2.5-pro → 3.8-flash); 503/429/404 durumunda kısa bekleyip tekrar dener. Edge TTS’e OTOMATİK geçilmez; tüm Gemini modelleri başarısız olursa net bir uyarı ve tekrar deneme düğmesi gösterilir.'
            : settings.language === 'en'
              ? 'Edge TTS is used only because you selected it manually. English Neural voices (Ava/Andrew) are listed.'
              : 'Edge motoru yalnızca siz elle seçtiğiniz için kullanılır; Türkçe Neural sesler (Ahmet/Emel) listelenir.'}
        </p>

        <label className="label">Ses</label>
        <select
          value={voice.engine === 'gemini' ? voice.geminiVoice : voice.edgeVoice}
          onChange={(e) =>
            patchSettings(voice.engine === 'gemini' ? { voice: { geminiVoice: e.target.value } } : { voice: { edgeVoice: e.target.value } })
          }
        >
          {(voice.engine === 'gemini' ? GEMINI_VOICES : edgeVoicesFor(settings.language)).map((v) => (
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
