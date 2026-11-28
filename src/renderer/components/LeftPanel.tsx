import React, { useMemo, useState } from 'react'
import { prepareCrossword } from '@shared/puzzle'
import type { CrosswordClue, QuizQuestion } from '@shared/types'
import { useStudio } from '../store'

const uid = () => Math.random().toString(36).slice(2, 9)

export const LeftPanel: React.FC = () => {
  const { template, setTemplate, settings, setSettingsOpen, generating, generateError, generate } = useStudio()
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(template === 'quiz' ? 4 : 8)

  return (
    <div className="col">
      <div className="card">
        <h2>
          <span className="dot" /> Şablon
        </h2>
        <div className="tpl-grid">
          <button
            className={`tpl ${template === 'quiz' ? 'active' : ''}`}
            onClick={() => {
              setTemplate('quiz')
              setCount(4)
            }}
          >
            <span className="mini">
              <i /> <i className="on" /> <i /> <i />
            </span>
            <span className="name">Çoktan Seçmeli</span>
            <span className="desc">Soru kartı, sırayla gelen şıklar, kırmızı rozette geri sayım ve doğru cevap vurgusu.</span>
          </button>
          <button
            className={`tpl ${template === 'crossword' ? 'active' : ''}`}
            onClick={() => {
              setTemplate('crossword')
              setCount(8)
            }}
          >
            <span className="mini">
              <i className="on" /> <i className="on" /> <i /> <i className="on" />
            </span>
            <span className="name">Kare Bulmaca</span>
            <span className="desc">Numaralı kare ızgara, ipuçları, geri sayım ve harflerin tek tek yerleşmesi.</span>
          </button>
        </div>
      </div>

      <div className="card">
        <h2>
          <span className="dot" /> Gemini ile İçerik Üret
        </h2>
        <label className="label" htmlFor="topic">
          Konu / Kategori
        </label>
        <input
          id="topic"
          type="text"
          value={topic}
          placeholder="örn. Türk Kahvesi Kültürü"
          onChange={(e) => setTopic(e.target.value)}
        />
        <label className="label" htmlFor="count">
          {template === 'quiz' ? 'Soru sayısı' : 'Kelime sayısı'}
        </label>
        <input
          id="count"
          type="number"
          min={template === 'quiz' ? 2 : 4}
          max={template === 'quiz' ? 8 : 12}
          value={count}
          onChange={(e) => setCount(Number(e.target.value) || 0)}
        />
        <div className="row" style={{ marginTop: 10 }}>
          <button
            className="btn primary block"
            disabled={generating || !topic.trim()}
            onClick={() => generate(topic.trim(), count)}
          >
            {generating ? 'Üretiliyor…' : 'İçeriği Üret (TR)'}
          </button>
        </div>
        {!settings.apiKey ? (
          <p className="hint">
            Gemini içerik üretimi için API anahtarı gerekli.{' '}
            <button className="btn small" onClick={() => setSettingsOpen(true)}>
              Ayarlar
            </button>
          </p>
        ) : (
          <p className="hint">Üretilen Türkçe JSON içerik editöre dolar; isterseniz elle düzenleyebilirsiniz.</p>
        )}
        {generateError ? <div className="err">{generateError}</div> : null}
      </div>

      {template === 'quiz' ? <QuizEditor /> : <CrosswordEditor />}
    </div>
  )
}

/* ------------------------------------------------------------------ */

