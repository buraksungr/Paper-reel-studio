import React, { useEffect, useMemo, useState } from 'react'
import { prepareCrossword } from '@shared/puzzle'
import type { ClueEffect, CrosswordClue, QuizQuestion, ShellSpeed } from '@shared/types'
import { useStudio } from '../store'
import type { Difficulty } from '@shared/types'

const DIFFICULTIES: Array<{ id: Difficulty; label: string; title: string }> = [
  { id: 'easy', label: 'Kolay', title: 'Herkesin bildiği temel, eğlenceli genel kültür' },
  { id: 'medium', label: 'Orta', title: 'Kısa süre düşündüren dengeli sorular' },
  { id: 'hard', label: 'Zor', title: 'Detay bilgi, güçlü çeldiriciler' },
  { id: 'ultra', label: 'Ultra Zor', title: 'Uzman/niş seviye, en şaşırtıcı sorular' }
]

const uid = () => Math.random().toString(36).slice(2, 9)

export const RightPanel: React.FC = () => {
  const { template, settings, generating, generateError, genNotice, generate, generateShellLocal, synth, synthesize, render, startExport, cancelExport, outputDir, setOutputDir, patchSettings, difficulty, setDifficulty, lastGen, regenerate } =
    useStudio()
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(4)

  // Bardakta Top: tur sayısı kesinlikle 1–3 (diğer şablonlardan kalan değer kırpılır)
  useEffect(() => {
    if (template === 'shell') setCount((c) => Math.min(3, Math.max(1, c)))
  }, [template])

  const difficultySegmented = (
    <div className="segmented" style={{ width: '100%' }}>
      {DIFFICULTIES.map((d) => (
        <button
          key={d.id}
          title={d.title}
          className={difficulty === d.id ? 'on' : ''}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => setDifficulty(d.id)}
        >
          {d.label}
        </button>
      ))}
    </div>
  )

  return (
    <div className="col">
      <div className="card">
        {template === 'shell' ? (
          <>
            <h2>Koreografi Üret (Yerel)</h2>
            <p className="hint">
              Bardakta Top yerel, deterministik bir karıştırma oyunudur — Gemini/API çağrısı gerektirmez, tamamen ücretsizdir.
            </p>
            <label className="label">Tur Sayısı</label>
            <input
              type="number"
              min={1}
              max={3}
              value={count}
              onChange={(e) => setCount(Math.min(3, Math.max(1, Number(e.target.value) || 1)))}
            />
            <label className="label">Zorluk Seviyesi</label>
            {difficultySegmented}
            <p className="hint">Zorluk; tur hızını ve yer değiştirme sayısını yerel olarak ayarlar.</p>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary block" onClick={() => generateShellLocal(count, difficulty)}>
                ⚡ Yeni Koreografi Üret
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>Gemini ile İçerik Üret</h2>
            <label className="label">Konu / Kategori</label>
            <input type="text" value={topic} placeholder="örn. Türk Kahvesi Kültürü" onChange={(e) => setTopic(e.target.value)} />
            <label className="label">{template === 'crossword' ? 'Kelime sayısı' : 'Öğe sayısı'}</label>
            <input type="number" min={1} max={12} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} />
            <label className="label">Zorluk Seviyesi</label>
            {difficultySegmented}
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary block" disabled={generating || !topic.trim()} onClick={() => generate(topic.trim(), count)}>
                {generating ? 'Üretiliyor…' : 'Türkçe İçerik Üret'}
              </button>
            </div>
            {lastGen ? (
              <button className="btn block" style={{ marginTop: 6 }} disabled={generating} onClick={regenerate}>
                ↻ Yeniden Üret (farklı sorular)
              </button>
            ) : null}
            {!settings.apiKey ? <p className="hint">Gemini üretimi için soldaki Ayarlar bölümüne API anahtarı ekleyin.</p> : null}
            {genNotice ? <div className="ok-line">{genNotice}</div> : null}
            {generateError ? <div className="err">{generateError}</div> : null}
          </>
        )}
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn small block" disabled={synth.status === 'working'} onClick={synthesize}>
            {synth.status === 'working' ? 'Seslendiriliyor…' : 'Seslendirmeyi Üret / Yenile (TR, altyazısız)'}
          </button>
        </div>
        {synth.message ? <div className={synth.status === 'error' ? 'err' : 'ok-line'}>{synth.message}</div> : null}
      </div>

      <div className="card">
        <h2>İçerik Editörü</h2>
        {template === 'quiz' ? <QuizEditor /> : null}
        {template === 'crossword' ? <CrosswordEditor /> : null}
        {template === 'duel' ? <DuelEditor /> : null}
        {template === 'order' ? <OrderEditor /> : null}
        {template === 'shell' ? <ShellEditor /> : null}
        {template === 'clue' ? <ClueEditor /> : null}
      </div>

      <div className="card">
        <h2>MP4 Dışa Aktar</h2>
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
            Klasör Seç…
          </button>
          <span className="hint" style={{ margin: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {outputDir ?? 'Dışa aktarımda sorulur'}
          </span>
        </div>
        <div style={{ height: 10 }} />
        {!render.active ? (
          <button className="btn primary block" onClick={startExport}>
            ⤓ 1080×1920 H.264 MP4 Render
          </button>
        ) : (
          <div className="row">
            <button className="btn" style={{ flex: 1 }} disabled>
              Render sürüyor…
            </button>
            <button className="btn danger" onClick={cancelExport}>
              İptal
            </button>
          </div>
        )}
        <div className="progress">
          <div className="fill" style={{ width: `${Math.min(100, Math.max(0, render.percent))}%` }} />
        </div>
        <div className="progress-meta">
          <span>%{Math.round(render.percent)}</span>
          <span>{render.message || 'Hazır bekliyor'}</span>
        </div>
        {render.error ? <div className="err">{render.error}</div> : null}
        {render.outputPath ? (
          <button className="btn block" style={{ marginTop: 8 }} onClick={() => window.studio.render.openFolder(render.outputPath!)}>
            📁 Klasörü Aç
          </button>
        ) : null}
        <p className="hint">Render Electron main process'te gerçek FFmpeg ile yapılır; seslendirme + tik-tak + gong + çan efektleri mikslidir.</p>
      </div>
    </div>
  )
}

