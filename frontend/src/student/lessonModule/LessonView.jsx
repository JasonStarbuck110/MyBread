import { useState } from 'react'
import '../lessons.css'
import '../lessonView.css'

export default function LessonView({ lesson, mode = 'mini', sectionIndex = 0, walletStatus, onRetryWallet, onResult, onMiniComplete, onBack, onRetry}) {
  const [phase, setPhase] = useState('reading')
  const [choice, setChoice] = useState(null)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [submittedAnswers, setSubmittedAnswers] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const screen = lesson.screens?.[sectionIndex]
  const check = screen?.checkQuestion
  const correct = check && choice === check.correct
  const questions = lesson.questions || []
  const pass = lesson.passingCorrect || Math.ceil(questions.length * 0.8)
  const goTop = () => window.scrollTo(0, 0)
  const moduleLabel = `Module ${String(lesson.id).padStart(2, '0')}`
  const cleanTitle = title => String(title || '').replace(/^\s*\d+\.\d+\s*[—–-]\s*/, '')
  const isTakeaway = text => /^key takeaway:/i.test(text)
  const finish = async () => {
    const selected = questions.map((_, i) => answers[i])

    if (selected.some(answer => !Number.isInteger(answer))) return

    setSubmittedAnswers(selected)
    setError('')
    setSubmitting(true)

    try {
      const serverResult = await onResult(lesson.id, selected)
      setResult(serverResult)
      goTop()
    } catch (err) {
      setError(err.message || 'Could not submit quiz')
    } finally {
      setSubmitting(false)
    }
  }

  const finishMini = async () => {
    if (check && !correct) return

    setError('')
    setSubmitting(true)

    try {
      await onMiniComplete(lesson.id, sectionIndex, choice)
      onBack()
    } catch (err) {
      setError(err.message || 'Could not save mini-lesson completion')
    } finally {
      setSubmitting(false)
    }
  }

  const pageTitle = mode === 'quiz'
    ? (result ? (result.passed ? 'Module passed' : 'Try again') : 'Module quiz')
    : cleanTitle(screen?.title) || 'Mini-lesson'
  const pageHelper = mode === 'quiz'
    ? (result ? '' : `Pass with ${pass} out of ${questions.length} correct.`)
    : phase === 'reading'
      ? 'Read this mini-lesson, then answer its knowledge check.'
      : 'Answer correctly to complete this mini-lesson.'

  return <div className="lessons-page lv">
    <button type="button" className="lv-back" onClick={onBack}>← Back to modules</button>
    <header className="page-head">
      <div className="learning-path-label">
        {mode === 'quiz' ? `${moduleLabel.toUpperCase()} QUIZ` : `MINI-LESSON ${lesson.id}.${sectionIndex + 1}`}
      </div>
      <h1>{pageTitle}</h1>
      {pageHelper && <p>{pageHelper}</p>}
    </header>

    {mode === 'mini' ? !screen ? <section className="module-card"><div className="lv-card-body">Mini-lesson not found.</div></section> : phase === 'reading' ? <section className="module-card">
      <div className="lv-card-head">
        <span className="module-eyebrow">{moduleLabel.toUpperCase()}</span>
        <strong className="module-title">{lesson.title}</strong>
        <small>Reading {lesson.id}.{sectionIndex + 1}</small>
      </div>
      <article className="lv-card-body lv-reading">
        {(screen.sections || []).map((section, index) => <section key={index}>
          {section.title && section.title !== screen.title && <h2>{cleanTitle(section.title)}</h2>}
          {(section.reading || []).map((paragraph, i) => isTakeaway(paragraph)
            ? <div key={i} className="lv-takeaway"><p><strong>Key takeaway:</strong>{paragraph.replace(/^key takeaway:/i, '')}</p></div>
            : <p key={i}>{paragraph}</p>)}
          {!!section.sources?.length && <div className="lv-sources"><strong>Sources</strong><ul>{section.sources.map((source, i) => <li key={i}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul></div>}
        </section>)}
      </article>
      <div className="lv-actions">
        <button type="button" className="lesson-btn lv-btn-secondary" onClick={onBack}>Back to modules</button>
        <button type="button" className="lesson-btn" onClick={() => { setPhase('check'); goTop() }}>{check ? 'Knowledge check' : 'Complete mini-lesson'}</button>
      </div>
    </section> : <section className="module-card">
      <div className="lv-card-head">
        <span className="module-eyebrow">{moduleLabel.toUpperCase()}</span>
        <strong className="module-title">{lesson.title}</strong>
        <small>Knowledge check {lesson.id}.{sectionIndex + 1}</small>
      </div>
      <div className="lv-card-body">
        {check ? <fieldset className="lv-question">
          <legend>{check.question}</legend>
          {check.answers.map((answer, i) => <label key={i} className={'lv-answer' + (choice === i ? ' lv-selected' : '')}>
            <input type="radio" name={`check-${lesson.id}-${sectionIndex}`} checked={choice === i} onChange={() => setChoice(i)} />
            <span>{answer}</span>
          </label>)}
        </fieldset> : <p>No check question was provided for this mini-lesson.</p>}
        {choice !== null && <p role="status" className={'lv-feedback' + (correct ? '' : ' lv-retry')}>{correct ? check.explanation : 'Not quite. Review the reading and try another answer.'}</p>}
        {error && <p role="alert" className="lv-error">{error}</p>}
      </div>
      <div className="lv-actions">
        <button type="button" className="lesson-btn lv-btn-secondary" onClick={() => { setPhase('reading'); goTop() }}>Back to reading</button>
        <button type="button" className="lesson-btn" disabled={submitting || (Boolean(check) && !correct)} onClick={finishMini}>
          {submitting ? 'Saving...' : 'Complete mini-lesson'}
        </button>
      </div>
    </section> : result ? <section className="module-card">
      <div className="lv-card-head">
        <span className="module-eyebrow">{moduleLabel.toUpperCase()}</span>
        <strong className="module-title">{lesson.title}</strong>
        <small>{result.correct}/{result.total} correct ({result.percent}%) · Passing score {pass}/{questions.length}</small>
      </div>
      <div className="lv-card-body">
        {result.passed && <>
          <p className="lv-result-note">
            {result.xpAwarded > 0
              ? `Earned ${result.xpAwarded} EXP.`
              : 'EXP for this module has already been earned.'}
          </p>
          <p className="lv-feedback" role="status" aria-live="polite">
            <strong>Investing wallet: </strong>
            {walletStatus?.message || 'Checking module reward…'}
          </p>
          {walletStatus?.state === 'error' && submittedAnswers && <div style={{ marginTop: 12 }}>
            <button type="button" className="lesson-btn" onClick={() => onRetryWallet(lesson.id, submittedAnswers)}>Retry wallet credit</button>
          </div>}
        </>}
        {error && <p role="alert" className="lv-error">{error}</p>}
        <ol className="lv-review">{questions.map((q, i) =>
          <li key={q.id || i}>
            <strong>{i + 1}. {answers[i] === q.correct ? 'Correct' : 'Incorrect'}</strong>
            {q.explanation || `Correct answer: ${q.answers[q.correct]}`}
          </li>)}
        </ol>
      </div>
      <div className="lv-actions">
        <button
          type="button"
          className="lesson-btn"
          onClick={
            result.passed ? onBack : () => {
              onRetry?.()
              setAnswers({})
              setResult(null)
              setSubmittedAnswers(null)
              setError('')
              goTop()
            }
          }
        >
          {result.passed ? 'Back to modules' : 'Retry quiz'}
        </button>
      </div>
    </section> : <section className="module-card">
      <div className="lv-card-head">
        <span className="module-eyebrow">{moduleLabel.toUpperCase()}</span>
        <strong className="module-title">{lesson.title}</strong>
        <small>{questions.length} questions · {pass} correct to pass</small>
      </div>
      <div className="lv-card-body">
        {questions.map((q, i) => <fieldset key={q.id || i} className="lv-question">
          <legend>{i + 1}. {q.question}</legend>
          {q.answers.map((answer, j) => <label key={j} className={'lv-answer' + (answers[i] === j ? ' lv-selected' : '')}>
            <input type="radio" name={`quiz-${lesson.id}-${i}`} checked={answers[i] === j} onChange={() => setAnswers(old => ({ ...old, [i]: j }))} />
            <span>{answer}</span>
          </label>)}
        </fieldset>)}
        {error && <p role="alert" className="lv-error">{error}</p>}
      </div>
      <div className="lv-actions">
        <button type="button" className="lesson-btn lv-btn-secondary" onClick={onBack}>Back to modules</button>
        <button type="button" className="lesson-btn" disabled={submitting || questions.some((_, i) => answers[i] === undefined)} onClick={finish}>{submitting ? 'Submitting…' : 'Submit quiz'}</button>
      </div>
    </section>}
  </div>
}