import { useEffect, useState } from 'react'
import { saveTastes } from '../lib/account'
import { QUESTIONS, type Tastes } from '../lib/taste'
import { IconClose } from './Icons'

/**
 * The taste test, one question a screen. Every question can be skipped; whatever was
 * answered is saved at the end. Opened on its own after sign-up and again from Ayarlar.
 */
export function TasteQuiz({ initial, partnerName, onClose }: { initial?: Tastes | null; partnerName?: string; onClose: () => void }) {
  const [step, setStep] = useState(-1)
  const [answers, setAnswers] = useState<Record<string, string[]>>(initial?.answers ?? {})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const question = step >= 0 ? QUESTIONS[step] : null
  const picked = question ? answers[question.id] ?? [] : []
  const last = step === QUESTIONS.length - 1

  const toggle = (id: string) => {
    if (!question) return
    const next = question.single ? (picked.includes(id) ? [] : [id]) : picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]
    setAnswers({ ...answers, [question.id]: next })
  }

  const finish = async () => {
    setSaving(true)
    setError('')
    try {
      // Only the current questions' answers are kept.
      const clean: Record<string, string[]> = {}
      for (const q of QUESTIONS) {
        const ids = (answers[q.id] ?? []).filter((id) => q.options.some((o) => o.id === id))
        if (ids.length > 0) clean[q.id] = ids
      }
      await saveTastes({ v: 1, answers: clean, at: new Date().toISOString() })
      onClose()
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  const next = () => (last ? void finish() : setStep(step + 1))

  return (
    <div className="session quiz" role="dialog" aria-modal="true" aria-label="Zevk testi">
      <header className="session__head">
        <button className="icon-btn" aria-label="Testi kapat" onClick={onClose}><IconClose /></button>
        <div className="session__title">
          <h1>Zevk testi</h1>
          <p className="num">{question ? `${step + 1} / ${QUESTIONS.length}` : `${QUESTIONS.length} kısa soru`}</p>
        </div>
        <span className="icon-btn icon-btn--spacer" />
      </header>
      <div className="track" aria-hidden>
        <span style={{ transform: `scaleX(${question ? (step + 1) / QUESTIONS.length : 0})` }} />
      </div>

      {!question ? (
        <div className="session__body session__body--center">
          <div className="ready__text">
            <h1 className="ready__title">Neleri seversin?</h1>
            <p className="ready__sub">
              {QUESTIONS.length} kısa soru, bir dakika sürer. {partnerName ? `${partnerName} ile ` : 'Eşinle '}
              ortak zevkleriniz çıkarılır; desteler ve öneriler ikinize göre gelir.
            </p>
          </div>
          <div className="stack">
            <button className="btn btn--primary btn--big" onClick={() => setStep(0)}>Başlayalım</button>
            <button className="btn btn--text" onClick={onClose}>Sonra</button>
          </div>
        </div>
      ) : (
        <div className="session__body quiz__body" key={question.id}>
          <div className="quiz__q">
            <h2 className="quiz__title">{question.title}</h2>
            <p className="quiz__hint">{question.hint}</p>
          </div>
          <div className="chips chips--center quiz__options" role="group" aria-label={question.title}>
            {question.options.map((o) => (
              <button
                key={o.id}
                role={question.single ? 'radio' : 'checkbox'}
                aria-checked={picked.includes(o.id)}
                className="chip chip--pick"
                onClick={() => toggle(o.id)}
              >
                {o.label}
              </button>
            ))}
          </div>
          {error && <p className="quiz__error" role="alert">{error}</p>}
          <div className="quiz__nav">
            <button className="btn btn--ghost" disabled={saving} onClick={() => setStep(step - 1)}>Geri</button>
            <button className="btn btn--primary" disabled={saving} onClick={next}>
              {saving ? 'Kaydediliyor…' : last ? 'Bitir' : picked.length === 0 ? 'Geç' : 'İleri'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
