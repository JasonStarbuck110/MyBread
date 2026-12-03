import { useState } from 'react'
import {
  allMinisComplete,
  hasCompletedMini,
  moduleMiniCount
} from '../lessonModule/moduleProgress'
import Icon from '../../shared/icons'
import '../lessons.css'

// "1.1: Introduction to Investing" -> "Introduction to Investing"
const cleanTitle = title => String(title || '').replace(/^\s*\d+\.\d+\s*[:—–-]\s*/, '')

function shortDate(date) {
  if (!date) return null
  const parsed = new Date(`${String(date).slice(0, 10)}T12:00:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function AssignmentTags({ assignments, id, index, kind }) {
  const matches = assignments.filter(assignment =>
    Number(assignment.moduleId) === Number(id) &&
    assignment.kind === kind &&
    (kind !== 'mini' || Number(assignment.sectionIndex) === index)
  )
  if (matches.length === 0) return null

  return matches.map(assignment => {
    const done = ['rewarded', 'completed', 'previously_completed'].includes(assignment.completionStatus)
    const due = shortDate(assignment.dueDate)
    return (
      <span key={assignment._id} className={done ? 'chip ok' : 'chip next'}>
        {done ? 'Assignment done' : `Assigned${due ? `, due ${due}` : ''}`}
      </span>
    )
  })
}

export default function Lessons({
  lessons,
  miniProgress,
  onOpenMini,
  onOpenQuiz,
  assignments = [],
  assignmentsError = ''
}) {
  const firstOpen = lessons.find(l => l.status === 'next')?.id ?? lessons[0]?.id
  const [openModules, setOpenModules] = useState(firstOpen ? [firstOpen] : [])
  const passed = lessons.filter(l => l.status === 'done').length

  const toggle = id => {
    setOpenModules(previous =>
      previous.includes(id)
        ? previous.filter(moduleId => moduleId !== id)
        : [...previous, id]
    )
  }

  return (
    <div className="lessons-page">
      <header className="page-head">
        <h1>Lessons</h1>
        <p>
          Each module has short mini-lessons with a quick check, then a 5&#8209;question quiz.
          Get 4 right to pass and unlock the next module.
        </p>
        <p className="lessons-summary"><strong>{passed} of {lessons.length}</strong> modules passed</p>
        {assignmentsError && <p role="alert" className="alert">{assignmentsError}</p>}
      </header>

      <ol className="module-list">
        {lessons.map(lesson => {
          const count = moduleMiniCount(lesson, miniProgress)
          const total = lesson.screens.length
          const isOpen = openModules.includes(lesson.id)
          const moduleLocked = lesson.status === 'todo'
          const quizUnlocked = !moduleLocked && allMinisComplete(lesson, miniProgress)
          const hasAttempts = Number.isFinite(lesson.attemptCount) && lesson.attemptCount > 0
          const state = lesson.status === 'done' ? 'done' : moduleLocked ? 'locked' : 'next'
          const panelId = `module-${lesson.id}-contents`

          return (
            <li key={lesson.id} className={`module-card is-${state}`}>
              <span className="module-step" aria-hidden="true">
                {state === 'done' ? <Icon name="check" size={18} /> : state === 'locked' ? <Icon name="lock" size={16} /> : lesson.id}
              </span>
              <div className="module-body">
                <button
                  type="button"
                  className="module-heading"
                  onClick={() => toggle(lesson.id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                >
                  <span className="module-heading-text">
                    <span className="module-title">
                      <span className="visually-hidden">Module {lesson.id}: </span>
                      {lesson.title}
                    </span>
                    <span className="module-meta">
                      <span className={state === 'done' ? 'chip ok' : state === 'next' ? 'chip next' : 'chip'}>
                        {state === 'done' ? 'Passed' : state === 'next' ? 'Up next' : 'Locked'}
                      </span>
                      <span className="module-count">{count} of {total} mini-lessons</span>
                      <AssignmentTags assignments={assignments} id={lesson.id} index={null} kind="module" />
                    </span>
                    <span className="module-bar" aria-hidden="true">
                      {lesson.screens.map((_, i) => (
                        <span key={i} className={hasCompletedMini(miniProgress, lesson.id, i) ? 'on' : ''} />
                      ))}
                    </span>
                  </span>
                  <Icon name="chevron" size={20} className="module-toggle" />
                </button>

                {isOpen && (
                  <div className="module-contents" id={panelId}>
                    {moduleLocked && (
                      <p className="module-locked-note">Pass the Module {lesson.id - 1} quiz to unlock this module.</p>
                    )}
                    <ul className="module-items">
                      {(lesson.screens || []).map((screen, index) => {
                        const complete = hasCompletedMini(miniProgress, lesson.id, index)
                        const unlocked = !moduleLocked && (index === 0 || hasCompletedMini(miniProgress, lesson.id, index - 1))
                        const current = unlocked && !complete
                        return (
                          <li className={`module-item${current ? ' is-current' : ''}${!unlocked ? ' is-locked' : ''}`} key={index}>
                            <span className={`module-item-mark${complete ? ' is-done' : ''}`} aria-hidden="true">
                              {complete ? <Icon name="check" size={14} /> : !unlocked ? <Icon name="lock" size={13} /> : `${lesson.id}.${index + 1}`}
                            </span>
                            <span className="module-item-text">
                              <strong>{cleanTitle(screen.title)}</strong>
                              <small>
                                {complete ? 'Completed' : unlocked ? 'Ready to start' : 'Finish the one before it first'}
                              </small>
                              <span className="module-item-tags">
                                <AssignmentTags assignments={assignments} id={lesson.id} index={index} kind="mini" />
                              </span>
                            </span>
                            {unlocked && (
                              <button
                                type="button"
                                className={complete ? 'btn ghost small' : 'btn small'}
                                onClick={() => onOpenMini(lesson.id, index)}
                                aria-label={`${complete ? 'Review' : 'Start'} ${cleanTitle(screen.title)}`}
                              >
                                {complete ? 'Review' : 'Start'}
                              </button>
                            )}
                          </li>
                        )
                      })}
                    </ul>

                    <div className={`module-quiz${quizUnlocked && lesson.status !== 'done' ? ' is-ready' : ''}`}>
                      <span className="module-item-text">
                        <strong>Module {lesson.id} quiz</strong>
                        <small>
                          {lesson.status === 'done'
                            ? 'Passed. Retake any time to practice.'
                            : quizUnlocked
                              ? '5 questions. Get 4 right to pass.'
                              : `Unlocks after all ${total} mini-lessons.`}
                        </small>
                        {hasAttempts && (
                          <span className="module-quiz-scores">
                            {Number.isFinite(lesson.bestScore) && <span>Best <strong>{lesson.bestScore}%</strong></span>}
                            {Number.isFinite(lesson.latestScore) && <span>Last <strong>{lesson.latestScore}%</strong></span>}
                            <span>{lesson.attemptCount} {lesson.attemptCount === 1 ? 'attempt' : 'attempts'}</span>
                          </span>
                        )}
                        <span className="module-item-tags">
                          <AssignmentTags assignments={assignments} id={lesson.id} index={null} kind="quiz" />
                        </span>
                      </span>
                      <button
                        type="button"
                        className={lesson.status === 'done' ? 'btn ghost small' : 'btn small'}
                        disabled={!quizUnlocked}
                        onClick={() => onOpenQuiz(lesson.id)}
                      >
                        {lesson.status === 'done' ? 'Retake quiz' : 'Take quiz'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