/* ------------------------------ Quiz ------------------------------ */

const QuizEditor: React.FC = () => {
  const { quiz, setQuiz } = useStudio()
  const patchQuestion = (id: string, patch: Partial<QuizQuestion>) =>
    setQuiz({ ...quiz, questions: quiz.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) })
  const patchOption = (qid: string, idx: number, text: string, correct: boolean) =>
    setQuiz({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === qid
          ? { ...q, options: q.options.map((o, i) => (i === idx ? { text, correct } : { ...o, correct: correct ? false : o.correct })) }
          : q
      )
    })
  return (
    <>
      <label className="label">Başlık</label>
      <input type="text" value={quiz.title} onChange={(e) => setQuiz({ ...quiz, title: e.target.value })} />
      {quiz.questions.map((q, qi) => (
        <div className="q-item" key={q.id}>
          <div className="head">
            <span className="num">Soru {qi + 1}</span>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={quiz.questions.length <= 2} onClick={() => setQuiz({ ...quiz, questions: quiz.questions.filter((x) => x.id !== q.id) })}>
              Sil
            </button>
          </div>
          <textarea value={q.question} onChange={(e) => patchQuestion(q.id, { question: e.target.value })} />
          <div style={{ height: 6 }} />
          {q.options.map((o, i) => (
            <div className="opt-row" key={i}>
              <input type="radio" name={`correct-${q.id}`} checked={Boolean(o.correct)} title="Doğru cevap" onChange={() => patchOption(q.id, i, o.text, true)} />
              <span className="letter">{'ABCD'[i]}</span>
              <input type="text" value={o.text} onChange={(e) => patchOption(q.id, i, e.target.value, Boolean(o.correct))} />
            </div>
          ))}
          <input type="text" placeholder="Açıklama (seslendirmede okunur)" value={q.explanation ?? ''} onChange={(e) => patchQuestion(q.id, { explanation: e.target.value })} />
        </div>
      ))}
      <button
        className="btn block"
        disabled={quiz.questions.length >= 8}
        onClick={() =>
          setQuiz({
            ...quiz,
            questions: [...quiz.questions, { id: uid(), question: 'Yeni soru?', options: [{ text: 'Şık 1' }, { text: 'Şık 2' }, { text: 'Şık 3', correct: true }, { text: 'Şık 4' }] }]
          })
        }
      >
        + Soru Ekle
      </button>
    </>
  )
}

