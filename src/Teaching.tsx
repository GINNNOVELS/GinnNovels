import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from './lib/supabase'

type CourseOption = { id: string, title: string }
type Account = { user_id: string, email: string, full_name: string | null }
type Assignment = { teacher_id: string, course_id: string }

export function TeacherManagement({ courses }: { courses: CourseOption[] }) {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [accountId, setAccountId] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!supabase) return
    let active = true
    void Promise.all([
      supabase.rpc('admin_list_access_accounts'),
      supabase.from('teacher_courses').select('teacher_id, course_id'),
    ]).then(([accountResult, assignmentResult]) => {
      if (!active) return
      setLoading(false)
      if (accountResult.error || assignmentResult.error) {
        setMessage('No se pudieron cargar las cuentas y sus asignaciones.')
        return
      }
      setAccounts((accountResult.data ?? []).filter((account: Account) => account.user_id && account.email))
      setAssignments(assignmentResult.data ?? [])
    })
    return () => { active = false }
  }, [])

  const account = accounts.find((candidate) => candidate.user_id === accountId)
  const isTeacher = assignments.some((assignment) => assignment.teacher_id === accountId)

  const save = async (courseIds: string[]) => {
    if (!supabase || !account || saving) return
    setSaving(true)
    setMessage('')
    const { error } = await supabase.rpc('admin_set_teacher', {
      target_user_id: account.user_id,
      assigned_course_ids: courseIds,
    })
    setSaving(false)
    if (error) {
      setMessage(error.message)
      return
    }
    setAssignments((existing) => [
      ...existing.filter((assignment) => assignment.teacher_id !== accountId),
      ...courseIds.map((courseId) => ({ teacher_id: accountId, course_id: courseId })),
    ])
    setSelected(courseIds)
    setMessage(courseIds.length ? 'Cursos asignados al profesor.' : 'Rol de profesor retirado.')
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (selected.length) void save(selected)
  }

  return (
    <div className="admin-access-panel">
      <section className="admin-editor">
        <div className="admin-editor-heading"><h2>Asignar profesores</h2></div>
        {loading ? <p role="status">Cargando cuentas…</p> : (
          <form onSubmit={submit}>
            <fieldset className="teacher-assignment-fields" disabled={saving}>
              <div className="admin-form-grid">
                <label>Cuenta registrada
                  <select required value={accountId} onChange={(event) => {
                    const id = event.target.value
                    setAccountId(id)
                    setSelected(assignments.filter((assignment) => assignment.teacher_id === id).map((assignment) => assignment.course_id))
                    setMessage('')
                  }}>
                    <option value="">Selecciona una cuenta</option>
                    {accounts.map((person) => (
                      <option key={person.user_id} value={person.user_id}>
                        {person.email}{assignments.some((assignment) => assignment.teacher_id === person.user_id) ? ' · Profesor' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {account && (
                <fieldset className="teacher-course-options">
                  <legend>Cursos a cargo</legend>
                  {courses.map((course) => (
                    <label key={course.id}>
                      <input type="checkbox" checked={selected.includes(course.id)} onChange={(event) => {
                        setSelected(event.target.checked ? [...selected, course.id] : selected.filter((id) => id !== course.id))
                      }} />
                      {course.title}
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="admin-export-actions">
                <button className="button" disabled={!account || selected.length === 0}>{saving ? 'Guardando…' : 'Guardar asignación'}</button>
                {isTeacher && <button className="button ghost" type="button" onClick={() => void save([])}>Retirar rol de profesor</button>}
              </div>
            </fieldset>
          </form>
        )}
        {message && <p className="admin-status" role="status">{message}</p>}
      </section>
    </div>
  )
}

type TeachingCourse = { course_id: string, title: string, student_count: number }
type EnrolledStudent = { student_id: string, full_name: string | null, enrolled_at: string }

export function TeacherDashboard() {
  const [courses, setCourses] = useState<TeachingCourse[] | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.rpc('teacher_list_courses').then(({ data, error }) => {
      if (!active) return
      setError(Boolean(error))
      setCourses(data ?? [])
      setSelectedId(data?.[0]?.course_id ?? '')
    })
    return () => { active = false }
  }, [])

  const selected = courses?.find((course) => course.course_id === selectedId)
  return (
    <section className="admin-page">
      <header className="admin-hero"><div><h1>Panel docente</h1><p>Consulta los cursos a tu cargo y sus inscripciones.</p></div></header>
      <div className="admin-access-panel">
        {error && <p role="alert">No se pudieron cargar tus cursos.</p>}
        {!courses && <p role="status">Cargando cursos…</p>}
        {courses?.length === 0 && !error && <p>Aún no tienes cursos asignados.</p>}
        {selected && (
          <>
            <div className="admin-editor admin-form-grid">
              <label>Curso a cargo
                <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                  {courses?.map((course) => <option key={course.course_id} value={course.course_id}>{course.title}</option>)}
                </select>
              </label>
            </div>
            <TeacherRoster key={selectedId} course={selected} />
          </>
        )}
      </div>
    </section>
  )
}

function TeacherRoster({ course }: { course: TeachingCourse }) {
  const [students, setStudents] = useState<EnrolledStudent[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.rpc('teacher_list_students', { target_course_id: course.course_id }).then(({ data, error }) => {
      if (!active) return
      setError(Boolean(error))
      setStudents(data ?? [])
    })
    return () => { active = false }
  }, [course.course_id])

  return (
    <section className="admin-students">
      <div className="admin-editor-heading"><h2>{course.title}</h2><span>{students?.length ?? course.student_count} inscripciones</span></div>
      {error && <p role="alert">No se pudieron cargar las inscripciones.</p>}
      {!students && <p role="status">Cargando inscripciones…</p>}
      {students?.length === 0 && !error && <p>Este curso aún no tiene inscripciones.</p>}
      {students?.map((student) => (
        <article key={student.student_id}>
          <div><strong>{student.full_name || 'Sin nombre'}</strong></div>
          <div>Inscripción: {new Date(student.enrolled_at).toLocaleDateString('es-MX')}</div>
        </article>
      ))}
    </section>
  )
}