const QuizEditor: React.FC = () => {
  const { quiz, setQuiz } = useStudio()

  const patchQuestion = (id: string, patch: Partial<QuizQuestion>) =>
    setQuiz({ ...quiz, questions: quiz.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) })

  const patchOption = (qid: string, idx: number, text: string, correct: boolean) =>
    setQuiz({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === qid
          ? {
              ...q,
              options: q.options.map((o, i) => (i === idx ? { text, correct } : { ...o, correct: correct ? false : o.correct }))
            }
          : q
      )
    })

  return (
    <div className="card">
      <h2>
        <span className="dot" /> İçerik Editörü
      </h2>
      <label className="label">Video Başlığı</label>
      <input type="text" value={quiz.title} onChange={(e) => setQuiz({ ...quiz, title: e.target.value })} />
      {quiz.questions.map((q, qi) => (
        <div className="q-item" key={q.id}>
          <div className="head">
            <span className="num">{qi + 1}</span>
            <strong style={{ flex: 1 }}>Soru</strong>
            <button
              className="btn small"
              onClick={() => setQuiz({ ...quiz, questions: quiz.questions.filter((x) => x.id !== q.id) })}
              disabled={quiz.questions.length <= 2}
            >
              Sil
            </button>
          </div>
          <textarea value={q.question} onChange={(e) => patchQuestion(q.id, { question: e.target.value })} />
          <div style={{ height: 8 }} />
          {q.options.map((o, i) => (
            <div className="opt-row" key={i}>
              <input
                type="radio"
                name={`correct-${q.id}`}
                checked={Boolean(o.correct)}
                onChange={() => patchOption(q.id, i, o.text, true)}
                title="Doğru cevap"
              />
              <span className="letter">{'ABCD'[i]}</span>
              <input type="text" value={o.text} onChange={(e) => patchOption(q.id, i, e.target.value, Boolean(o.correct))} />
            </div>
          ))}
          <label className="label">Açıklama (seslendirmede okunur)</label>
          <input
            type="text"
            value={q.explanation ?? ''}
            placeholder="örn. Çünkü cezve bakırdan yapılır."
            onChange={(e) => patchQuestion(q.id, { explanation: e.target.value })}
          />
        </div>
      ))}
      <button
        className="btn block"
        disabled={quiz.questions.length >= 8}
        onClick={() =>
          setQuiz({
            ...quiz,
            questions: [
              ...quiz.questions,
              {
                id: uid(),
                question: 'Yeni soru?',
                options: [
                  { text: 'Şık 1' },
                  { text: 'Şık 2' },
                  { text: 'Şık 3', correct: true },
                  { text: 'Şık 4' }
                ]
              }
            ]
          })
        }
      >
        + Soru Ekle
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ */

const CrosswordEditor: React.FC = () => {
  const { crossword, setCrossword } = useStudio()
  const validation = useMemo(() => prepareCrossword(crossword), [crossword])

  const patchClue = (id: string, patch: Partial<CrosswordClue>) =>
    setCrossword({ ...crossword, clues: crossword.clues.map((c) => (c.id === id ? { ...c, ...patch } : c)) })

  return (
    <div className="card">
      <h2>
        <span className="dot" /> Bulmaca Editörü
      </h2>
      <label className="label">Video Başlığı</label>
      <input type="text" value={crossword.title} onChange={(e) => setCrossword({ ...crossword, title: e.target.value })} />
      <p className="hint">
        Izgara otomatik dizilir: {validation.validation.rows}×{validation.validation.cols} ·{' '}
        {validation.validation.entries.length} kelime yerleşti.
      </p>
      {validation.validation.unplaced.length > 0 ? (
        <ul className="warn-list">
          {validation.validation.unplaced.map((u, i) => (
            <li key={i}>Yerleşemedi (videoda gösterilmez): {u}</li>
          ))}
        </ul>
      ) : null}
      {validation.clues.map((c, i) => (
        <div className="c-item" key={c.id}>
          <div className="head">
            <span className="num">{c.number || i + 1}</span>
            <select
              style={{ width: 110 }}
              value={c.direction}
              onChange={(e) => patchClue(c.id, { direction: e.target.value as 'across' | 'down' })}
            >
              <option value="across">Yatay</option>
              <option value="down">Dikey</option>
            </select>
            <div style={{ flex: 1 }} />
            <button
              className="btn small"
              disabled={crossword.clues.length <= 4}
              onClick={() => setCrossword({ ...crossword, clues: crossword.clues.filter((x) => x.id !== c.id) })}
            >
              Sil
            </button>
          </div>
          <label className="label">İpucu</label>
          <input type="text" value={c.clue} onChange={(e) => patchClue(c.id, { clue: e.target.value })} />
          <label className="label">Cevap (kelime)</label>
          <input
            type="text"
            value={c.answer}
            onChange={(e) => patchClue(c.id, { answer: e.target.value.toUpperCase() })}
            style={{ textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.08em' }}
          />
        </div>
      ))}
      <button
        className="btn block"
        disabled={crossword.clues.length >= 12}
        onClick={() =>
          setCrossword({
            ...crossword,
            clues: [
              ...crossword.clues,
              {
                id: uid(),
                direction: crossword.clues.length % 2 === 0 ? 'across' : 'down',
                number: 0,
                clue: 'Yeni ipucu',
                answer: 'YENI'
              }
            ]
          })
        }
      >
        + Kelime Ekle
      </button>
    </div>
  )
}