/* ---------------------------- Crossword ---------------------------- */

const CrosswordEditor: React.FC = () => {
  const { crossword, setCrossword } = useStudio()
  const validation = useMemo(() => prepareCrossword(crossword), [crossword])
  const patchClue = (id: string, patch: Partial<CrosswordClue>) =>
    setCrossword({ ...crossword, clues: crossword.clues.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
  return (
    <>
      <label className="label">Başlık</label>
      <input type="text" value={crossword.title} onChange={(e) => setCrossword({ ...crossword, title: e.target.value })} />
      <p className="hint">
        Izgara otomatik: {validation.validation.rows}×{validation.validation.cols} · {validation.validation.entries.length} kelime yerleşti.
      </p>
      {validation.validation.unplaced.length ? (
        <ul className="warn-list">{validation.validation.unplaced.map((u, i) => <li key={i}>Yerleşemedi: {u}</li>)}</ul>
      ) : null}
      {validation.clues.map((c) => (
        <div className="c-item" key={c.id}>
          <div className="head">
            <span className="num">#{c.number || '?'}</span>
            <select style={{ width: 96 }} value={c.direction} onChange={(e) => patchClue(c.id, { direction: e.target.value as 'across' | 'down' })}>
              <option value="across">Yatay</option>
              <option value="down">Dikey</option>
            </select>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={crossword.clues.length <= 4} onClick={() => setCrossword({ ...crossword, clues: crossword.clues.filter((x) => x.id !== c.id) })}>
              Sil
            </button>
          </div>
          <input type="text" value={c.clue} placeholder="İpucu" onChange={(e) => patchClue(c.id, { clue: e.target.value })} />
          <div style={{ height: 6 }} />
          <input type="text" value={c.answer} placeholder="CEVAP" style={{ textTransform: 'uppercase', fontWeight: 700 }} onChange={(e) => patchClue(c.id, { answer: e.target.value.toUpperCase() })} />
        </div>
      ))}
      <button
        className="btn block"
        disabled={crossword.clues.length >= 12}
        onClick={() =>
          setCrossword({
            ...crossword,
            clues: [...crossword.clues, { id: uid(), direction: crossword.clues.length % 2 === 0 ? 'across' : 'down', number: 0, clue: 'Yeni ipucu', answer: 'YENI' }]
          })
        }
      >
        + Kelime Ekle
      </button>
    </>
  )
}

/* ------------------------------ Duel ------------------------------- */

const DuelEditor: React.FC = () => {
  const { duel, setDuel } = useStudio()
  return (
    <>
      <label className="label">Başlık</label>
      <input type="text" value={duel.title} onChange={(e) => setDuel({ ...duel, title: e.target.value })} />
      {duel.items.map((d, di) => (
        <div className="q-item" key={d.id}>
          <div className="head">
            <span className="num">Düello {di + 1}</span>
            <select style={{ width: 150 }} value={d.compare} onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, compare: e.target.value as 'higher' | 'lower' } : x)) })}>
              <option value="higher">Büyük kazanır</option>
              <option value="lower">Küçük kazanır</option>
            </select>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={duel.items.length <= 1} onClick={() => setDuel({ ...duel, items: duel.items.filter((x) => x.id !== d.id) })}>
              Sil
            </button>
          </div>
          <textarea value={d.question} onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, question: e.target.value } : x)) })} />
          {(['a', 'b'] as const).map((side) => (
            <div key={side} className="opt-row" style={{ marginTop: 6 }}>
              <span className="letter">{side.toUpperCase()}</span>
              <input
                type="text"
                placeholder="Etiket"
                value={d[side].label}
                onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, [side]: { ...x[side], label: e.target.value } } : x)) })}
              />
              <input
                type="number"
                style={{ width: 84 }}
                title="Sayısal değer"
                value={d[side].value}
                onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, [side]: { ...x[side], value: Number(e.target.value) || 0 } } : x)) })}
              />
              <input
                type="text"
                style={{ width: 92 }}
                placeholder="Gösterim"
                value={d[side].display}
                onChange={(e) => setDuel({ ...duel, items: duel.items.map((x) => (x.id === d.id ? { ...x, [side]: { ...x[side], display: e.target.value } } : x)) })}
              />
            </div>
          ))}
        </div>
      ))}
      <button
        className="btn block"
        disabled={duel.items.length >= 6}
        onClick={() =>
          setDuel({
            ...duel,
            items: [...duel.items, { id: uid(), question: 'Hangisi daha fazla?', compare: 'higher', a: { label: 'A', value: 1, display: '1' }, b: { label: 'B', value: 2, display: '2' } }]
          })
        }
      >
        + Düello Ekle
      </button>
    </>
  )
}

