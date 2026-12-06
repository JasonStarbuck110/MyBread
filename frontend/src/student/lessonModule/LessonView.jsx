import { useState } from 'react'
import Icon from '../../shared/icons'
import '../lessonView.css'

export default function LessonView({ lesson, mode = 'mini', sectionIndex = 0, walletStatus, onRetryWallet, onResult, onMiniComplete, onBack, onRetry}) {
  const [phase, setPhase] = useState('reading')
  const [choice, setChoice] = useState(null)
  const [checkedChoice, setCheckedChoice] = useState(null)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [submittedAnswers, setSubmittedAnswers] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const screen = lesson.screens?.[sectionIndex]
  const check = screen?.checkQuestion
  const checked = checkedChoice !== null && checkedChoice === choice
  const correct = Boolean(check) && checked && choice === check.correct
  const questions = lesson.questions || []
  const pass = lesson.passingCorrect || Math.ceil(questions.length * 0.8)
  const goTop = () => window.scrollTo(0, 0)
  const cleanTitle = title => String(title || '').replace(/^\s*\d+\.\d+\s*[:—–-]\s*/, '')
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

  const answeredCount = questions.filter((_, i) => answers[i] !== undefined).length
  const crumb = mode === 'quiz'
    ? `Module ${lesson.id} quiz`
    : `Mini-lesson ${lesson.id}.${sectionIndex + 1} of ${lesson.screens?.length ?? 0}`
  const pageTitle = mode === 'quiz'
    ? (result ? (result.passed ? 'You passed' : 'Not quite yet') : lesson.title)
    : cleanTitle(screen?.title) || 'Mini-lesson'

  return <div className="lv">
    <div className="lv-top">
      <button type="button" className="lv-back" onClick={onBack}>
        <Icon name="chevron" size={18} className="lv-back-icon" />
        Lessons
      </button>
      <span className="lv-crumb">{lesson.title}</span>
    </div>

    <header className="lv-head">
      <p className="lv-kicker">{crumb}</p>
      <h1>{pageTitle}</h1>
      {mode === 'quiz' && !result && <p className="lv-sub">{questions.length} questions. Get {pass} right to pass.</p>}
      {mode === 'quiz' && result && <p className="lv-sub">
        <strong className="num">{result.correct} of {result.total}</strong> correct ({result.percent}%). You need {pass} to pass.
      </p>}
      {mode === 'mini' && screen && <ol className="lv-steps" aria-label="Mini-lesson steps">
        <li className={phase === 'reading' ? 'on' : 'done'} aria-current={phase === 'reading' ? 'step' : undefined}>Read</li>
        <li className={phase === 'check' ? 'on' : ''} aria-current={phase === 'check' ? 'step' : undefined}>Check your understanding</li>
      </ol>}
    </header>

    {mode === 'mini' ? !screen ? <section className="lv-card"><p>This mini-lesson could not be found.</p></section> : phase === 'reading' ? <section className="lv-card">
      <article className="lv-reading">
        {(screen.sections || []).map((section, index) => <section key={index}>
          {section.title && section.title !== screen.title && <h2>{cleanTitle(section.title)}</h2>}
          {(section.reading || []).map((paragraph, i) => isTakeaway(paragraph)
            ? <aside key={i} className="lv-takeaway"><strong>Key takeaway</strong><p>{paragraph.replace(/^key takeaway:\s*/i, '')}</p></aside>
            : <p key={i}>{paragraph}</p>)}
          {!!section.sources?.length && <div className="lv-sources"><strong>Sources</strong><ul>{section.sources.map((source, i) => <li key={i}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul></div>}
        </section>)}
      </article>
      <div className="lv-actions">
        <button type="button" className="btn ghost" onClick={onBack}>Back to lessons</button>
        <button type="button" className="btn" onClick={() => { setPhase('check'); goTop() }}>{check ? 'Check your understanding' : 'Mark complete'}</button>
      </div>
    </section> : <section className="lv-card">
      {check ? <fieldset className="lv-question">
        <legend>{check.question}</legend>
        {check.answers.map((answer, i) => <label key={i} className={'lv-answer' + (choice === i ? (checked ? (correct ? ' lv-correct' : ' lv-wrong') : ' lv-selected') : '')}>
          <input type="radio" name={`check-${lesson.id}-${sectionIndex}`} checked={choice === i} disabled={correct} onChange={() => setChoice(i)} />
          <span>{answer}</span>
        </label>)}
      </fieldset> : <p>This mini-lesson has no check question.</p>}
      {checked && <p role="status" className={'lv-feedback' + (correct ? '' : ' lv-retry')}>
        <strong>{correct ? 'Correct.' : 'Not quite.'}</strong> {correct ? check.explanation : 'Look back at the reading and try another answer.'}
      </p>}
      {error && <p role="alert" className="alert lv-gap">{error}</p>}
      <div className="lv-actions">
        <button type="button" className="btn ghost" onClick={() => { setPhase('reading'); goTop() }}>Back to reading</button>
        {check && !correct
          ? <button type="button" className="btn" disabled={choice === null || checked} onClick={() => setCheckedChoice(choice)}>Submit answer</button>
          : <button type="button" className="btn" disabled={submitting} onClick={finishMini}>
            {submitting ? 'Saving…' : 'Complete mini-lesson'}
          </button>}
      </div>
    </section> : result ? <section className="lv-card">
      {result.passed && <div className="lv-rewards">
        <p className="lv-reward-line">
          {result.xpAwarded > 0 ? <><strong>+{result.xpAwarded} XP</strong> added to your level.</> : 'You already earned the XP for this module.'}
        </p>
        <p className="lv-reward-line" role="status" aria-live="polite">
          {walletStatus?.message || 'Checking your cash reward…'}
        </p>
        {walletStatus?.state === 'error' && submittedAnswers && <button type="button" className="btn small" onClick={() => onRetryWallet(lesson.id, submittedAnswers)}>Try the cash reward again</button>}
      </div>}
      {error && <p role="alert" className="alert lv-gap">{error}</p>}
      <h2 className="lv-review-title">Your answers</h2>
      <ol className="lv-review">{questions.map((q, i) => {
        const right = answers[i] === q.correct
        return <li key={q.id || i} className={right ? 'is-right' : 'is-wrong'}>
          <span className="lv-review-mark" aria-hidden="true"><Icon name={right ? 'check' : 'close'} size={14} /></span>
          <div>
            <strong>{q.question}</strong>
            <span className="visually-hidden">{right ? 'Correct.' : 'Incorrect.'}</span>
            <p>{q.explanation || `Correct answer: ${q.answers[q.correct]}`}</p>
          </div>
        </li>
      })}</ol>
      <div className="lv-actions">
        {!result.passed && <button type="button" className="btn ghost" onClick={onBack}>Back to lessons</button>}
        <button
          type="button"
          className="btn"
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
          {result.passed ? 'Back to lessons' : 'Retake quiz'}
        </button>
      </div>
    </section> : <section className="lv-card">
      {questions.map((q, i) => <fieldset key={q.id || i} className="lv-question">
        <legend><span className="lv-qnum">Question {i + 1} of {questions.length}</span>{q.question}</legend>
        {q.answers.map((answer, j) => <label key={j} className={'lv-answer' + (answers[i] === j ? ' lv-selected' : '')}>
          <input type="radio" name={`quiz-${lesson.id}-${i}`} checked={answers[i] === j} onChange={() => setAnswers(old => ({ ...old, [i]: j }))} />
          <span>{answer}</span>
        </label>)}
      </fieldset>)}
      {error && <p role="alert" className="alert lv-gap">{error}</p>}
      <div className="lv-actions lv-actions-sticky">
        <span className="lv-answered num">{answeredCount} of {questions.length} answered</span>
        <button type="button" className="btn" disabled={submitting || questions.some((_, i) => answers[i] === undefined)} onClick={finish}>{submitting ? 'Submitting…' : 'Submit quiz'}</button>
      </div>
    </section>}
  </div>
}
