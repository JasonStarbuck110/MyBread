import { useEffect, useRef, useState } from 'react'
import Shell from '../shared/Shell'
import Icon from '../shared/icons'
import Dashboard from './pages/Dashboard'
import Students from './pages/Students'
import Lessons from './pages/Lessons'
import Stocks from './pages/Stocks'
import Links from './pages/Links'
import StudentDrawer from './components/StudentDrawer'
import { students } from './data'
import './teacher.css'
import { fetchTeacherClasses } from '../shared/classes'
import Classes from './pages/Classes'

const NAV = [
  { id: 'dashboard', label: 'Overview', icon: 'home' },
  { id: 'classes', label: 'Classes', icon: 'classes' },
  { id: 'students', label: 'Students', icon: 'users' },
  { id: 'lessons', label: 'Assignments', icon: 'clipboard' },
  { id: 'stocks', label: 'Stocks', icon: 'stocks' },
  { id: 'links', label: 'Links', icon: 'link' },
]

export default function TeacherApp({ user, token, onLogout }) {
  const [page, setPage] = useState('dashboard')
  const [selectedId, setSelectedId] = useState(null)
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [message, setMessage] = useState('')
  const timer = useRef(null)
  const [classes, setClasses] = useState([])
  const [classesLoading, setClassesLoading] = useState(true)
  const [classesError, setClassesError] = useState('')
  const student = selectedStudent || students.find(s => s.id === selectedId) || null
  const closeStudent = () => {
    setSelectedId(null)
    setSelectedStudent(null)
  }
  const goTo = (id) => {
    setPage(id)
    setSelectedId(null)
    setSelectedStudent(null)
    window.scrollTo(0, 0)
  }
  const notify = (text) => {
    setMessage(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(''), 2000)
  }

  useEffect(() => {
  const onKey = event => {
    if (event.key === 'Escape') {
      setSelectedId(null)
      setSelectedStudent(null)
    }
  }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    var cancelled = false

    const loadClasses = async () => {
      try {
        const data = await fetchTeacherClasses(token)
        if (!cancelled) setClasses(data.classes || [])
      } catch (error) {
        if (!cancelled) setClassesError(error.message)
      } finally {
        if (!cancelled) setClassesLoading(false)
      }
    }

    loadClasses()

    return () => {
      cancelled = true
    }
  }, [token])

  const shared = { openStudent: setSelectedId, notify }

  return (
    <Shell
      className="t-root"
      nav={NAV}
      active={page}
      onNavigate={goTo}
      person={{
        name: user?.name,
        detail: 'Teacher',
        action: { label: 'Log out', icon: 'logout', onClick: onLogout }
      }}
    >
        {page === 'dashboard' && (<Dashboard user={user} classes={classes} classesLoading={classesLoading} classesError={classesError} setPage={goTo} />)}
        {page === 'classes' && (<Classes token={token} classes={classes} setClasses={setClasses} classesLoading={classesLoading} classesError={classesError} />)}
        {page === 'students' && (
          <Students
            {...shared}
            openStudent={setSelectedStudent}
            token={token}
            classes={classes}
            classesLoading={classesLoading}
            classesError={classesError}
          />
        )}
        {page === 'lessons' && (
          <Lessons
            {...shared}
            token={token}
            classes={classes}
            classesLoading={classesLoading}
            classesError={classesError}
          />
        )}
        {page === 'stocks' && (
          <Stocks
            {...shared}
            openStudent={setSelectedStudent}
            token={token}
            classes={classes}
            classesLoading={classesLoading}
            classesError={classesError}
          />
        )}
        {page === 'links' && <Links token={token}/>}
      <div className={'t-overlay' + (student ? ' t-open' : '')} onClick={closeStudent} />
      <div className={'t-drawer' + (student ? ' t-open' : '')} role="dialog" aria-label="Student details" aria-hidden={!student}>
        {student && <StudentDrawer student={student} onClose={closeStudent} />}
      </div>
      <div className="toasts" role="status" aria-live="polite">
        {message && <div className="toast"><Icon name="check" size={18} /><span>{message}</span></div>}
      </div>
    </Shell>
  )
}