/* ------------------------------ Order ------------------------------ */

const OrderEditor: React.FC = () => {
  const { order, setOrder } = useStudio()
  return (
    <>
      <label className="label">Başlık</label>
      <input type="text" value={order.title} onChange={(e) => setOrder({ ...order, title: e.target.value })} />
      {order.items.map((o, oi) => (
        <div className="q-item" key={o.id}>
          <div className="head">
            <span className="num">Tur {oi + 1}</span>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={order.items.length <= 1} onClick={() => setOrder({ ...order, items: order.items.filter((x) => x.id !== o.id) })}>
              Sil
            </button>
          </div>
          <textarea value={o.prompt} onChange={(e) => setOrder({ ...order, items: order.items.map((x) => (x.id === o.id ? { ...x, prompt: e.target.value } : x)) })} />
          <p className="hint">rank = doğru sıra; ekranda bu liste karışık görünür.</p>
          {o.entries.map((en, ei) => (
            <div className="opt-row" key={en.id}>
              <span className="letter">{ei + 1}</span>
              <input type="text" placeholder="Etiket" value={en.label} onChange={(e) => setOrder({ ...order, items: order.items.map((x) => (x.id === o.id ? { ...x, entries: x.entries.map((y) => (y.id === en.id ? { ...y, label: e.target.value } : y)) } : x)) })} />
              <input type="text" style={{ width: 86 }} placeholder="Değer" value={en.display} onChange={(e) => setOrder({ ...order, items: order.items.map((x) => (x.id === o.id ? { ...x, entries: x.entries.map((y) => (y.id === en.id ? { ...y, display: e.target.value } : y)) } : x)) })} />
              <input
                type="number"
                style={{ width: 56 }}
                min={1}
                max={4}
                title="Doğru sıra"
                value={en.rank}
                onChange={(e) => setOrder({ ...order, items: order.items.map((x) => (x.id === o.id ? { ...x, entries: x.entries.map((y) => (y.id === en.id ? { ...y, rank: Number(e.target.value) || 1 } : y)) } : x)) })}
              />
            </div>
          ))}
        </div>
      ))}
      <button
        className="btn block"
        disabled={order.items.length >= 4}
        onClick={() =>
          setOrder({
            ...order,
            items: [
              ...order.items,
              {
                id: uid(),
                prompt: 'Eskiden yeniye sırala',
                entries: [
                  { id: uid(), label: 'Öğe 1', display: '1900', rank: 1 },
                  { id: uid(), label: 'Öğe 2', display: '1950', rank: 2 },
                  { id: uid(), label: 'Öğe 3', display: '1980', rank: 3 },
                  { id: uid(), label: 'Öğe 4', display: '2000', rank: 4 }
                ]
              }
            ]
          })
        }
      >
        + Tur Ekle
      </button>
    </>
  )
}

/* ------------------------------ Shell ------------------------------ */

