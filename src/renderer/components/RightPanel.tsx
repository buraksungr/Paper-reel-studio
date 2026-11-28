import React, { useEffect, useState } from 'react'
import { EDGE_VOICES, GEMINI_VOICES } from '@shared/demo'
import { useStudio } from '../store'

export const RightPanel: React.FC = () => {
  const { settings, patchSettings, synth, synthesize, render, startExport, cancelExport, outputDir, setOutputDir, notify } =
    useStudio()
  const [binaries, setBinaries] = useState<{ ffmpegFound: boolean; ffprobeFound: boolean } | null>(null)

  useEffect(() => {
    window.studio.system
      .binaries()
      .then((b) => setBinaries({ ffmpegFound: b.ffmpegFound, ffprobeFound: b.ffprobeFound }))
      .catch(() => setBinaries(null))
  }, [])

  const voice = settings.voice

  return (
    <div className="col">
      <div className="card">
        <h2>
          <span className="dot" /> Seslendirme (TR)
        </h2>
        <label className="label">Motor</label>
        <select
          value={voice.engine}
          onChange={(e) => patchSettings({ voice: { engine: e.target.value as 'gemini' | 'edge' } })}
        >
          <option value="edge">Ücretsiz edge-tts (internet)</option>
          <option value="gemini">Google AI Studio (Gemini TTS)</option>
        </select>
        <label className="label">Ses</label>
        <select
          value={voice.engine === 'gemini' ? voice.geminiVoice : voice.edgeVoice}
          onChange={(e) =>
            patchSettings(
              voice.engine === 'gemini' ? { voice: { geminiVoice: e.target.value } } : { voice: { edgeVoice: e.target.value } }
            )
          }
        >
          {(voice.engine === 'gemini' ? GEMINI_VOICES : EDGE_VOICES).map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <label className="label">Konuşma Hızı</label>
        <div className="range-row">
          <input
            type="range"
            min={0.7}
            max={1.4}
            step={0.05}
            value={voice.rate}
            onChange={(e) => patchSettings({ voice: { rate: Number(e.target.value) } })}
          />
          <span className="val">{voice.rate.toFixed(2)}×</span>
        </div>
        <label className="label">Ses Yüksekliği</label>
        <div className="range-row">
          <input
            type="range"
            min={0.4}
            max={1.3}
            step={0.05}
            value={voice.volume}
            onChange={(e) => patchSettings({ voice: { volume: Number(e.target.value) } })}
          />
          <span className="val">%{Math.round(voice.volume * 100)}</span>
        </div>
        <div className="row" style={{ marginTop: 10, justifyContent: 'space-between' }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700, fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={voice.enabled}
              onChange={(e) => patchSettings({ voice: { enabled: e.target.checked } })}
              style={{ accentColor: '#E6392E', width: 16, height: 16 }}
            />
            Seslendirme açık
          </label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700, fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={voice.sfxEnabled}
              onChange={(e) => patchSettings({ voice: { sfxEnabled: e.target.checked } })}
              style={{ accentColor: '#E6392E', width: 16, height: 16 }}
            />
            Tik-tak & efekt
          </label>
        </div>
        <button className="btn block" style={{ marginTop: 10 }} disabled={synth.status === 'working'} onClick={synthesize}>
          {synth.status === 'working' ? 'Üretiliyor…' : 'Seslendirmeyi Üret / Yenile'}
        </button>
        {synth.message ? (
          <div className={synth.status === 'error' ? 'err' : 'ok-line'}>{synth.message}</div>
        ) : null}
        <p className="hint">
          Soru ve doğru cevap otomatik seslendirilir; videoda altyazı yoktur. Sesler geri sayım tik-takları ve doğru
          cevap efektiyle senkronize mikslenir.
        </p>
      </div>

      <div className="card">
        <h2>
          <span className="dot" /> Zamanlama
        </h2>
        <label className="label">Kare Hızı (fps)</label>
        <select value={settings.render.fps} onChange={(e) => patchSettings({ render: { fps: Number(e.target.value) } })}>
          <option value={24}>24 fps (sinema)</option>
          <option value={30}>30 fps (Reels)</option>
          <option value={60}>60 fps (akıcı)</option>
        </select>
        <div className="row" style={{ marginTop: 8 }}>
          <div style={{ flex: 1 }}>
            <label className="label">Geri Sayım (sn)</label>
            <input
              type="number"
              min={3}
              max={15}
              value={settings.render.countdownSeconds}
              onChange={(e) => patchSettings({ render: { countdownSeconds: Number(e.target.value) || 5 } })}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label className="label">Cevap Gösterimi (sn)</label>
            <input
              type="number"
              min={2}
              max={10}
              value={settings.render.revealSeconds}
              onChange={(e) => patchSettings({ render: { revealSeconds: Number(e.target.value) || 3.6 } })}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>
          <span className="dot" /> Dışa Aktar (MP4)
        </h2>
        <label className="label">Çıktı Klasörü</label>
        <div className="row">
          <button
            className="btn small"
            onClick={async () => {
              const dir = await window.studio.render.pickOutputDir()
              if (dir) {
                setOutputDir(dir)
                patchSettings({ lastExportDir: dir })
              }
            }}
          >
            Seç…
          </button>
          <span className="hint" style={{ margin: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {outputDir ?? 'Sorulacak (Varsayılan: Videolar)'}
          </span>
        </div>
        <div style={{ height: 10 }} />
        {!render.active ? (
          <button className="btn primary block" onClick={startExport}>
            ▶ 1080×1920 MP4 Render
          </button>
        ) : (
          <div className="row">
            <button className="btn dark" style={{ flex: 1 }} disabled>
              Render sürüyor…
            </button>
            <button className="btn" onClick={cancelExport}>
              İptal
            </button>
          </div>
        )}
        <div style={{ height: 10 }} />
        <div className="progress">
          <div className="fill" style={{ width: `${Math.min(100, Math.max(0, render.percent))}%` }} />
          <span className="pct">%{Math.round(render.percent)}</span>
        </div>
        {render.message ? <p className="hint">{render.message}</p> : null}
        {render.error ? <div className="err">{render.error}</div> : null}
        {render.outputPath ? (
          <div className="row" style={{ marginTop: 8 }}>
            <button
              className="btn primary block"
              onClick={async () => {
                await window.studio.render.openFolder(render.outputPath!)
              }}
            >
              Klasörü Aç
            </button>
          </div>
        ) : null}
        <p className="hint">
          Çıktı: gerçek H.264 1080×1920 MP4 (Electron main process + FFmpeg pakete gömülü).{' '}
          {binaries ? (binaries.ffmpegFound && binaries.ffprobeFound ? 'FFmpeg hazır ✓' : 'FFmpeg eksik!') : ''}
        </p>
        {render.phase === 'error' ? (
          <button
            className="btn small"
            onClick={() =>
              notify("İpucu: ilk render'da tarayıcı bileşeni indiriliyor olabilir; işlemi tekrar deneyin.")
            }
          >
            Yardım
          </button>
        ) : null}
      </div>
    </div>
  )
}
