import Icon from '../../shared/icons'

const ACTIONS = [
  { page: 'classes', icon: 'plus', title: 'Create a class', text: 'Get a join code and QR code for students.' },
  { page: 'lessons', icon: 'clipboard', title: 'Assign a lesson', text: 'Set a module, mini-lesson, or quiz with a due date.' },
  { page: 'students', icon: 'users', title: 'Check on students', text: 'See progress, quiz averages, and who needs help.' },
  { page: 'links', icon: 'link', title: 'Share a link', text: 'Add a trusted article or video for the class.' },
]

export default function Dashboard({
  user,
  classes,
  classesLoading,
  classesError,
  setPage
}) {
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there'

  return (
    <>
      <div className="t-page-header">
        <div>
          <h1>Welcome back, {firstName}</h1>
          <p>Your classes at a glance, plus shortcuts to what you do most.</p>
        </div>
        <button className="t-btn t-btn-green" onClick={() => setPage('lessons')}>
          Assign a lesson
        </button>
      </div>

      <div className="t-overview">
        <section className="t-card" aria-labelledby="t-classes-title">
          <div className="t-card-top">
            <h2 id="t-classes-title">Your classes</h2>
            {classes.length > 0 && (
              <button className="t-btn t-btn-outline t-btn-small" onClick={() => setPage('classes')}>
                Manage classes
              </button>
            )}
          </div>
          {classesLoading && <p className="t-gray">Loading your classes…</p>}
          {classesError && <p role="alert" className="alert">{classesError}</p>}
          {!classesLoading && !classesError && classes.length === 0 && (
            <div className="t-nothing-here">
              <strong>Start by creating a class</strong>
              <p>You'll get a code students enter to join.</p>
              <button className="t-btn t-btn-green" onClick={() => setPage('classes')}>
                Create a class
              </button>
            </div>
          )}
          {classes.map((classItem) => (
            <div className="t-row" key={classItem._id}>
              <div className="t-initials">
                {classItem.name?.charAt(0)?.toUpperCase() || 'C'}
              </div>
              <div className="t-row-text">
                <div className="t-row-title">{classItem.name}</div>
                <div className="t-row-subtitle">
                  Join code <span className="t-code">{classItem.enrollmentCode}</span>
                </div>
              </div>
              <span className={(classItem.status || 'active') === 'active' ? 'chip ok' : 'chip'}>
                {(classItem.status || 'active').replace(/^\w/, c => c.toUpperCase())}
              </span>
            </div>
          ))}
        </section>

        <section className="t-card" aria-labelledby="t-actions-title">
          <h2 id="t-actions-title">Shortcuts</h2>
          <ul className="t-actions">
            {ACTIONS.map(action => (
              <li key={action.page}>
                <button type="button" onClick={() => setPage(action.page)}>
                  <span className="t-action-icon"><Icon name={action.icon} /></span>
                  <span className="t-action-text">
                    <strong>{action.title}</strong>
                    <small>{action.text}</small>
                  </span>
                  <Icon name="chevron" size={18} className="t-action-go" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
