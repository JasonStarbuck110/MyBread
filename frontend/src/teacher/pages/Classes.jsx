import { useState } from 'react'
import { createClass, fetchClassStudents } from '../../shared/classes'
import ClassQRCodeModal from '../components/ClassQRCodeModal'
import Icon from '../../shared/icons'

export default function Classes({ token, classes, setClasses, classesLoading, classesError }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [qrClass, setQrClass] = useState(null)
  const [selectedClass, setSelectedClass] = useState(null)
  const [students, setStudents] = useState([])
  const [studentsLoading, setStudentsLoading] = useState(false)
  const handleCreate = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)

    try {
      const data = await createClass(token, name, description)
      const newClass = data.class || data
      setClasses(previous => [newClass, ...previous])
      setName('')
      setDescription('')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const viewStudents = async (classItem) => {
    setSelectedClass(classItem)
    setStudents([])
    setStudentsLoading(true)
    setError('')

    try {
      const data = await fetchClassStudents(token, classItem._id)
      setStudents(data.students || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setStudentsLoading(false)
    }
  }

  return (
    <>
      <div className="t-page-header">
        <div>
          <h1>Classes</h1>
          <p>Create classes, share join codes, and see who has enrolled.</p>
        </div>
      </div>
      <div className="t-card">
        <h2>Your classes</h2>
        {classesLoading && <p className="t-gray">Loading classes…</p>}
        {classesError && <p role="alert" className="alert">{classesError}</p>}
        {!classesLoading && classes.length === 0 && (
          <div className="t-nothing-here">You haven't created a class yet. Use the form below to make your first one.</div>
        )}
        {classes.map(classItem => (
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
            <div className="t-row-actions">
              <button
                className="t-btn t-btn-outline t-btn-small"
                type="button"
                onClick={() => setQrClass(classItem)}
              >
                <Icon name="qr" size={16} />
                QR code
              </button>
              <button
                className="t-btn t-btn-green t-btn-small"
                type="button"
                onClick={() => viewStudents(classItem)}
                aria-pressed={selectedClass?._id === classItem._id}
              >
                View students
              </button>
            </div>
          </div>
        ))}
      </div>
      {selectedClass && (
        <div className="t-card">
          <div className="t-card-top">
            <h2>Students in {selectedClass.name}</h2>
            <button className="t-btn t-btn-outline t-btn-small" onClick={() => setSelectedClass(null)}>
              Hide
            </button>
          </div>
          {studentsLoading && <p className="t-gray">Loading students…</p>}
          {!studentsLoading && students.length === 0 && (
            <div className="t-nothing-here">No one has joined yet. Share the join code or QR code with your class.</div>
          )}
          {students.map(student => (
            <div className="t-row" key={student._id}>
              <div className="t-initials">
                {student.name?.charAt(0)?.toUpperCase() || 'S'}
              </div>
              <div className="t-row-text">
                <div className="t-row-title">{student.name}</div>
                <div className="t-row-subtitle">{student.email}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="t-card">
        <h2 id="t-create-class">Create a class</h2>
        <p className="t-card-intro">Students join with the code we generate for it.</p>
        <form onSubmit={handleCreate} className="t-form">
          <label className="t-label" htmlFor="class-name">Class name</label>
          <input
            id="class-name"
            className="t-input"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Example: Personal Finance 101"
            maxLength={100}
            required
          />
          <label className="t-label" htmlFor="class-description">Description (optional)</label>
          <textarea
            id="class-description"
            className="t-input"
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="What will students learn?"
            maxLength={1000}
            rows={3}
          />
          {error && <p role="alert" className="alert">{error}</p>}
          <button className="t-btn t-btn-tan" type="submit" disabled={saving}>
            {saving ? 'Creating…' : 'Create class'}
          </button>
        </form>
      </div>
      {qrClass && (
        <ClassQRCodeModal
          classItem={qrClass}
          onClose={() => setQrClass(null)}
        />
      )}
    </>
  )
}