const ShellEditor: React.FC = () => {
  const { shell, setShell } = useStudio()
  return (
    <>
      <label className="label">Başlık</label>
      <input type="text" value={shell.title} onChange={(e) => setShell({ ...shell, title: e.target.value })} />
      <p className="hint">Karıştırma koreografisi seed'e göre deterministiktir; hız ve swap sayısı tur zorluğunu belirler.</p>
      {shell.rounds.map((r, ri) => (
        <div className="q-item" key={r.id}>
          <div className="head">
            <span className="num">Tur {ri + 1}</span>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={shell.rounds.length <= 1} onClick={() => setShell({ ...shell, rounds: shell.rounds.filter((x) => x.id !== r.id) })}>
              Sil
            </button>
          </div>
          <input type="text" value={r.label} onChange={(e) => setShell({ ...shell, rounds: shell.rounds.map((x) => (x.id === r.id ? { ...x, label: e.target.value } : x)) })} />
          <div className="row" style={{ marginTop: 6 }}>
            <select style={{ flex: 1 }} value={r.speed} onChange={(e) => setShell({ ...shell, rounds: shell.rounds.map((x) => (x.id === r.id ? { ...x, speed: e.target.value as ShellSpeed } : x)) })}>
              <option value="slow">Yavaş</option>
              <option value="medium">Orta</option>
              <option value="fast">Çok hızlı</option>
            </select>
            <input type="number" style={{ width: 70 }} min={1} max={12} title="Swap sayısı" value={r.swaps} onChange={(e) => setShell({ ...shell, rounds: shell.rounds.map((x) => (x.id === r.id ? { ...x, swaps: Number(e.target.value) || 1 } : x)) })} />
            <input type="number" style={{ width: 70 }} min={1} max={99999} title="Seed" value={r.seed} onChange={(e) => setShell({ ...shell, rounds: shell.rounds.map((x) => (x.id === r.id ? { ...x, seed: Number(e.target.value) || 1 } : x)) })} />
          </div>
        </div>
      ))}
      <button
        className="btn block"
        disabled={shell.rounds.length >= 3}
        onClick={() => setShell({ ...shell, rounds: [...shell.rounds, { id: uid(), label: `${shell.rounds.length + 1}. TUR`, speed: 'medium', swaps: 4, seed: Math.floor(Math.random() * 900) + 10 }] })}
      >
        + Tur Ekle (max 3)
      </button>
    </>
  )
}

/* ------------------------------ Clue ------------------------------- */

const ClueEditor: React.FC = () => {
  const { clue, setClue, notify } = useStudio()
  const [busy, setBusy] = useState<string | null>(null)
  return (
    <>
      <label className="label">Başlık</label>
      <input type="text" value={clue.title} onChange={(e) => setClue({ ...clue, title: e.target.value })} />
      {clue.items.map((k, ki) => (
        <div className="q-item" key={k.id}>
          <div className="head">
            <span className="num">Kupür {ki + 1}</span>
            <select
              style={{ width: 130 }}
              value={k.effect}
              onChange={(e) => setClue({ ...clue, items: clue.items.map((x) => (x.id === k.id ? { ...x, effect: e.target.value as ClueEffect } : x)) })}
            >
              <option value="halftone">Nokta baskı</option>
              <option value="pixel">Pikselli</option>
              <option value="zoom">Yakın kesit</option>
            </select>
            <div style={{ flex: 1 }} />
            <button className="btn small" disabled={clue.items.length <= 1} onClick={() => setClue({ ...clue, items: clue.items.filter((x) => x.id !== k.id) })}>
              Sil
            </button>
          </div>
          <input type="text" placeholder="Tek satırlık ipucu" value={k.hint} onChange={(e) => setClue({ ...clue, items: clue.items.map((x) => (x.id === k.id ? { ...x, hint: e.target.value } : x)) })} />
          <div style={{ height: 6 }} />
          <input type="text" placeholder="ÜNLÜNÜN ADI" style={{ textTransform: 'uppercase', fontWeight: 700 }} value={k.name} onChange={(e) => setClue({ ...clue, items: clue.items.map((x) => (x.id === k.id ? { ...x, name: e.target.value } : x)) })} />
          <div className="row" style={{ marginTop: 8 }}>
            <button
              className="btn small"
              disabled={busy === k.id}
              onClick={async () => {
                setBusy(k.id)
                const res = await window.studio.photo.importFile()
                setBusy(null)
                if (res.ok && res.file) {
                  setClue({ ...clue, items: clue.items.map((x) => (x.id === k.id ? { ...x, photo: res.file! } : x)) })
                  notify('Fotoğraf kupüre yerleştirildi.')
                }
              }}
            >
              {busy === k.id ? '…' : k.photo ? 'Fotoğrafı Değiştir' : 'Fotoğraf Yükle'}
            </button>
            <span className="hint" style={{ margin: 0, flex: 1 }}>{k.photo || 'Fotoğraf yok — yer tutucu desen kullanılır'}</span>
          </div>
          {k.photo ? (
            <img className="photo-thumb" style={{ marginTop: 8 }} src={`${window.__ASSET_BASE__ ?? './'}${k.photo}`} alt="kupür" />
          ) : null}
        </div>
      ))}
      <button
        className="btn block"
        disabled={clue.items.length >= 5}
        onClick={() => setClue({ ...clue, items: [...clue.items, { id: uid(), hint: 'Yeni ipucu', name: 'AD SOYAD', effect: 'halftone', photo: '' }] })}
      >
        + Kupür Ekle
      </button>
    </>
  )
}
