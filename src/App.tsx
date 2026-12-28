import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { User as SupabaseUser } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './lib/supabase'
import type { ReportRow } from './lib/adminPdf'
import { TeacherDashboard, TeacherManagement } from './Teaching'
import {
  AudioLines,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Check,
  Clock3,
  Download,
  Feather,
  Heart,
  Image as ImageIcon,
  LockKeyhole,
  MessageCircle,
  Mic,
  Palette,
  Play,
  Radio,
  Save,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tags,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react'

type Page = 'home' | 'literary-experiences' | 'creative-experiences' | 'sound-experiences' | 'contact' | 'courses' | 'course' | 'admin' | 'teaching' | 'my-courses' | `lesson${number}`
type AuthMode = 'login' | 'signup'
type CourseId = 'watercolor' | 'ink' | 'color'
type AppRole = 'member' | 'teacher' | 'admin'
type CollaborationType = 'creative' | 'brand' | 'editorial' | 'other'

type CourseRecord = {
  id: CourseId
  title: string
  subtitle: string
  description: string
  price: number
  salePrice: number | null
  saleStartsAt: string | null
  saleEndsAt: string | null
  status: 'draft' | 'published' | 'hidden' | 'coming_soon'
  level: string
  sortOrder: number
}

type AdminStudent = {
  user_id: string | null
  email: string
  full_name: string | null
  created_at: string
  course_ids: string[]
  is_registered: boolean
}

type CommissionCalculation = {
  collaborator: string
  period: string
  sales: number
  refunds: number
  rate: number
  bonus: number
}

type FinanceReport = {
  period: string
  grossIncome: number
  refunds: number
  operatingExpenses: number
  commissions: number
  taxes: number
}

const SIGNUP_PROMPT_DISMISSED_AT = 'gn-signup-prompt-dismissed-at'
const SIGNUP_PROMPT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000
const SIGNUP_PROMPT_DELAY_MS = 8_000
const PENDING_PURCHASE_KEY = 'gn-pending-purchase'
const PURCHASES_STORAGE_BASE = 'gn-purchases'
const PROGRESS_STORAGE_BASE = 'gn-progress'
const COMMENTS_STORAGE_PREFIX = 'gn-lesson'

const userStorageKey = (base: string, userId: string) => `${base}:${userId}`

const formatMoney = (value: number) => new Intl.NumberFormat('es-MX', {
  style: 'currency', currency: 'MXN', maximumFractionDigits: 2,
}).format(Number.isFinite(value) ? value : 0)

const downloadCsv = (filename: string, rows: (string | number)[][]) => {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

const readUserJson = <T,>(base: string, userId: string, fallback: T): T => {
  if (!userId) return fallback
  try {
    return (JSON.parse(localStorage.getItem(userStorageKey(base, userId)) || 'null') as T | null) ?? fallback
  } catch {
    return fallback
  }
}

const isCourseId = (value: string | null): value is CourseId =>
  value === 'watercolor' || value === 'ink' || value === 'color'

const readPendingPurchase = (): CourseId | null => {
  const value = sessionStorage.getItem(PENDING_PURCHASE_KEY)
  return isCourseId(value) ? value : null
}

const writePendingPurchase = (id: CourseId | null) => {
  if (id) sessionStorage.setItem(PENDING_PURCHASE_KEY, id)
  else sessionStorage.removeItem(PENDING_PURCHASE_KEY)
}

const displayNameForUser = (user: SupabaseUser) => {
  const metadata = user.user_metadata as Record<string, unknown>
  const name = metadata.full_name || metadata.name || metadata.display_name
  if (typeof name === 'string' && name.trim()) return name.trim()
  return user.email?.split('@')[0] || 'Artista'
}

const authRedirectUrl = () => `${window.location.origin}/`

const friendlyAuthError = (error: unknown): string => {
  const record = error && typeof error === 'object' ? error as Record<string, unknown> : null
  const message = error instanceof Error
    ? error.message
    : typeof record?.message === 'string'
      ? record.message
      : typeof record?.details === 'string'
        ? record.details
        : String(error || '')
  const normalized = message.toLowerCase()

  if (normalized.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.'
  }
  if (normalized.includes('email not confirmed')) {
    return 'Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada o spam.'
  }
  if (normalized.includes('already registered') || normalized.includes('already been registered')) {
    return 'Ya existe una cuenta con este correo. Inicia sesión para entrar.'
  }
  if (normalized.includes('password should be at least')) {
    return 'La contraseña debe tener al menos 8 caracteres.'
  }
  if (normalized.includes('unable to validate email') || normalized.includes('invalid email')) {
    return 'Ingresa un correo electrónico válido.'
  }
  if (normalized.includes('new password should be different')) {
    return 'La nueva contraseña debe ser diferente a la actual.'
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests') || normalized.includes('only request this after')) {
    return 'Has hecho varios intentos seguidos. Espera unos segundos e inténtalo de nuevo.'
  }
  if (normalized.includes('signup is disabled') || normalized.includes('signups not allowed')) {
    return 'El registro de cuentas nuevas está deshabilitado en este momento.'
  }
  return message || 'No pudimos completar la solicitud. Inténtalo de nuevo.'
}

const extractAuthUrlError = () => {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''))
  const searchParams = new URLSearchParams(window.location.search)
  return (
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error') ||
    ''
  )
}

const cleanAuthCallbackUrl = () => {
  const hasAuthHash =
    window.location.hash.includes('access_token=') ||
    window.location.hash.includes('refresh_token=') ||
    window.location.hash.includes('error=') ||
    window.location.hash.includes('error_description=')
  const hasAuthSearch =
    window.location.search.includes('code=') ||
    window.location.search.includes('error=') ||
    window.location.search.includes('error_description=')

  if (hasAuthHash || hasAuthSearch) {
    window.history.replaceState(null, '', `${window.location.pathname}#/`)
  }
}

type Lesson = {
  id: number
  videoId?: string
  title: string
  duration: string
  description: string
  headline: [string, string]
  intro: string
  reflection: [string, string]
  points: [string, string, string]
}

type Comment = {
  id: string
  author: string
  message: string
  createdAt: string
}

type PortfolioItem = {
  id: string
  userId?: string
  lessonId?: number
  name: string
  createdAt: string
  blob: Blob
}

const lessons: Lesson[] = [
  { id: 1, videoId: 'eheu9JLALw0', title: 'Bienvenid@ al ritual de pintar', duration: '08 min', description: 'Prepara tu espacio y conoce la ruta creativa que seguiremos junt@s.', headline: ['Bienvenid@ al ritual', 'de pintar'], intro: 'Prepara una mesa amable, conoce tus materiales y descubre cómo recorrer el curso sin prisa ni exigencias.', reflection: ['Prepara tu mesa.', 'Abre la curiosidad.'], points: ['Reconocer los materiales esenciales para comenzar.', 'Organizar un espacio cómodo y luminoso.', 'Definir una intención sencilla para tu práctica.'] },
  { id: 2, title: 'Tu primera paleta de color', duration: '14 min', description: 'Aprende a elegir pigmentos versátiles y a construir una paleta armónica.', headline: ['Tu primera paleta', 'de color'], intro: 'Elige pocos pigmentos y aprende a relacionarlos para construir una paleta versátil, armónica y profundamente tuya.', reflection: ['Menos colores.', 'Más posibilidades.'], points: ['Identificar una paleta inicial equilibrada.', 'Explorar colores cálidos, fríos y complementarios.', 'Crear un pequeño mapa personal de color.'] },
  { id: 3, title: 'Agua, papel y transparencias', duration: '18 min', description: 'Descubre cómo dialogan el agua y el papel para crear veladuras luminosas.', headline: ['Agua, papel y', 'transparencias'], intro: 'Observa cómo cambia el pigmento con cada cantidad de agua y construye capas ligeras que dejen respirar el papel.', reflection: ['Deja pasar la luz.', 'Confía en el agua.'], points: ['Controlar la proporción entre agua y pigmento.', 'Crear lavados planos y degradados suaves.', 'Superponer veladuras sin perder luminosidad.'] },
  { id: 4, title: 'Pinceles y gestos esenciales', duration: '16 min', description: 'Practica presión, dirección y ritmo con ejercicios breves de pincelada.', headline: ['Pinceles y gestos', 'esenciales'], intro: 'Convierte cada movimiento de la mano en una marca expresiva mediante cambios de presión, dirección, velocidad y humedad.', reflection: ['Suelta la mano.', 'Escucha el gesto.'], points: ['Reconocer punta, vientre y filo del pincel.', 'Variar presión para crear trazos distintos.', 'Practicar ritmo y dirección sin buscar perfección.'] },
  { id: 5, title: 'Mezclas que cuentan historias', duration: '20 min', description: 'Crea una biblioteca personal de mezclas, matices y pequeños hallazgos.', headline: ['Mezclas que cuentan', 'historias'], intro: 'Combina pigmentos con intención y registra matices inesperados para comenzar tu propia biblioteca sensible de color.', reflection: ['Mezcla despacio.', 'Guarda el hallazgo.'], points: ['Crear mezclas limpias con dos y tres pigmentos.', 'Modificar temperatura, valor y saturación.', 'Registrar fórmulas de color para volver a ellas.'] },
  { id: 6, title: 'Hojas, tallos y formas botánicas', duration: '24 min', description: 'Simplifica la naturaleza en formas orgánicas llenas de movimiento.', headline: ['Hojas, tallos y', 'formas botánicas'], intro: 'Simplifica lo que observas y deja que el agua haga parte del trabajo. Construye formas orgánicas con ritmo, transparencia y movimiento.', reflection: ['Observa primero.', 'Pinta después.'], points: ['Reducir hojas y ramas a gestos simples.', 'Variar presión y cantidad de agua.', 'Crear una composición botánica con movimiento.'] },
  { id: 7, title: 'Flores sueltas, sin perfeccionismo', duration: '22 min', description: 'Pinta flores expresivas con capas húmedas, bordes suaves y libertad.', headline: ['Flores sueltas,', 'sin perfeccionismo'], intro: 'Construye flores a partir de manchas, pétalos sugeridos y centros espontáneos, dejando espacio para que el agua sorprenda.', reflection: ['Sugiere la flor.', 'No la controles.'], points: ['Construir pétalos con uno o dos gestos.', 'Combinar bordes definidos y bordes suaves.', 'Agrupar flores sin perder frescura.'] },
  { id: 8, title: 'Composición y espacios de calma', duration: '19 min', description: 'Equilibra peso, contraste y vacío antes de comenzar tu pieza final.', headline: ['Composición y', 'espacios de calma'], intro: 'Ordena formas, pesos y vacíos para guiar la mirada y permitir que cada elemento tenga espacio para respirar.', reflection: ['Equilibra la forma.', 'Respeta el vacío.'], points: ['Distribuir puntos de interés en el papel.', 'Usar el espacio negativo como elemento activo.', 'Crear equilibrio mediante escala y contraste.'] },
  { id: 9, title: 'Proyecto final: jardín íntimo', duration: '32 min', description: 'Integra lo aprendido en una ilustración botánica con intención propia.', headline: ['Proyecto final:', 'jardín íntimo'], intro: 'Reúne color, transparencias, gestos y composición en una pieza botánica personal que cuente algo de tu manera de mirar.', reflection: ['Integra lo aprendido.', 'Hazlo tuyo.'], points: ['Planear una composición botánica completa.', 'Construir profundidad mediante capas y valores.', 'Tomar decisiones personales de color y gesto.'] },
  { id: 10, title: 'Cierre, cuidado y próximos trazos', duration: '11 min', description: 'Conserva tus materiales, revisa tu avance y diseña tu siguiente práctica.', headline: ['Cierre, cuidado y', 'próximos trazos'], intro: 'Cuida tus herramientas, reconoce lo que cambió durante el curso y prepara una práctica creativa que pueda continuar contigo.', reflection: ['Cuida lo creado.', 'Continúa el camino.'], points: ['Limpiar y conservar pinceles y materiales.', 'Revisar el proceso sin juzgar el resultado.', 'Diseñar un ritual breve para seguir pintando.'] },
]

const sharedWatercolorVideoId = 'gwY9BQA8_xA'

const defaultCourseCatalog: Record<CourseId, CourseRecord> = {
  watercolor: { id: 'watercolor', title: 'Acuarela botánica', subtitle: 'Pinta tu propio jardín', description: 'De las primeras mezclas a tu propio jardín pintado.', price: 799, salePrice: null, saleStartsAt: null, saleEndsAt: null, status: 'published', level: 'Nivel inicial', sortOrder: 1 },
  ink: { id: 'ink', title: 'Tinta y observación', subtitle: 'Cuaderno de artista', description: 'Una práctica cotidiana para mirar con más atención.', price: 649, salePrice: null, saleStartsAt: null, saleEndsAt: null, status: 'published', level: 'Nivel inicial', sortOrder: 2 },
  color: { id: 'color', title: 'Color sin miedo', subtitle: 'Teoría del color sensible', description: 'Paletas expresivas para contar lo que todavía no tiene palabras.', price: 599, salePrice: null, saleStartsAt: null, saleEndsAt: null, status: 'published', level: 'Nivel inicial', sortOrder: 3 },
}

const currentCoursePrice = (course: CourseRecord) => {
  if (course.salePrice == null) return course.price
  const now = Date.now()
  const starts = course.saleStartsAt ? new Date(course.saleStartsAt).getTime() : -Infinity
  const ends = course.saleEndsAt ? new Date(course.saleEndsAt).getTime() : Infinity
  return now >= starts && now <= ends ? course.salePrice : course.price
}

const courseBotanicalAssets = [
  { id: 'rama-floral-uno', src: '/branding/generated/organic-assets/second-row/rama-floral.png', top: '31%', left: '-15%', width: 'clamp(560px, 66vw, 1060px)', rotate: '-16deg', delay: 0, opacity: .35, blur: 1.5},
  { id: 'hoja', src: '/branding/generated/organic-assets/second-row/hoja-botanica.png', top: '37%', right: '-14%', width: 'clamp(560px, 65vw, 1040px)', rotate: '24deg', delay: 90, opacity: .35, blur: 1.5 },
  { id: 'flor-estrella', src: '/branding/generated/organic-assets/second-row/flor-estrella.png', top: '44%', left: '-14%', width: 'clamp(570px, 67vw, 1070px)', rotate: '-9deg', delay: 40, opacity: .35, blur: 1.5 },
  { id: 'bayas', src: '/branding/generated/organic-assets/second-row/racimo-bayas.png', top: '50%', right: '-15%', width: 'clamp(560px, 66vw, 1060px)', rotate: '15deg', delay: 120, opacity: .35, blur: 1.5 },
  { id: 'petalo', src: '/branding/generated/organic-assets/second-row/petalo-magnolia.png', top: '57%', left: '-13%', width: 'clamp(580px, 68vw, 1090px)', rotate: '-31deg', delay: 30, opacity: .35, blur: 1.5 },
  { id: 'rama-grande', src: '/branding/generated/organic-assets/top-row/rama-botanica.png', top: '62%', right: '-17%', width: 'clamp(590px, 70vw, 1120px)', rotate: '-12deg', delay: 80, opacity: .35, blur: 1.5 },
  { id: 'capullo', src: '/branding/generated/organic-assets/second-row/capullo-magnolia.png', top: '69%', left: '-15%', width: 'clamp(570px, 67vw, 1070px)', rotate: '18deg', delay: 20, opacity: .35, blur: 1.5 },
  { id: 'espiga', src: '/branding/generated/organic-assets/second-row/espiga-dorada.png', top: '75%', right: '-14%', width: 'clamp(560px, 65vw, 1040px)', rotate: '-18deg', delay: 130, opacity: .35, blur: 1.5 },
  { id: 'roseta', src: '/branding/generated/organic-assets/second-row/roseta-botanica.png', top: '82%', left: '-15%', width: 'clamp(580px, 68vw, 1090px)', rotate: '8deg', delay: 50, opacity: .35, blur: 1.5 },
  { id: 'magnolia', src: '/branding/generated/organic-assets/second-row/flor-magnolia.png', top: '87%', right: '-16%', width: 'clamp(590px, 69vw, 1100px)', rotate: '-12deg', delay: 100, opacity: .35, blur: 1.5 },
  { id: 'magnolia-fondo', src: '/branding/generated/organic-assets/top-row/magnolia-acuarela.png', top: '91%', left: '-19%', width: 'clamp(600px, 70vw, 1120px)', rotate: '10deg', delay: 0, opacity: .35, blur: 1.5 },
  { id: 'rama-floral-dos', src: '/branding/generated/organic-assets/second-row/rama-floral.png', top: '95%', right: '-15%', width: 'clamp(580px, 68vw, 1090px)', rotate: '12deg', delay: 80, opacity: .35, blur: 1.5 },
]

const pageFromHash = (): Page => {
  const lessonMatch = window.location.hash.match(/^#\/curso\/acuarela-botanica\/leccion-(\d+)$/)
  if (lessonMatch) {
    const lessonId = Number(lessonMatch[1])
    if (lessonId >= 1 && lessonId <= 99) return `lesson${lessonId}`
  }
  if (window.location.hash === '#/curso/acuarela-botanica') return 'course'
  if (window.location.hash === '#/cursos') return 'courses'
  if (window.location.hash === '#/admin') return 'admin'
  if (window.location.hash === '#/profesores') return 'teaching'
  if (window.location.hash === '#/mis-cursos') return 'my-courses'
  if (window.location.hash === '#/experiencias-literarias') return 'literary-experiences'
  if (window.location.hash === '#/experiencias-creativas') return 'creative-experiences'
  if (window.location.hash === '#/experiencias-sonoras') return 'sound-experiences'
  if (window.location.hash === '#/colabora-con-nosotros' || window.location.hash === '#/contacto') return 'contact'
  return 'home'
}

function App() {
  const [page, setPage] = useState<Page>(pageFromHash)
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [authCallbackError, setAuthCallbackError] = useState('')
  const [authPromptAuto, setAuthPromptAuto] = useState(false)
  const [purchaseModal, setPurchaseModal] = useState<CourseId | null>(null)
  const [currentUser, setCurrentUser] = useState<SupabaseUser | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [userId, setUserId] = useState('')
  const [userName, setUserName] = useState('')
  const [roleSession, setRoleSession] = useState<{ userId: string, role: AppRole } | null>(null)
  const userRole = roleSession?.userId === userId ? roleSession.role : 'member'
  const [authReady, setAuthReady] = useState(false)
  const [courseAccess, setCourseAccess] = useState<{ userId: string, ids: CourseId[] } | null>(null)
  const purchases = courseAccess?.userId === userId ? courseAccess.ids : []
  const [completed, setCompleted] = useState<number[]>([])
  const [courseCatalog, setCourseCatalog] = useState<Record<CourseId, CourseRecord>>(defaultCourseCatalog)
  const [courseLessons, setCourseLessons] = useState<Lesson[]>(lessons)

  useEffect(() => {
    const sync = () => setPage(pageFromHash())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true)
      return
    }

    let active = true
    const urlError = extractAuthUrlError()
    const applyUser = (user: SupabaseUser | null) => {
      if (!active) return
      setCurrentUser(user)
      setUserId(user?.id ?? '')
      setUserName(user ? displayNameForUser(user) : '')
      setAuthReady(true)
      if (user) {
        localStorage.setItem(SIGNUP_PROMPT_DISMISSED_AT, String(Date.now()))
        setAuthPromptAuto(false)
        setAuthMode(null)
        setAuthCallbackError('')
      } else {
        setCourseAccess(null)
        setCompleted([])
      }
    }

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      applyUser(data.session?.user ?? null)
      if (urlError && !data.session?.user) {
        setAuthCallbackError(friendlyAuthError(new Error(urlError)))
        setAuthMode('login')
      }
      cleanAuthCallbackUrl()
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      applyUser(session?.user ?? null)
      if (event === 'PASSWORD_RECOVERY' && session?.user) {
        setRecoveryMode(true)
        setAccountOpen(true)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!authReady || !userId) return
    let active = true
    const localPurchases = readUserJson<CourseId[]>(PURCHASES_STORAGE_BASE, userId, [])
    setCourseAccess({ userId, ids: localPurchases })
    setCompleted(readUserJson<number[]>(PROGRESS_STORAGE_BASE, userId, []))

    if (supabase) {
      void supabase
        .from('course_enrollments')
        .select('course_id')
        .eq('user_id', userId)
        .then(({ data }) => {
          if (!active) return
          const granted = (data || []).map((row) => row.course_id).filter(isCourseId)
          const currentLocalPurchases = readUserJson<CourseId[]>(PURCHASES_STORAGE_BASE, userId, [])
          setCourseAccess({ userId, ids: Array.from(new Set([...currentLocalPurchases, ...granted])) })
        })
    }

    const pending = readPendingPurchase()
    if (pending) {
      writePendingPurchase(null)
      if (localPurchases.includes(pending)) {
        if (pending === 'watercolor') navigate('course')
      } else {
        setPurchaseModal(pending)
      }
    }
    return () => { active = false }
  }, [authReady, userId])

  useEffect(() => {
    if (!supabase) return
    void Promise.all([
      supabase.from('courses').select('*').order('sort_order'),
      supabase.from('course_lessons').select('*').eq('course_id', 'watercolor').order('position'),
    ]).then(([coursesResult, lessonsResult]) => {
      if (coursesResult.data?.length) {
        const next = { ...defaultCourseCatalog }
        for (const row of coursesResult.data) {
          const courseId = String(row.id)
          if (!isCourseId(courseId)) continue
          next[courseId] = {
            id: courseId,
            title: row.title,
            subtitle: row.subtitle,
            description: row.description,
            price: Number(row.price),
            salePrice: row.sale_price == null ? null : Number(row.sale_price),
            saleStartsAt: row.sale_starts_at,
            saleEndsAt: row.sale_ends_at,
            status: row.status,
            level: row.level,
            sortOrder: row.sort_order,
          }
        }
        setCourseCatalog(next)
      }
      if (lessonsResult.data?.length) {
        setCourseLessons(lessonsResult.data.map((row) => ({
          id: row.position,
          videoId: row.video_id || undefined,
          title: row.title,
          duration: row.duration,
          description: row.description,
          headline: [row.headline_primary, row.headline_secondary],
          intro: row.intro,
          reflection: [row.reflection_primary, row.reflection_secondary],
          points: [row.point_one, row.point_two, row.point_three],
        })))
      }
    })
  }, [userRole])

  useEffect(() => {
    if (!supabase || !userId) {
      setRoleSession(null)
      return
    }

    let active = true
    void supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return
        const role = data?.role === 'admin' || data?.role === 'teacher' ? data.role : 'member'
        setRoleSession({ userId, role })
      })

    return () => { active = false }
  }, [userId])

  useEffect(() => {
    if (!authReady || page !== 'home' || userName || authMode) return

    const dismissedAt = Number(localStorage.getItem(SIGNUP_PROMPT_DISMISSED_AT) || 0)
    if (Date.now() - dismissedAt < SIGNUP_PROMPT_COOLDOWN_MS) return

    const timer = window.setTimeout(() => {
      setAuthPromptAuto(true)
      setAuthMode('signup')
    }, SIGNUP_PROMPT_DELAY_MS)

    return () => window.clearTimeout(timer)
  }, [authReady, page, userName, authMode])

  const openAuth = (mode: AuthMode) => {
    setAuthCallbackError('')
    setAuthPromptAuto(false)
    setAuthMode(mode)
  }

  const closeAuth = () => {
    localStorage.setItem(SIGNUP_PROMPT_DISMISSED_AT, String(Date.now()))
    setAuthCallbackError('')
    setAuthPromptAuto(false)
    setAuthMode(null)
  }

  const navigate = (next: Page) => {
    const routes: Partial<Record<Page, string>> = {
      home: '#/',
      courses: '#/cursos',
      admin: '#/admin',
      teaching: '#/profesores',
      'my-courses': '#/mis-cursos',
      course: '#/curso/acuarela-botanica',
      'literary-experiences': '#/experiencias-literarias',
      'creative-experiences': '#/experiencias-creativas',
      'sound-experiences': '#/experiencias-sonoras',
      contact: '#/colabora-con-nosotros',
    }
    window.location.hash = next.startsWith('lesson')
      ? `#/curso/acuarela-botanica/leccion-${next.replace('lesson', '')}`
      : routes[next] || '#/'
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleLesson = (id: number) => {
    if (!userId) return
    const next = completed.includes(id) ? completed.filter((item) => item !== id) : [...completed, id]
    setCompleted(next)
    localStorage.setItem(userStorageKey(PROGRESS_STORAGE_BASE, userId), JSON.stringify(next))
  }

  const saveUser = (user: SupabaseUser) => {
    setCurrentUser(user)
    setUserId(user.id)
    setUserName(displayNameForUser(user))
    localStorage.setItem(SIGNUP_PROMPT_DISMISSED_AT, String(Date.now()))
    setAuthCallbackError('')
    setAuthPromptAuto(false)
    setAuthMode(null)
  }

  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    writePendingPurchase(null)
    setAccountOpen(false)
    setRecoveryMode(false)
    setPurchaseModal(null)
    setCurrentUser(null)
    setUserId('')
    setUserName('')
    setRoleSession(null)
    setCourseAccess(null)
    setCompleted([])
    localStorage.setItem(SIGNUP_PROMPT_DISMISSED_AT, String(Date.now()))
  }

  const requestPurchase = (id: CourseId) => {
    if (!userName) {
      writePendingPurchase(id)
      openAuth('login')
      return
    }
    setPurchaseModal(id)
  }

  const openOrPurchase = (id: CourseId) => {
    if (userName && purchases.includes(id)) {
      if (id === 'watercolor') navigate('course')
      return
    }
    requestPurchase(id)
  }

  const confirmPurchase = (id: CourseId) => {
    if (!userId) return
    const next = purchases.includes(id) ? purchases : [...purchases, id]
    setCourseAccess({ userId, ids: next })
    localStorage.setItem(userStorageKey(PURCHASES_STORAGE_BASE, userId), JSON.stringify(next))
    setPurchaseModal(null)
    if (id === 'watercolor') navigate('course')
  }

  const canAccessWatercolor = Boolean(userName && purchases.includes('watercolor'))
  const activeLessonId = page.startsWith('lesson') ? Number(page.replace('lesson', '')) : null

  return (
    <div className="app-shell">
      <Announcement />
      <Header page={page} navigate={navigate} userName={userName} userRole={userRole} onAuth={openAuth} onLogout={logout} onProfile={() => { setRecoveryMode(false); setAccountOpen(true) }} />
      <main>
        {page === 'home' && <Home navigate={navigate} onAuth={openAuth} isAuthenticated={Boolean(userName)} onProfile={() => { setRecoveryMode(false); setAccountOpen(true) }} hasAccess={canAccessWatercolor} onCourseAction={() => openOrPurchase('watercolor')} />}
        {page === 'literary-experiences' && <LiteraryExperiencesPage />}
        {page === 'creative-experiences' && <CreativeExperiencesPage />}
        {page === 'sound-experiences' && <SoundExperiencesPage navigate={navigate} />}
        {page === 'contact' && <CollaborationPage />}
        {page === 'courses' && <Courses navigate={navigate} userName={userName} purchases={purchases} onCourseAction={openOrPurchase} catalog={courseCatalog} />}
        {page === 'course' && (canAccessWatercolor ? <Course lessons={courseLessons} completed={completed} toggleLesson={toggleLesson} navigate={navigate} userName={userName} onAuth={openAuth} /> : <CourseAccessGate course={courseCatalog.watercolor} userName={userName} owned={purchases.includes('watercolor')} onAuth={openAuth} onPurchase={() => requestPurchase('watercolor')} navigate={navigate} />)}
        {activeLessonId && (canAccessWatercolor ? <LessonPage key={`${userId}-${activeLessonId}`} lessons={courseLessons} lessonId={activeLessonId} userId={userId} completed={completed} toggleLesson={toggleLesson} navigate={navigate} userName={userName} /> : <CourseAccessGate course={courseCatalog.watercolor} userName={userName} owned={purchases.includes('watercolor')} onAuth={openAuth} onPurchase={() => requestPurchase('watercolor')} navigate={navigate} />)}
        {page === 'admin' && (userRole === 'admin' ? <AdminDashboard key={userId} catalog={courseCatalog} lessons={courseLessons} onCatalogChange={setCourseCatalog} onLessonsChange={setCourseLessons} /> : <PanelAccessGate title="Panel de administración" userName={userName} onAuth={openAuth} navigate={navigate} />)}
        {page === 'teaching' && (userRole === 'teacher' ? <TeacherDashboard key={userId} /> : <PanelAccessGate title="Panel docente" userName={userName} onAuth={openAuth} navigate={navigate} />)}
        {page === 'my-courses' && (userId ? <MyCourses catalog={courseCatalog} purchases={purchases} navigate={navigate} /> : <PanelAccessGate title="Mis cursos" userName={userName} onAuth={openAuth} navigate={navigate} />)}
      </main>
      <Footer navigate={navigate} />
      {authMode && <AuthModal mode={authMode} setMode={setAuthMode} close={closeAuth} saveUser={saveUser} initialError={authCallbackError} />}
      {accountOpen && currentUser && (
        <AccountModal
          user={currentUser}
          recoveryMode={recoveryMode}
          close={() => {
            setRecoveryMode(false)
            setAccountOpen(false)
          }}
          onUserUpdated={(user) => {
            setCurrentUser(user)
            setUserId(user.id)
            setUserName(displayNameForUser(user))
          }}
          onPasswordUpdated={() => setRecoveryMode(false)}
          onDeleted={async () => {
            await clearUserLocalData(currentUser.id)
            writePendingPurchase(null)
            setRecoveryMode(false)
            setAccountOpen(false)
            setPurchaseModal(null)
            setCurrentUser(null)
            setUserId('')
            setUserName('')
            setRoleSession(null)
            setCourseAccess(null)
            setCompleted([])
          }}
        />
      )}
      {purchaseModal && <PurchaseModal course={courseCatalog[purchaseModal]} close={() => setPurchaseModal(null)} confirm={() => confirmPurchase(purchaseModal)} />}
    </div>
  )
}

function Announcement() {
  return <div className="announcement"><Sparkles size={14} /> TU CREATIVIDAD TAMBIÉN MERECE UN LUGAR DONDE CRECER <Sparkles size={14} /></div>
}

function Header({ page, navigate, userName, userRole, onAuth, onLogout, onProfile }: {
  page: Page
  navigate: (page: Page) => void
  userName: string
  userRole: AppRole
  onAuth: (mode: AuthMode) => void
  onLogout: () => void
  onProfile: () => void
}) {
  const go = (next: Page) => navigate(next)
  const accountPanel = userRole === 'admin'
    ? { page: 'admin', label: 'Panel admin', icon: ShieldCheck } as const
    : userRole === 'teacher'
      ? { page: 'teaching', label: 'Panel docente', icon: BookOpen } as const
      : { page: 'my-courses', label: 'Mis cursos', icon: BookOpen } as const
  const PanelIcon = accountPanel.icon
  const panelButton = <button className="admin-panel-trigger" onClick={() => go(accountPanel.page)}><PanelIcon size={15} /> {accountPanel.label}</button>
  const navItems: { page: Page, href: string, label: string }[] = [
    { page: 'home', href: '#/', label: 'Inicio' },
    { page: 'literary-experiences', href: '#/experiencias-literarias', label: 'Experiencias literarias' },
    { page: 'creative-experiences', href: '#/experiencias-creativas', label: 'Experiencias creativas' },
    { page: 'sound-experiences', href: '#/experiencias-sonoras', label: 'Experiencias sonoras' },
    { page: 'contact', href: '#/colabora-con-nosotros', label: 'Colabora con nosotros' },
  ]
  return (
    <header className="site-header">
      <button className="logo-button" onClick={() => go('home')} aria-label="Ir al inicio">
        <img className="brand-logo" src="/branding/logo-merlot.png" alt="Gin&Novels" />
        {page === 'home' && <img className="brand-slogan" src="/branding/brand-slogan-merlot.png" alt="Books, poured elegantly" />}
      </button>
      <nav className="nav-links" aria-label="Navegación principal">
        {navItems.map((item) => (
          <a
            key={item.page}
            className={page === item.page ? 'active' : ''}
            href={item.href}
          >
            {item.label}
          </a>
        ))}
        <div className="mobile-account">
          {userName ? <>{panelButton}<button className="profile-trigger" onClick={onProfile}><User size={16} /> Mi perfil {userRole === 'admin' && <b className="admin-badge">Administrador</b>}</button><button onClick={onLogout}>Cerrar sesión</button></> : <><button onClick={() => onAuth('login')}>Iniciar sesión</button><button onClick={() => onAuth('signup')}>Crear cuenta</button></>}
        </div>
      </nav>
      <div className="header-actions">
        {userName ? (
          <div className="user-pill">{panelButton}<button className="profile-trigger" onClick={onProfile}><User size={16} /> Hola, {userName.split(' ')[0]} {userRole === 'admin' && <b className="admin-badge">Admin</b>}</button><button className="logout-trigger" onClick={onLogout}>Salir</button></div>
        ) : (
          <><button className="text-button" onClick={() => onAuth('login')}>Iniciar sesión</button><button className="button small" onClick={() => onAuth('signup')}>Crear cuenta</button></>
        )}
      </div>
    </header>
  )
}

function CreativeExperiencesPage() {
  const formats = [
    {
      id: 'en-linea',
      title: 'en línea',
      description: 'Explora ideas, materiales y nuevas formas de expresión desde tu propio espacio.',
    },
    {
      id: 'presenciales',
      title: 'presenciales',
      description: 'Comparte la mesa de trabajo y experimenta con distintos materiales en compañía.',
    },
  ]

  return (
    <section className="creative-page" aria-labelledby="creative-heading">
      <h1 id="creative-heading">Experiencias creativas</h1>
      <div className="creative-experiences-grid">
        {formats.map(({ id, title, description }) => (
          <article key={id} id={`talleres-${id}`} className="creative-hero">
            <img className="creative-hero-photo" src="/branding/experiencia-creativa-pintura.jpeg" alt="" />
            <div className="creative-hero-copy">
              <h2>Talleres<br /><em>{title}</em></h2>
              <p className="creative-hero-description">{description}</p>
            </div>
          </article>
        ))}
      </div>
      <p className="creative-hero-note">Muy pronto compartiremos las próximas fechas.</p>
    </section>
  )
}

function SoundExperiencesPage({ navigate }: { navigate: (page: Page) => void }) {
  const waveBars = [36, 62, 46, 84, 58, 100, 72, 44, 88, 54, 76, 38, 64, 48, 82, 42, 68]

  return (
    <div className="sound-page">
      <section className="sound-hero">
        <div className="sound-hero-copy">
          <p className="eyebrow">HISTORIAS PARA ESCUCHAR</p>
          <h1>La imaginación<br /><em>también tiene voz.</em></h1>
          <p className="sound-intro">Creamos experiencias donde la palabra, la interpretación y el sonido convierten cada historia en un lugar que puedes habitar con los ojos cerrados.</p>
          <div className="sound-formats" aria-label="Formatos sonoros">
            <span>Voz</span><i aria-hidden="true" /><span>Doblaje</span><i aria-hidden="true" /><span>Sonido</span>
          </div>
        </div>

        <div className="sound-studio" aria-hidden="true">
          <div className="sound-orbit sound-orbit-outer" />
          <div className="sound-orbit sound-orbit-inner" />
          <div className="sound-mic"><Mic size={54} strokeWidth={1.25} /></div>
          <div className="sound-wave">
            {waveBars.map((height, index) => <i key={`${height}-${index}`} style={{ '--wave-height': `${height}%`, '--wave-delay': `${index * -70}ms` } as CSSProperties} />)}
          </div>
          <span className="sound-studio-label sound-label-one">UNA VOZ</span>
          <span className="sound-studio-label sound-label-two">MIL MUNDOS</span>
        </div>
      </section>

      <section className="sound-offerings" aria-labelledby="sound-offerings-title">
        <div className="sound-section-heading">
          <p className="eyebrow">EXPERIENCIAS SONORAS</p>
          <h2 id="sound-offerings-title">Escuchar es otra forma<br /><em>de entrar en la historia.</em></h2>
          <p>Formatos para descubrir lo que una voz, una atmósfera y una pausa pueden despertar.</p>
        </div>

        <div className="sound-offering-grid">
          <article>
            <span className="sound-offering-icon"><Mic size={28} strokeWidth={1.35} /></span>
            <small>INTERPRETACIÓN</small>
            <h3>Doblaje &amp; voz</h3>
            <p>Experiencias para explorar personajes, intención, ritmo y emoción a través de la voz.</p>
            <ul><li>Laboratorios de doblaje</li><li>Interpretación de personajes</li><li>Lectura en voz alta</li></ul>
          </article>
          <article className="sound-offering-featured">
            <span className="sound-offering-icon"><AudioLines size={28} strokeWidth={1.35} /></span>
            <small>ATMÓSFERA</small>
            <h3>Diseño sonoro</h3>
            <p>Un viaje por los sonidos que construyen escenas, despiertan recuerdos y transforman una narración.</p>
            <ul><li>Paisajes y ambientes</li><li>Foley y efectos</li><li>Narrativa a través del audio</li></ul>
          </article>
          <article>
            <span className="sound-offering-icon"><Radio size={28} strokeWidth={1.35} /></span>
            <small>NARRACIÓN</small>
            <h3>Lecturas &amp; podcast</h3>
            <p>Encuentros íntimos para llevar textos, conversaciones y relatos del papel al oído.</p>
            <ul><li>Lecturas dramatizadas</li><li>Conversaciones en vivo</li><li>Relatos para escuchar</li></ul>
          </article>
        </div>
      </section>

      <section className="sound-journey">
        <div className="sound-journey-copy">
          <p className="eyebrow">DEL PAPEL AL OÍDO</p>
          <h2>Una historia comienza<br /><em>mucho antes de sonar.</em></h2>
          <p>Cada experiencia parte de una intención y se construye en capas: voz, ritmo, textura y escucha.</p>
          <button className="button cream" onClick={() => navigate('contact')}>Cuéntanos tu idea</button>
        </div>
        <ol className="sound-journey-steps">
          <li><b>01</b><div><span>IMAGINAR</span><strong>Encontramos el tono</strong><p>La emoción, la audiencia y el mundo de la historia.</p></div></li>
          <li><b>02</b><div><span>INTERPRETAR</span><strong>Le damos una voz</strong><p>La intención, el personaje y los silencios que también cuentan.</p></div></li>
          <li><b>03</b><div><span>ESCUCHAR</span><strong>Creamos la atmósfera</strong><p>Capas sonoras que hacen de cada relato una experiencia.</p></div></li>
        </ol>
      </section>
    </div>
  )
}

const collaborationOptions: { value: CollaborationType, label: string }[] = [
  { value: 'creative', label: 'Artista, tallerista o profesional creativo' },
  { value: 'brand', label: 'Marca o empresa' },
  { value: 'editorial', label: 'Editorial, autora o representante literario' },
  { value: 'other', label: 'Otra colaboración' },
]

const collaborationGoogleFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSeddbmkU-lkY7Fdftv69nVRXiK__8W2F57ZGZvY1edqlDYQDg/viewform'

const collaborationTypeLabels: Record<CollaborationType, string> = {
  creative: 'Artista, tallerista o profesional creativo',
  brand: 'Marca o empresa',
  editorial: 'Editorial, autora o representante literario',
  other: 'Otra colaboración',
}

function CollaborationPage() {
  const [collaborationType, setCollaborationType] = useState<CollaborationType>('creative')

  const submitProposal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const type = String(data.get('collaborationType')) as CollaborationType
    const typeLabel = collaborationTypeLabels[type]
    const specialty = String(data.get('specialty') || data.get('campaign') || data.get('literaryProject') || `No aplica — ${typeLabel}`)
    const prefilledForm = new URL(collaborationGoogleFormUrl)
    const fields: Record<string, FormDataEntryValue | string | null> = {
      'entry.1550644694': data.get('fullName'),
      'entry.421327211': data.get('organization'),
      'entry.1855135069': data.get('portfolio'),
      'entry.337714725': data.get('location'),
      'entry.1819421187': data.get('email'),
      'entry.916815390': typeLabel,
      'entry.445591250': specialty,
      'entry.1315090414': data.get('proposal'),
      'entry.1493677629': data.get('previousExperience'),
      'entry.185464124': data.get('collaborationModel'),
      'entry.1003046376': data.get('preferredDate'),
      'entry.1345254559': data.get('additionalNotes'),
    }

    prefilledForm.searchParams.set('usp', 'pp_url')
    Object.entries(fields).forEach(([entry, value]) => {
      if (value && String(value).trim()) prefilledForm.searchParams.set(entry, String(value))
    })
    window.location.assign(prefilledForm.toString())
  }

  return (
    <section className="collaboration-page">
      <div className="collaboration-wash collaboration-wash-one" />
      <div className="collaboration-wash collaboration-wash-two" />
      <header className="collaboration-hero">
        <span className="collaboration-mark"><Sparkles size={28} /></span>
        <p className="eyebrow">COLABORA CON NOSOTROS</p>
        <h1>Let’s create something <em>together.</em></h1>
        <div className="collaboration-intro">
          <p>En Gin &amp; Novels creemos que las mejores experiencias nacen cuando se encuentran las ideas, la creatividad y las personas correctas.</p>
          <p>Nos encanta colaborar con artistas, marcas, editoriales y profesionales creativos que compartan nuestra pasión por la cultura, el storytelling y las experiencias memorables.</p>
          <p>Ya sea para desarrollar un workshop, presentar un libro, crear una activación de marca o explorar una alianza estratégica, queremos conocer tu propuesta.</p>
        </div>
        <p className="collaboration-callout">Tell us your story. <em>Let’s bring it to life.</em></p>
        <p className="collaboration-explainer">Completa el siguiente formulario y cuéntanos cómo te gustaría colaborar con Gin &amp; Novels. Revisaremos tu propuesta y nos pondremos en contacto si identificamos una oportunidad de colaboración.</p>
      </header>

      <form
        className="collaboration-form"
        onSubmit={submitProposal}
      >
        <div className="form-heading">
          <span>01</span>
          <div><p className="eyebrow">CUÉNTANOS SOBRE TI</p><h2>Empecemos por conocerte</h2></div>
        </div>
        <div className="form-grid">
          <label>Nombre completo *<input name="fullName" required placeholder="Tu nombre" autoComplete="name" /></label>
          <label>Nombre de la marca, empresa o proyecto *<input name="organization" required placeholder="Nombre comercial" /></label>
          <label>Correo electrónico *<input name="email" required type="email" placeholder="hola@ejemplo.com" autoComplete="email" /></label>
          <label>Instagram, sitio web o portafolio<input name="portfolio" type="url" placeholder="https://" /></label>
          <label className="form-span">Ciudad y país *<input name="location" required placeholder="Monterrey, México" autoComplete="country-name" /></label>
        </div>

        <fieldset className="collaboration-type">
          <legend><span>02</span><div><p className="eyebrow">ELIGE TU CAMINO</p><h2>¿Cómo te gustaría colaborar con Gin &amp; Novels?</h2></div></legend>
          <div className="type-options">
            {collaborationOptions.map((option) => (
              <label key={option.value} className={collaborationType === option.value ? 'selected' : ''}>
                <input type="radio" name="collaborationType" value={option.value} checked={collaborationType === option.value} onChange={() => setCollaborationType(option.value)} />
                <span>{option.label}</span><Check size={18} />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="proposal-section">
          <div className="form-heading">
            <span>03</span>
            <div><p className="eyebrow">TU PROPUESTA</p><h2>{collaborationType === 'creative' ? 'Creative collaborations' : collaborationType === 'brand' ? 'Brand partnerships' : collaborationType === 'editorial' ? 'Literary collaborations' : 'Let’s explore'}</h2></div>
          </div>

          {collaborationType === 'creative' && <>
            <label>¿Cuál es tu disciplina o especialidad? *
              <select name="specialty" required defaultValue=""><option value="" disabled>Selecciona una opción</option><option>Artes visuales</option><option>Escritura o literatura</option><option>Diseño o artesanía</option><option>Fotografía o audiovisual</option><option>Bienestar o práctica sensorial</option><option>Otra disciplina</option></select>
            </label>
            <label>¿Qué taller o experiencia te gustaría ofrecer? *<textarea name="proposal" required placeholder="Describe tu propuesta, dinámica y público objetivo" rows={5} /></label>
            <fieldset className="inline-choice"><legend>¿Has impartido talleres o experiencias anteriormente?</legend><label><input type="radio" name="previousExperience" value="Sí" required /> Sí</label><label><input type="radio" name="previousExperience" value="No" /> No</label></fieldset>
          </>}

          {collaborationType === 'brand' && <>
            <label>¿Qué tipo de activación o alianza tienes en mente? *<textarea name="proposal" required placeholder="Cuéntanos la idea, objetivo de marca y público al que quieres llegar" rows={5} /></label>
            <label>Producto, servicio o campaña relacionada<input name="campaign" placeholder="Nombre o breve descripción" /></label>
          </>}

          {collaborationType === 'editorial' && <>
            <label>Libro, autora o proyecto editorial *<input name="literaryProject" required placeholder="Título, autora o sello editorial" /></label>
            <label>¿Qué experiencia te gustaría crear? *<textarea name="proposal" required placeholder="Presentación, conversación, firma, club de lectura u otra propuesta" rows={5} /></label>
          </>}

          {collaborationType === 'other' && <label>Cuéntanos tu idea de colaboración *<textarea name="proposal" required placeholder="Describe la propuesta, sus objetivos y cómo imaginas trabajar con Gin & Novels" rows={6} /></label>}

          <label>Honorarios, presupuesto o modelo de colaboración propuesto<textarea name="collaborationModel" placeholder="Honorarios fijos, porcentaje de ventas, intercambio, propuesta abierta…" rows={3} /></label>
          <label>¿Tienes una fecha o temporada en mente?<input name="preferredDate" placeholder="Ej. Primavera 2027, fecha flexible…" /></label>
          <label>¿Hay algo más que debamos saber?<textarea name="additionalNotes" placeholder="Comparte cualquier detalle o enlace adicional" rows={3} /></label>
        </div>

        <div className="form-submit">
          <p>Al enviar, confirmas que la información proporcionada es correcta y autorizas a Gin &amp; Novels a contactarte sobre esta propuesta.</p>
          <button className="button" type="submit">Revisar y enviar propuesta <ArrowRight size={16} /></button>
        </div>
      </form>
    </section>
  )
}

function LiteraryExperiencesPage() {
  return (
    <section className="literary-page">
      <div className="literary-experiences-grid">
        <article className="literary-experience online-experience" id="eventos-en-linea">
          <div className="literary-photo-slot">
            <img className="literary-split-photo literary-split-photo-left" src="/branding/experiencia-literaria-lectura.jpeg" alt="Lectora sosteniendo un libro durante una experiencia literaria de Gin & Novels" />
            <h2 className="literary-photo-title">Eventos<br /><em>en línea</em></h2>
          </div>
          <div className="literary-experience-copy">
            <p className="eyebrow">DESDE CUALQUIER LUGAR</p>
            <p>Experiencias cercanas para compartir lecturas y conversaciones, sin importar la distancia.</p>
            <ul>
              <li><BookOpen size={18} /><span><strong>Bookclubs</strong> Lecturas compartidas y conversaciones guiadas.</span></li>
              <li><MessageCircle size={18} /><span><strong>Ask the Author</strong> Encuentros íntimos para conversar con quienes escriben.</span></li>
            </ul>
            <span className="literary-coming-soon">PRÓXIMAS FECHAS · MUY PRONTO</span>
          </div>
        </article>

        <article className="literary-experience in-person-experience" id="eventos-presenciales">
          <div className="literary-photo-slot">
            <img className="literary-split-photo literary-split-photo-right" src="/branding/experiencia-literaria-lectura.jpeg" alt="" />
            <h2 className="literary-photo-title">Eventos<br /><em>presenciales</em></h2>
          </div>
          <div className="literary-experience-copy">
            <p className="eyebrow">ENCONTRARNOS ALREDEDOR DE UN LIBRO</p>
            <p>Reuniones sensibles para hacer de la lectura una experiencia viva, compartida y memorable.</p>
            <ul>
              <li><BookOpen size={18} /><span><strong>Círculos de lectura</strong> Libros, sobremesa y conversación en espacios especiales.</span></li>
              <li><Sparkles size={18} /><span><strong>Encuentros literarios</strong> Autoras, historias y comunidad frente a frente.</span></li>
            </ul>
            <span className="literary-coming-soon">PRÓXIMAS FECHAS · MUY PRONTO</span>
          </div>
        </article>
      </div>
    </section>
  )
}

function Home({ navigate, onAuth, isAuthenticated, onProfile, hasAccess, onCourseAction }: { navigate: (page: Page) => void, onAuth: (mode: AuthMode) => void, isAuthenticated: boolean, onProfile: () => void, hasAccess: boolean, onCourseAction: () => void }) {
  return (
    <>
      <section className="hero">
        <div className="hero-wash wash-one" /><div className="hero-wash wash-two" />
        <div className="botanical botanical-left">✦ ❧</div><div className="botanical botanical-right">❧</div>
        <div className="hero-content">
          <p className="eyebrow">ARTE PARA HABITARTE</p>
          <h1>CULTURA . CREATIVIDAD . CONEXIÓN<br /><em>Está esperando espacio.</em></h1>
          <div className="hero-actions"><button className="button" onClick={() => navigate('courses')}>Explorar cursos <ArrowRight size={17} /></button><button className="button ghost" onClick={() => document.getElementById('nosotras')?.scrollIntoView({ behavior: 'smooth' })}>Conocer la historia</button></div>
        </div>
        <button
          className="scroll-cue"
          type="button"
          aria-label="Ir a la siguiente sección"
          onClick={() => document.getElementById('nosotras')?.scrollIntoView({ behavior: 'smooth' })}
        >
          <span className="scroll-cue-track" aria-hidden="true"><span /></span>
        </button>
      </section>

      <section className="manifesto" id="nosotras">
        <div className="section-mark"><Feather size={20} /></div>
        <p className="eyebrow">NUESTRA INTENCIÓN</p>
        <h2>Crear también es una forma<br />de volver a casa.</h2>
        <p className="lead">Gin&Novels nace para acompañar a personas sensibles y curiosas a hacerle espacio al arte en su vida cotidiana. Aquí no venimos a perseguir la perfección, sino a practicar la presencia.</p>
        <div className="values-grid">
          <article><span>01</span><Heart /><h3>Intención</h3><p>Hacer del aprendizaje artístico un ritual amable, cercano y profundamente humano.</p></article>
          <article>
            <span>02</span><Palette /><h3>Misión</h3>
            <div className="value-copy">
              <p>Crear experiencias culturales y creativas que inspiren, conecten y despierten emociones a través de la literatura, el arte, el bienestar y el storytelling.</p>
              <p>En Gin &amp; Novels creemos que las historias no solo se leen o se escuchan: también se viven.</p>
              <p>Nuestra misión es transformar intereses compartidos en experiencias memorables, diseñando espacios donde la creatividad, la curiosidad y las conexiones auténticas se encuentren.</p>
            </div>
          </article>
          <article>
            <span>03</span><BookOpen /><h3>Visión</h3>
            <div className="value-copy">
              <p>Convertirnos en una marca referente de experiencias culturales y de lifestyle, reconocida por crear propuestas innovadoras que integren literatura, arte, entretenimiento y bienestar.</p>
              <p>Aspiramos a construir una comunidad que trascienda los formatos tradicionales, donde cada experiencia sea una oportunidad para descubrir nuevas pasiones, explorar nuestra creatividad y conectar con personas que comparten nuestra forma de disfrutar la vida.</p>
            </div>
          </article>
        </div>
      </section>

      <section className="featured-course">
        <div className="course-art" aria-label="Ilustración abstracta de acuarela">
          <div className="paper-label"><span>CURSO 01</span><strong>ACUARELA<br />BOTÁNICA</strong><small>una pausa para pintar</small></div>
          <div className="paint-blob blob-a" /><div className="paint-blob blob-b" /><div className="paint-blob blob-c" />
        </div>
        <div className="featured-copy">
          <p className="eyebrow">CURSO DESTACADO</p>
          <h2>Acuarela botánica:<br /><em>pinta tu propio jardín</em></h2>
          <p>Un recorrido para comenzar desde cero, conocer tus materiales y crear una pieza botánica suelta, luminosa y personal.</p>
          <div className="course-meta"><span><img className="course-meta-icon" src="/branding/generated/course-icons/play-botanico.png" alt="" /> 10 lecciones</span><span><img className="course-meta-icon" src="/branding/generated/course-icons/reloj-botanico.png" alt="" /> 3 h 04 min</span><span><img className="course-meta-icon" src="/branding/generated/course-icons/paleta-botanica.png" alt="" /> Nivel inicial</span></div>
          <button className="button" onClick={onCourseAction}>{hasAccess ? 'Continuar el curso' : 'Desbloquear curso'} {hasAccess ? <ArrowRight size={17} /> : <LockKeyhole size={16} />}</button>
        </div>
      </section>

      <section className="process-section">
        <p className="eyebrow">APRENDE A TU RITMO</p><h2>Pequeños pasos. <em>Hallazgos reales.</em></h2>
        <div className="process-line"><article><b>01</b><h3>Elige tu curiosidad</h3><p>Encuentra una práctica que te invite a comenzar.</p></article><article><b>02</b><h3>Hazle un espacio</h3><p>Lecciones breves para aprender sin presión.</p></article><article><b>03</b><h3>Crea algo tuyo</h3><p>Termina una obra y desloquea nuevas ganas de aprender.</p></article></div>
      </section>

      <section className="join-section">
        <img src="/branding/monogram-merlot.png" alt="" />
        <div>
          <p className="eyebrow">TU MESA ESTÁ LISTA</p>
          <h2>Empieza donde estás,<br /><em>con lo que tienes.</em></h2>
          <p>{isAuthenticated ? 'Tu sesión ya está activa. Explora los cursos o administra tu perfil cuando quieras.' : 'Crea tu cuenta y guarda tu progreso. El resto lo construimos paso a paso.'}</p>
        </div>
        {isAuthenticated ? (
          <button className="button cream" onClick={hasAccess ? () => navigate('course') : onProfile}>
            {hasAccess ? 'Continuar mi curso' : 'Ir a mi perfil'} <ArrowRight size={17} />
          </button>
        ) : (
          <button className="button cream" onClick={() => onAuth('signup')}>Crear mi cuenta <ArrowRight size={17} /></button>
        )}
      </section>
    </>
  )
}

function Courses({ navigate, userName, purchases, onCourseAction, catalog }: { navigate: (page: Page) => void, userName: string, purchases: CourseId[], onCourseAction: (id: CourseId) => void, catalog: Record<CourseId, CourseRecord> }) {
  const accessLabel = (id: CourseId) => userName && purchases.includes(id) ? 'DESBLOQUEADO' : 'CURSO BLOQUEADO'
  const priceLabel = (id: CourseId) => {
    const course = catalog[id]
    const activePrice = currentCoursePrice(course)
    return <>{activePrice < course.price && <del>${course.price}</del>} ${activePrice} MXN</>
  }
  return (
    <section className="catalog-page">
      <div className="catalog-intro"><p className="eyebrow">NUESTRA BIBLIOTECA CREATIVA</p><h1>Cursos para aprender<br /><em>con las manos y el corazón.</em></h1><p>Inicia sesión, elige tu curso y desbloquea el contenido con una compra simulada. No se realiza ningún cargo real.</p></div>
      <div className="catalog-grid">
        <article className={`course-card watercolor-course ${purchases.includes('watercolor') ? 'unlocked' : 'locked'}`}>
          <div className="card-art watercolor-card"><span>NUEVO</span><i>acuarela<br />botánica</i></div>
          <div className="card-content"><div><div className="access-status">{purchases.includes('watercolor') ? <ShieldCheck size={14} /> : <LockKeyhole size={14} />} {accessLabel('watercolor')}</div><small>CURSO 01 · {catalog.watercolor.level.toUpperCase()}</small><h2>{catalog.watercolor.title}</h2><p>{catalog.watercolor.description}</p></div><div className="course-purchase-row"><div><strong>{purchases.includes('watercolor') ? 'Ya es tuyo' : priceLabel('watercolor')}</strong><small>10 lecciones · 3 h 04 min</small></div><button className="card-action" onClick={() => onCourseAction('watercolor')}>{userName && purchases.includes('watercolor') ? <>Entrar <ArrowRight size={16} /></> : !userName && purchases.includes('watercolor') ? <>Iniciar sesión <User size={16} /></> : <>Comprar <ShoppingBag size={16} /></>}</button></div></div>
        </article>
        <article className={`course-card ${purchases.includes('ink') ? 'unlocked' : 'locked'}`}><div className="card-art ink-card"><span>NUEVO</span><i>tinta &<br />observación</i></div><div className="card-content"><div><div className="access-status">{purchases.includes('ink') ? <ShieldCheck size={14} /> : <LockKeyhole size={14} />} {accessLabel('ink')}</div><small>CURSO 02 · {catalog.ink.level.toUpperCase()}</small><h2>{catalog.ink.subtitle}</h2><p>{catalog.ink.description}</p></div><div className="course-purchase-row"><div><strong>{purchases.includes('ink') ? 'Ya es tuyo' : priceLabel('ink')}</strong><small>{purchases.includes('ink') ? 'Contenido próximamente' : 'Compra demo · sin cargos'}</small></div><button className="card-action" disabled={Boolean(userName && purchases.includes('ink'))} onClick={() => onCourseAction('ink')}>{userName && purchases.includes('ink') ? <>Adquirido <Check size={16} /></> : !userName && purchases.includes('ink') ? <>Iniciar sesión <User size={16} /></> : <>Comprar <ShoppingBag size={16} /></>}</button></div></div></article>
        <article className={`course-card ${purchases.includes('color') ? 'unlocked' : 'locked'}`}><div className="card-art color-card"><span>NUEVO</span><i>color<br />sin miedo</i></div><div className="card-content"><div><div className="access-status">{purchases.includes('color') ? <ShieldCheck size={14} /> : <LockKeyhole size={14} />} {accessLabel('color')}</div><small>CURSO 03 · {catalog.color.level.toUpperCase()}</small><h2>{catalog.color.subtitle}</h2><p>{catalog.color.description}</p></div><div className="course-purchase-row"><div><strong>{purchases.includes('color') ? 'Ya es tuyo' : priceLabel('color')}</strong><small>{purchases.includes('color') ? 'Contenido próximamente' : 'Compra demo · sin cargos'}</small></div><button className="card-action" disabled={Boolean(userName && purchases.includes('color'))} onClick={() => onCourseAction('color')}>{userName && purchases.includes('color') ? <>Adquirido <Check size={16} /></> : !userName && purchases.includes('color') ? <>Iniciar sesión <User size={16} /></> : <>Comprar <ShoppingBag size={16} /></>}</button></div></div></article>
      </div>
    </section>
  )
}

function CourseAccessGate({ course, userName, owned, onAuth, onPurchase, navigate }: { course: CourseRecord, userName: string, owned: boolean, onAuth: (mode: AuthMode) => void, onPurchase: () => void, navigate: (page: Page) => void }) {
  return <section className="access-gate"><button className="back-link" onClick={() => navigate('courses')}><ArrowLeft size={17} /> Volver a cursos</button><div className="access-gate-card"><div className="access-gate-art watercolor-card"><i>acuarela<br />botánica</i></div><div className="access-gate-copy"><span className="gate-icon"><LockKeyhole /></span><p className="eyebrow">CONTENIDO PROTEGIDO</p><h1>{owned && !userName ? <>Inicia sesión para<br /><em>volver a tu curso.</em></> : <>Desbloquea tu<br /><em>próximo jardín.</em></>}</h1><p>{owned && !userName ? 'Este curso ya está asociado a tu cuenta. Inicia sesión para recuperar el acceso.' : 'Desbloquea el curso para acceder a sus lecciones, guardar tu progreso y usar tu portafolio.'}</p><div className="gate-price">{owned ? <><ShieldCheck /> Curso adquirido</> : <><strong>${currentCoursePrice(course)} MXN</strong><small>Pago simulado · no se realizará ningún cargo</small></>}</div><button className="button full" onClick={() => owned && !userName ? onAuth('login') : onPurchase()}>{owned && !userName ? 'Iniciar sesión' : 'Desbloquear curso'} <ArrowRight size={17} /></button></div></div></section>
}

function Course({ lessons, completed, toggleLesson, navigate, userName, onAuth }: { lessons: Lesson[], completed: number[], toggleLesson: (id: number) => void, navigate: (page: Page) => void, userName: string, onAuth: (mode: AuthMode) => void }) {
  const progress = Math.round((completed.length / lessons.length) * 100)
  const courseRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const course = courseRef.current
    if (!course) return
    const assets = Array.from(course.querySelectorAll<HTMLElement>('[data-botanical-reveal]'))
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reducedMotion || !('IntersectionObserver' in window)) {
      assets.forEach((asset) => asset.classList.add('is-visible'))
      return
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    }, { threshold: .18, rootMargin: '0px 0px -8% 0px' })

    assets.forEach((asset) => observer.observe(asset))
    return () => observer.disconnect()
  }, [])

  return (
    <section className="course-page" ref={courseRef}>
      <div className="course-botanical-layer" aria-hidden="true">
        {courseBotanicalAssets.map((asset) => (
          <span
            className="course-botanical-asset"
            data-botanical-reveal
            key={asset.id}
            style={{
              top: asset.top,
              left: asset.left,
              right: asset.right,
              width: asset.width,
              transitionDelay: `${asset.delay}ms`,
              '--botanical-opacity': asset.opacity,
              '--botanical-blur': `${asset.blur}px`,
            } as CSSProperties}
          >
            <img src={asset.src} alt="" loading="lazy" style={{ transform: `rotate(${asset.rotate})` }} />
          </span>
        ))}
      </div>
      <button className="back-link" onClick={() => navigate('courses')}><ArrowLeft size={17} /> Todos los cursos</button>
      <div className="course-hero">
        <div className="course-title-block"><p className="eyebrow">CURSO 01 · NIVEL INICIAL</p><h1>Acuarela botánica:<br /><em>pinta tu propio jardín</em></h1><p>Aprende a observar, mezclar y soltar el pincel. No necesitas experiencia previa: solo curiosidad y un poco de agua.</p><div className="course-meta"><span><img className="course-meta-icon" src="/branding/generated/course-icons/play-botanico.png" alt="" /> 10 lecciones</span><span><img className="course-meta-icon" src="/branding/generated/course-icons/reloj-botanico.png" alt="" /> 3 h 04 min</span><span><img className="course-meta-icon" src="/branding/generated/course-icons/paleta-botanica.png" alt="" /> Proyecto final</span></div></div>
        <div className="course-art course-art-large"><div className="paper-label"><span>GIN&NOVELS PRESENTA</span><strong>ACUARELA<br />BOTÁNICA</strong><small>con calma y curiosidad</small></div><div className="paint-blob blob-a" /><div className="paint-blob blob-b" /><div className="paint-blob blob-c" /></div>
      </div>
      <div className="course-body">
        <div className="lessons-column">
          <div className="lessons-heading"><div><p className="eyebrow">PROGRAMA DEL CURSO</p><h2>10 lecciones para florecer</h2></div><div className="progress-label"><span>{completed.length} de 10 completadas</span><div><i style={{ width: `${progress}%` }} /></div></div></div>
          <div className="lesson-list">
            {lessons.map((lesson) => <button className={`${completed.includes(lesson.id) ? 'lesson completed' : 'lesson'} lesson-available`} key={lesson.id} onClick={() => userName ? navigate(`lesson${lesson.id}`) : onAuth('signup')}>
              <span className="lesson-number">{completed.includes(lesson.id) ? <Check size={18} /> : String(lesson.id).padStart(2, '0')}</span>
              <span className="lesson-info"><strong>{lesson.title}</strong><small>{lesson.description}</small><em className="lesson-ready">LECCIÓN DISPONIBLE</em></span><span className="lesson-duration">{lesson.duration}</span><Play size={17} />
            </button>)}
          </div>
        </div>
        <aside className="course-aside"><div className="course-aside-heading"><p className="eyebrow">ANTES DE EMPEZAR</p><h3>Lo que vas a necesitar</h3></div><ul><li>Papel para acuarela de 300 g</li><li>Un pincel redondo mediano</li><li>Acuarelas: amarillo, azul y magenta</li><li>Dos frascos con agua y un paño</li><li>Un espacio de 30 minutos para ti</li></ul><div className="aside-note"><Sparkles size={18} /><p>No necesitas materiales perfectos. Te ayudaremos a adaptar cada ejercicio a lo que ya tienes en casa.</p></div>{!userName && <button className="button full" onClick={() => onAuth('signup')}>Guardar mi avance</button>}</aside>
      </div>
    </section>
  )
}

const PORTFOLIO_DB = 'gin-novels-local'
const PORTFOLIO_STORE = 'lesson-six-portfolio'

function openPortfolioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PORTFOLIO_DB, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(PORTFOLIO_STORE)) db.createObjectStore(PORTFOLIO_STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function getPortfolioItems(lessonId: number, userId: string): Promise<PortfolioItem[]> {
  if (!userId) return []
  const db = await openPortfolioDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction(PORTFOLIO_STORE, 'readonly').objectStore(PORTFOLIO_STORE).getAll()
    request.onsuccess = () => resolve((request.result as PortfolioItem[])
      .filter((item) => item.userId === userId && (item.lessonId ?? 6) === lessonId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
    request.onerror = () => reject(request.error)
  })
}

async function savePortfolioItem(item: PortfolioItem) {
  const db = await openPortfolioDb()
  return new Promise<void>((resolve, reject) => {
    const request = db.transaction(PORTFOLIO_STORE, 'readwrite').objectStore(PORTFOLIO_STORE).put(item)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

async function deletePortfolioItem(id: string) {
  const db = await openPortfolioDb()
  return new Promise<void>((resolve, reject) => {
    const request = db.transaction(PORTFOLIO_STORE, 'readwrite').objectStore(PORTFOLIO_STORE).delete(id)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

async function deleteUserPortfolioItems(userId: string) {
  if (!userId) return
  try {
    const db = await openPortfolioDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PORTFOLIO_STORE, 'readwrite')
      const store = tx.objectStore(PORTFOLIO_STORE)
      const request = store.getAll()
      request.onsuccess = () => {
        for (const item of request.result as PortfolioItem[]) {
          if (item.userId === userId) store.delete(item.id)
        }
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      request.onerror = () => reject(request.error)
    })
  } catch {
    // Ignore local IndexedDB cleanup failures on account deletion.
  }
}

async function clearUserLocalData(userId: string) {
  if (!userId) return
  localStorage.removeItem(userStorageKey(PURCHASES_STORAGE_BASE, userId))
  localStorage.removeItem(userStorageKey(PROGRESS_STORAGE_BASE, userId))
  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index)
    if (key && key.startsWith(COMMENTS_STORAGE_PREFIX) && key.endsWith(`:${userId}`)) {
      localStorage.removeItem(key)
    }
  }
  await deleteUserPortfolioItems(userId)
}

function LessonPage({ lessons, lessonId, userId, completed, toggleLesson, navigate, userName }: { lessons: Lesson[], lessonId: number, userId: string, completed: number[], toggleLesson: (id: number) => void, navigate: (page: Page) => void, userName: string }) {
  const lesson = lessons.find((item) => item.id === lessonId) || lessons[0]
  const commentsKey = userStorageKey(`${COMMENTS_STORAGE_PREFIX}${lessonId}-comments`, userId)
  const [comments, setComments] = useState<Comment[]>(() => readUserJson<Comment[]>(`${COMMENTS_STORAGE_PREFIX}${lessonId}-comments`, userId, []))
  const [message, setMessage] = useState('')
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([])
  const [portfolioUrls, setPortfolioUrls] = useState<Record<string, string>>({})
  const [uploadError, setUploadError] = useState('')

  useEffect(() => {
    setComments(readUserJson<Comment[]>(`${COMMENTS_STORAGE_PREFIX}${lessonId}-comments`, userId, []))
  }, [lessonId, userId])

  useEffect(() => {
    getPortfolioItems(lessonId, userId).then(setPortfolio).catch(() => setUploadError('No pudimos abrir el portafolio local en este navegador.'))
  }, [lessonId, userId])

  useEffect(() => {
    const nextUrls = Object.fromEntries(portfolio.map((item) => [item.id, URL.createObjectURL(item.blob)]))
    setPortfolioUrls(nextUrls)
    return () => Object.values(nextUrls).forEach((url) => URL.revokeObjectURL(url))
  }, [portfolio])

  const addComment = (event: FormEvent) => {
    event.preventDefault()
    if (!message.trim() || !userId) return
    const next = [{ id: crypto.randomUUID(), author: userName || 'Invitada creativa', message: message.trim(), createdAt: new Date().toISOString() }, ...comments]
    setComments(next)
    localStorage.setItem(commentsKey, JSON.stringify(next))
    setMessage('')
  }

  const removeComment = (id: string) => {
    if (!userId) return
    const next = comments.filter((comment) => comment.id !== id)
    setComments(next)
    localStorage.setItem(commentsKey, JSON.stringify(next))
  }

  const uploadEvidence = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!userId) return
    const files = Array.from(event.target.files || [])
    setUploadError('')
    const validFiles = files.filter((file) => file.type.startsWith('image/') && file.size <= 8 * 1024 * 1024)
    if (validFiles.length !== files.length) setUploadError('Cada evidencia debe ser una imagen de máximo 8 MB.')
    for (const file of validFiles) {
      await savePortfolioItem({ id: crypto.randomUUID(), userId, lessonId, name: file.name, createdAt: new Date().toISOString(), blob: file })
    }
    setPortfolio(await getPortfolioItems(lessonId, userId))
    event.target.value = ''
  }

  const removeEvidence = async (id: string) => {
    await deletePortfolioItem(id)
    setPortfolio((items) => items.filter((item) => item.id !== id))
  }

  return (
    <section className="lesson-page">
      <div className="lesson-topbar">
        <button className="back-link" onClick={() => navigate('course')}><ArrowLeft size={17} /> Volver al curso</button>
        <span>ACUARELA BOTÁNICA · LECCIÓN {String(lesson.id).padStart(2, '0')} DE 10</span>
      </div>
      <div className="lesson-layout">
        <aside className="lesson-sidebar">
          <p className="eyebrow">CONTENIDO DEL CURSO</p>
          <h2>Tu ruta creativa</h2>
          <div className="mini-progress"><i style={{ width: `${Math.round((completed.length / lessons.length) * 100)}%` }} /></div>
          <nav aria-label="Lecciones del curso">
            {lessons.map((item) => <button key={item.id} className={item.id === lesson.id ? 'active' : ''} onClick={() => item.id === lesson.id ? undefined : navigate(`lesson${item.id}`)}><span>{completed.includes(item.id) ? <Check size={14} /> : String(item.id).padStart(2, '0')}</span><b>{item.title}</b>{item.id === lesson.id && <Play size={14} />}</button>)}
          </nav>
        </aside>

        <div className="lesson-content">
          <header className="lesson-intro">
            <div><p className="eyebrow">LECCIÓN {String(lesson.id).padStart(2, '0')} · {lesson.duration.toUpperCase()}</p><h1>{lesson.headline[0]}<br /><em>{lesson.headline[1]}</em></h1><p>{lesson.intro}</p></div>
            <img src="/branding/monogram-merlot.png" alt="" />
          </header>

          <div className="video-frame">
            <div className="video-viewport">
              <iframe src={`https://www.youtube-nocookie.com/embed/${lesson.videoId ?? sharedWatercolorVideoId}?rel=0`} title={`Lección ${lesson.id}: ${lesson.title}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
            </div>
          </div>

          <section className="lesson-notes">
            <div><p className="eyebrow">EN ESTA LECCIÓN</p><h2>{lesson.reflection[0]}<br /><em>{lesson.reflection[1]}</em></h2></div>
            <div className="learning-points">{lesson.points.map((point, index) => <p key={point}><span>{String(index + 1).padStart(2, '0')}</span>{point}</p>)}</div>
          </section>

          <section className="portfolio-section">
            <div className="section-heading-row"><div><p className="eyebrow">MI PORTAFOLIO</p><h2>Guarda tus <em>hallazgos</em></h2><p>Sube fotografías de tus ejercicios. Por ahora se guardan únicamente en este navegador y dispositivo.</p></div><label className="button upload-button"><Upload size={17} /> Subir evidencia<input type="file" accept="image/*" multiple onChange={uploadEvidence} /></label></div>
            {uploadError && <p className="form-error">{uploadError}</p>}
            {portfolio.length === 0 ? <div className="empty-portfolio"><ImageIcon size={32} /><h3>Tu mesa está lista</h3><p>Cuando termines tu ejercicio, sube una foto para comenzar tu portafolio.</p></div> : <div className="portfolio-grid">{portfolio.map((item) => <figure key={item.id}><img src={portfolioUrls[item.id]} alt={`Evidencia: ${item.name}`} /><figcaption><span><b>{item.name}</b><small>{new Date(item.createdAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><button onClick={() => removeEvidence(item.id)} aria-label={`Eliminar ${item.name}`}><Trash2 size={16} /></button></figcaption></figure>)}</div>}
            <div className="drive-note"><Sparkles size={18} /><p><strong>Próximamente:</strong> podrás vincular Google Drive para organizar automáticamente tus evidencias por curso y lección.</p></div>
          </section>

          <section className="comments-section">
            <div className="section-heading-row"><div><p className="eyebrow">CONVERSACIÓN</p><h2>Comparte tu proceso</h2><p>Cuéntanos qué descubriste, qué te costó o qué te gustaría intentar después.</p></div><MessageCircle size={40} /></div>
            <form onSubmit={addComment}><div className="comment-avatar">{(userName || 'I').charAt(0).toUpperCase()}</div><label><span>{userName || 'Invitada creativa'}</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Escribe una nota sobre tu práctica..." maxLength={600} required /><small>{message.length}/600</small></label><button className="button" type="submit">Publicar comentario</button></form>
            <div className="comment-list">{comments.length === 0 ? <div className="empty-comments"><p>Sé la primera en dejar una nota sobre esta práctica.</p></div> : comments.map((comment) => <article key={comment.id}><div className="comment-avatar">{comment.author.charAt(0).toUpperCase()}</div><div><header><span><strong>{comment.author}</strong><time>{new Date(comment.createdAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}</time></span><button onClick={() => removeComment(comment.id)} aria-label="Eliminar comentario"><Trash2 size={15} /></button></header><p>{comment.message}</p></div></article>)}</div>
          </section>

          <div className="lesson-complete-card"><div><Check size={22} /><span><strong>¿Terminaste tu práctica?</strong><small>Marca la lección para guardar tu progreso local.</small></span></div><button className={completed.includes(lesson.id) ? 'button completed-button' : 'button'} onClick={() => toggleLesson(lesson.id)}>{completed.includes(lesson.id) ? 'Lección completada' : 'Marcar como completada'}</button></div>
        </div>
      </div>
    </section>
  )
}

function AuthModal({ mode, setMode, close, saveUser, initialError = '' }: { mode: AuthMode, setMode: (mode: AuthMode) => void, close: () => void, saveUser: (user: SupabaseUser) => void, initialError?: string }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [authError, setAuthError] = useState(initialError)
  const [authNotice, setAuthNotice] = useState('')
  const [confirmationEmail, setConfirmationEmail] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')
    setConfirmationEmail('')
    if (!supabase) {
      setAuthError('La conexión con Supabase todavía no está configurada.')
      return
    }

    const cleanEmail = email.trim()
    const cleanName = name.trim()
    if (mode === 'signup' && !cleanName) {
      setAuthError('Escribe tu nombre para crear tu cuenta.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: cleanName },
            emailRedirectTo: authRedirectUrl(),
          },
        })
        if (error) throw error
        if (data.session && data.user) {
          saveUser(data.user)
          return
        }
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setAuthError('Ya existe una cuenta con este correo. Inicia sesión para entrar.')
          return
        }
        setConfirmationEmail(cleanEmail)
        setAuthNotice('Tu cuenta se creó, pero falta confirmar tu correo. Revisa tu bandeja (o spam) y abre el enlace para entrar.')
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setConfirmationEmail(cleanEmail)
          }
          throw error
        }
        if (data.user) saveUser(data.user)
      }
    } catch (error) {
      setAuthError(friendlyAuthError(error))
    } finally {
      setSubmitting(false)
    }
  }

  const resendConfirmation = async () => {
    if (!supabase || !confirmationEmail) return
    setAuthError('')
    setAuthNotice('')
    setSubmitting(true)
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: confirmationEmail,
      options: { emailRedirectTo: authRedirectUrl() },
    })
    setSubmitting(false)
    if (error) setAuthError(friendlyAuthError(error))
    else setAuthNotice(`Reenviamos el enlace de confirmación a ${confirmationEmail}.`)
  }

  const continueWithGoogle = async () => {
    setAuthError('')
    setAuthNotice('')
    setConfirmationEmail('')
    if (!supabase) {
      setAuthError('La conexión con Supabase todavía no está configurada.')
      return
    }

    setSubmitting(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: authRedirectUrl(),
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) {
      setAuthError(friendlyAuthError(error))
      setSubmitting(false)
    }
  }

  const requestPasswordReset = async () => {
    setAuthError('')
    setAuthNotice('')
    setConfirmationEmail('')
    if (!supabase) {
      setAuthError('La conexión con Supabase todavía no está configurada.')
      return
    }
    if (!email.trim()) {
      setAuthError('Escribe tu correo para enviarte el enlace de recuperación.')
      return
    }
    setSubmitting(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authRedirectUrl(),
    })
    setSubmitting(false)
    if (error) setAuthError(friendlyAuthError(error))
    else setAuthNotice('Te enviamos un enlace seguro para cambiar tu contraseña.')
  }

  useEffect(() => {
    setAuthError(initialError)
    setAuthNotice('')
    setConfirmationEmail('')
  }, [mode, initialError])

  useEffect(() => {
    const dismissOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && close()
    window.addEventListener('keydown', dismissOnEscape)
    return () => window.removeEventListener('keydown', dismissOnEscape)
  }, [close])

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.currentTarget === event.target && close()}>
      <div className="auth-modal" role="dialog" aria-modal="true" aria-label={mode === 'signup' ? 'Crear cuenta' : 'Iniciar sesión'}>
        <button className="modal-close" onClick={close} aria-label="Cerrar"><X /></button>
        <img src="/branding/monogram-merlot.png" alt="" />
        <p className="eyebrow">{mode === 'signup' ? 'BIENVENID@ A LA MESA' : 'QUÉ GUSTO VERTE'}</p>
        <h2>{mode === 'signup' ? <>Tu próxima historia<br /><em>empieza aquí.</em></> : <>Continúa donde<br /><em>lo dejaste.</em></>}</h2>
        <p>{mode === 'signup' ? 'Guarda tus experiencias, cursos y descubrimientos en un solo lugar.' : 'Ingresa a tu espacio creativo.'}</p>
        <div className="social-auth" aria-label={mode === 'signup' ? 'Opciones para crear cuenta' : 'Opciones para iniciar sesión'}>
          <button type="button" onClick={() => void continueWithGoogle()} disabled={submitting}>
            <span className="google-mark" aria-hidden="true">G</span>
            {mode === 'signup' ? 'Crear cuenta con Google' : 'Continuar con Google'}
          </button>
        </div>
        <div className="auth-divider"><span>o usa tu correo</span></div>
        <form onSubmit={submit}>
          {mode === 'signup' && <label>Nombre<input value={name} onChange={(event) => setName(event.target.value)} placeholder="¿Cómo te llamamos?" required /></label>}
          <label>Correo electrónico<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="hola@ejemplo.com" required /></label>
          <label>Contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo 8 caracteres" minLength={8} required /></label>
          {mode === 'login' && <button className="forgot-password" type="button" onClick={() => void requestPasswordReset()} disabled={submitting}>¿Olvidaste tu contraseña?</button>}
          {authError && <p className="form-error" role="alert">{authError}</p>}
          {authNotice && <p className="form-success" role="status">{authNotice}</p>}
          {confirmationEmail && (
            <button className="auth-resend" type="button" onClick={() => void resendConfirmation()} disabled={submitting}>
              Reenviar correo de confirmación
            </button>
          )}
          <button className="button full" type="submit" disabled={submitting}>{submitting ? 'Conectando…' : mode === 'signup' ? 'Crear mi cuenta' : 'Entrar a mi cuenta'} {!submitting && <ArrowRight size={17} />}</button>
        </form>
        <small className="demo-note">{supabaseConfigured ? 'Cuenta y sesión protegidas con Supabase Auth.' : 'Autenticación no configurada en este entorno.'}</small>
        <p className="auth-switch">{mode === 'signup' ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'} <button onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}>{mode === 'signup' ? 'Inicia sesión' : 'Regístrate'}</button></p>
      </div>
    </div>
  )
}

function AccountModal({ user, recoveryMode = false, close, onUserUpdated, onPasswordUpdated, onDeleted }: {
  user: SupabaseUser
  recoveryMode?: boolean
  close: () => void
  onUserUpdated: (user: SupabaseUser) => void
  onPasswordUpdated: () => void
  onDeleted: () => Promise<void> | void
}) {
  const [fullName, setFullName] = useState(displayNameForUser(user))
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [showDelete, setShowDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(
    recoveryMode ? 'Restablece tu contraseña escribiendo una nueva clave en la sección de seguridad.' : ''
  )
  const providers = Array.isArray(user.app_metadata?.providers)
    ? user.app_metadata.providers as string[]
    : [String(user.app_metadata?.provider || 'email')]

  const clearMessages = () => {
    setError('')
    setNotice('')
  }

  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearMessages()
    const cleanName = fullName.trim()
    if (!cleanName) {
      setError('Escribe tu nombre para guardarlo.')
      return
    }
    if (!supabase) return
    setBusy(true)
    try {
      const { data, error: authError } = await supabase.auth.updateUser({
        data: { ...user.user_metadata, full_name: cleanName },
      })
      if (authError) throw authError
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ full_name: cleanName, updated_at: new Date().toISOString() })
        .eq('id', user.id)
      if (profileError) throw profileError
      if (data.user) onUserUpdated(data.user)
      setNotice('Tu nombre se actualizó correctamente.')
    } catch (caught) {
      setError(friendlyAuthError(caught))
    } finally {
      setBusy(false)
    }
  }

  const updatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearMessages()
    if (!supabase) return
    if (newPassword.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setBusy(true)
    const { data, error: passwordError } = await supabase.auth.updateUser({ password: newPassword })
    setBusy(false)
    if (passwordError) {
      setError(friendlyAuthError(passwordError))
      return
    }
    if (data.user) onUserUpdated(data.user)
    onPasswordUpdated()
    setNewPassword('')
    setConfirmPassword('')
    setNotice('Tu contraseña se actualizó correctamente.')
  }

  const deleteAccount = async () => {
    clearMessages()
    if (!supabase || deleteConfirmation !== 'ELIMINAR') return
    setBusy(true)
    const { error: deleteError } = await supabase.rpc('delete_user_account')
    if (deleteError) {
      setError(friendlyAuthError(deleteError))
      setBusy(false)
      return
    }
    await supabase.auth.signOut({ scope: 'local' })
    await onDeleted()
  }

  useEffect(() => {
    const dismissOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && !busy && close()
    window.addEventListener('keydown', dismissOnEscape)
    return () => window.removeEventListener('keydown', dismissOnEscape)
  }, [busy, close])

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.currentTarget === event.target && !busy && close()}>
      <div className="account-modal" role="dialog" aria-modal="true" aria-label="Mi perfil">
        <button className="modal-close" onClick={close} aria-label="Cerrar" disabled={busy}><X /></button>
        <header className="account-heading">
          <span className="account-avatar"><User size={28} /></span>
          <div><p className="eyebrow">MI ESPACIO</p><h2>Tu perfil</h2><p>{user.email}</p></div>
        </header>

        <div className="account-provider"><ShieldCheck size={18} /><span><small>Acceso protegido con Supabase</small><strong>{providers.includes('google') ? 'Google conectado' : 'Correo y contraseña'}</strong></span></div>

        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-success" role="status">{notice}</p>}

        <section className="account-section">
          <div><p className="eyebrow">DATOS PERSONALES</p><h3>¿Cómo te llamamos?</h3></div>
          <form onSubmit={updateProfile}>
            <label>Nombre<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" required /></label>
            <button className="button small" type="submit" disabled={busy}>Guardar nombre</button>
          </form>
        </section>

        <section className="account-section">
          <div><p className="eyebrow">SEGURIDAD</p><h3>Cambiar contraseña</h3><p>{providers.includes('google') ? 'Puedes crear una contraseña adicional para entrar también con tu correo.' : 'Usa al menos 8 caracteres.'}</p></div>
          <form onSubmit={updatePassword}>
            <label>Nueva contraseña<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} autoComplete="new-password" required /></label>
            <label>Confirmar contraseña<input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} autoComplete="new-password" required /></label>
            <button className="button small" type="submit" disabled={busy}>Actualizar contraseña</button>
          </form>
        </section>

        <section className="danger-zone">
          {!showDelete ? (
            <><div><p className="eyebrow">ZONA DE RIESGO</p><h3>Eliminar mi cuenta</h3><p>Esta acción elimina definitivamente tu usuario, perfil y rol de Gin &amp; Novels.</p></div><button type="button" onClick={() => { clearMessages(); setShowDelete(true) }}><Trash2 size={16} /> Eliminar cuenta</button></>
          ) : (
            <div className="delete-confirmation">
              <h3>Esta acción no se puede deshacer</h3>
              <p>Escribe <strong>ELIMINAR</strong> para confirmar.</p>
              <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} aria-label="Escribe ELIMINAR para confirmar" />
              <div><button type="button" className="cancel-delete" onClick={() => { setShowDelete(false); setDeleteConfirmation('') }} disabled={busy}>Cancelar</button><button type="button" className="confirm-delete" onClick={() => void deleteAccount()} disabled={busy || deleteConfirmation !== 'ELIMINAR'}><Trash2 size={16} /> {busy ? 'Eliminando…' : 'Eliminar definitivamente'}</button></div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function PanelAccessGate({ title, userName, onAuth, navigate }: { title: string, userName: string, onAuth: (mode: AuthMode) => void, navigate: (page: Page) => void }) {
  return <section className="admin-access-gate"><ShieldCheck size={42} /><h1>{title}</h1><p>{userName ? 'Tu cuenta no tiene acceso a esta sección.' : 'Inicia sesión para continuar.'}</p><button className="button" onClick={() => userName ? navigate('home') : onAuth('login')}>{userName ? 'Volver al inicio' : 'Iniciar sesión'}</button></section>
}

function MyCourses({ catalog, purchases, navigate }: { catalog: Record<CourseId, CourseRecord>, purchases: CourseId[], navigate: (page: Page) => void }) {
  return (
    <section className="admin-page">
      <header className="admin-hero"><div><h1>Mis cursos</h1></div><button className="button ghost" onClick={() => navigate('courses')}>Ver catálogo</button></header>
      <div className="admin-access-panel">
        <div className="admin-students">
          {purchases.length === 0 && <p>Aún no tienes cursos disponibles en tu cuenta.</p>}
          {purchases.map((id) => (
            <article key={id}>
              <div><strong>{catalog[id].title}</strong><span>{catalog[id].subtitle}</span></div>
              <div>{id === 'watercolor'
                ? <button onClick={() => navigate('course')}>Entrar al curso <ArrowRight size={15} /></button>
                : <span>Contenido próximamente</span>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function AdminDashboard({ catalog, lessons, onCatalogChange, onLessonsChange }: {
  catalog: Record<CourseId, CourseRecord>
  lessons: Lesson[]
  onCatalogChange: (catalog: Record<CourseId, CourseRecord>) => void
  onLessonsChange: (lessons: Lesson[]) => void
}) {
  const [tab, setTab] = useState<'courses' | 'lessons' | 'access' | 'commissions' | 'finances' | 'teachers'>('courses')
  const [selectedCourse, setSelectedCourse] = useState<CourseId>('watercolor')
  const [courseDraft, setCourseDraft] = useState<CourseRecord>(catalog.watercolor)
  const [selectedLesson, setSelectedLesson] = useState(lessons[0]?.id || 1)
  const [lessonDraft, setLessonDraft] = useState<Lesson>(lessons[0])
  const [students, setStudents] = useState<AdminStudent[]>([])
  const [accessEmail, setAccessEmail] = useState('')
  const [accessCourse, setAccessCourse] = useState<CourseId>('watercolor')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const currentMonth = new Date().toISOString().slice(0, 7)
  const [commission, setCommission] = useState<CommissionCalculation>({ collaborator: '', period: currentMonth, sales: 0, refunds: 0, rate: 10, bonus: 0 })
  const [financeReport, setFinanceReport] = useState<FinanceReport>({ period: currentMonth, grossIncome: 0, refunds: 0, operatingExpenses: 0, commissions: 0, taxes: 0 })

  useEffect(() => setCourseDraft(catalog[selectedCourse]), [catalog, selectedCourse])
  useEffect(() => {
    const next = lessons.find((lesson) => lesson.id === selectedLesson) || lessons[0]
    if (next) setLessonDraft(next)
  }, [lessons, selectedLesson])

  const loadStudents = async () => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('admin_list_access_accounts')
    if (error) {
      setStatus('No pudimos cargar las alumnas. Verifica que la migración del panel esté aplicada.')
      return
    }
    setStudents((data || []) as AdminStudent[])
  }

  useEffect(() => { if (tab === 'access') void loadStudents() }, [tab])

  const saveCourse = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setStatus('')
    const { error } = await supabase.from('courses').upsert({
      id: courseDraft.id, title: courseDraft.title.trim(), subtitle: courseDraft.subtitle.trim(), description: courseDraft.description.trim(),
      price: courseDraft.price, sale_price: courseDraft.salePrice, sale_starts_at: courseDraft.saleStartsAt || null, sale_ends_at: courseDraft.saleEndsAt || null,
      status: courseDraft.status, level: courseDraft.level.trim(), sort_order: courseDraft.sortOrder,
    })
    setBusy(false)
    if (error) { setStatus(`No se guardó el curso: ${friendlyAuthError(error)}`); return }
    onCatalogChange({ ...catalog, [courseDraft.id]: courseDraft })
    setStatus('Curso y oferta guardados correctamente.')
  }

  const saveLesson = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || !lessonDraft) return
    setBusy(true); setStatus('')
    const { error } = await supabase.from('course_lessons').upsert({
      course_id: 'watercolor', position: lessonDraft.id, title: lessonDraft.title.trim(), duration: lessonDraft.duration.trim(), description: lessonDraft.description.trim(), video_id: lessonDraft.videoId || null,
      headline_primary: lessonDraft.headline[0], headline_secondary: lessonDraft.headline[1], intro: lessonDraft.intro,
      reflection_primary: lessonDraft.reflection[0], reflection_secondary: lessonDraft.reflection[1], point_one: lessonDraft.points[0], point_two: lessonDraft.points[1], point_three: lessonDraft.points[2], status: 'published',
    }, { onConflict: 'course_id,position' })
    setBusy(false)
    if (error) { setStatus(`No se guardó la lección: ${friendlyAuthError(error)}`); return }
    onLessonsChange(lessons.map((lesson) => lesson.id === lessonDraft.id ? lessonDraft : lesson))
    setStatus('Lección actualizada y publicada.')
  }

  const changeAccess = async (email: string, courseId: CourseId, grant: boolean) => {
    if (!supabase || !email.trim()) return
    setBusy(true); setStatus('')
    const { data, error } = await supabase.rpc('admin_set_course_access', { target_email: email.trim().toLowerCase(), target_course_id: courseId, grant_access: grant })
    setBusy(false)
    if (error) { setStatus(`No se pudo cambiar el acceso: ${friendlyAuthError(error)}`); return }
    setAccessEmail('')
    setStatus(data === 'invited' ? 'Acceso reservado. Se activará cuando la persona se registre con ese correo.' : grant ? 'Acceso concedido correctamente.' : 'Acceso retirado correctamente.')
    await loadStudents()
  }

  const updateCourse = <K extends keyof CourseRecord>(key: K, value: CourseRecord[K]) => setCourseDraft((draft) => ({ ...draft, [key]: value }))
  const courseIds = (Object.keys(catalog) as CourseId[]).sort((a, b) => catalog[a].sortOrder - catalog[b].sortOrder)
  const commissionBase = Math.max(0, commission.sales - commission.refunds)
  const commissionAmount = commissionBase * Math.max(0, commission.rate) / 100
  const commissionTotal = commissionAmount + commission.bonus
  const netIncome = financeReport.grossIncome - financeReport.refunds
  const totalOutflows = financeReport.operatingExpenses + financeReport.commissions + financeReport.taxes
  const operatingProfit = netIncome - totalOutflows
  const profitMargin = netIncome > 0 ? operatingProfit / netIncome * 100 : 0

  const exportReport = async (event: FormEvent<HTMLFormElement>, filename: string, title: string, rows: ReportRow[]) => {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    if (submitter instanceof HTMLButtonElement && submitter.value === 'pdf') {
      try {
        const { createAdminPdf } = await import('./lib/adminPdf')
        createAdminPdf(title, rows).save(`${filename}.pdf`)
        setStatus('Descarga del PDF iniciada.')
      } catch {
        setStatus('No se pudo generar el PDF. Inténtalo de nuevo.')
      }
      return
    }
    downloadCsv(`${filename}.csv`, [[`${title} · Gin & Novels`], ...rows])
    setStatus('Descarga del CSV iniciada.')
  }

  const exportCommission = (event: FormEvent<HTMLFormElement>) => {
    const safeName = commission.collaborator.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'colaborador'
    void exportReport(event, `comision-${safeName}-${commission.period || 'periodo'}`, 'Calculadora de comisiones', [
      ['Colaborador', commission.collaborator || 'Sin nombre'], ['Periodo', commission.period],
      ['Ventas brutas (MXN)', commission.sales], ['Devoluciones (MXN)', commission.refunds],
      ['Base comisionable (MXN)', commissionBase], ['Tasa (%)', commission.rate],
      ['Comisión calculada (MXN)', commissionAmount], ['Bono / ajuste (MXN)', commission.bonus],
      ['Total a pagar (MXN)', commissionTotal],
    ])
  }

  const exportFinanceReport = (event: FormEvent<HTMLFormElement>) => {
    void exportReport(event, `reporte-financiero-${financeReport.period || 'periodo'}`, 'Reporte financiero básico', [
      ['Periodo', financeReport.period],
      ['Ingresos brutos (MXN)', financeReport.grossIncome], ['Reembolsos (MXN)', financeReport.refunds],
      ['Ingresos netos (MXN)', netIncome], ['Gastos operativos (MXN)', financeReport.operatingExpenses],
      ['Comisiones (MXN)', financeReport.commissions], ['Impuestos / reservas (MXN)', financeReport.taxes],
      ['Egresos totales (MXN)', totalOutflows], ['Resultado operativo (MXN)', operatingProfit],
      ['Margen operativo (%)', profitMargin.toFixed(2)],
    ])
  }

  return <section className="admin-page">
    <header className="admin-hero"><div><p className="eyebrow">GIN &amp; NOVELS · ADMINISTRACIÓN</p><h1>Todo en un solo <em>lugar.</em></h1><p>Edita el catálogo, administra accesos y prepara los cálculos financieros del negocio.</p></div><span><ShieldCheck size={28} /> Acceso protegido por Supabase</span></header>
    <nav className="admin-tabs" aria-label="Secciones administrativas">
      <button className={tab === 'courses' ? 'active' : ''} onClick={() => { setTab('courses'); setStatus('') }}><Tags size={17} /> Cursos y ofertas</button>
      <button className={tab === 'lessons' ? 'active' : ''} onClick={() => { setTab('lessons'); setStatus('') }}><BookOpen size={17} /> Lecciones</button>
      <button className={tab === 'access' ? 'active' : ''} onClick={() => { setTab('access'); setStatus('') }}><Users size={17} /> Alumnas y accesos</button>
      <button className={tab === 'teachers' ? 'active' : ''} onClick={() => { setTab('teachers'); setStatus('') }}><BookOpen size={17} /> Profesores</button>
      <button className={tab === 'commissions' ? 'active' : ''} onClick={() => { setTab('commissions'); setStatus('') }}><Calculator size={17} /> Comisiones</button>
      <button className={tab === 'finances' ? 'active' : ''} onClick={() => { setTab('finances'); setStatus('') }}><BarChart3 size={17} /> Reportes financieros</button>
    </nav>
    {status && <p className="admin-status" role="status">{status}</p>}
    {tab === 'teachers' && <TeacherManagement courses={courseIds.map((id) => catalog[id])} />}

    {tab === 'courses' && <div className="admin-workspace"><aside className="admin-list"><p className="eyebrow">CATÁLOGO</p>{courseIds.map((id) => <button className={selectedCourse === id ? 'active' : ''} key={id} onClick={() => { setSelectedCourse(id); setStatus('') }}><span>{String(catalog[id].sortOrder).padStart(2, '0')}</span><div><strong>{catalog[id].title}</strong><small>{catalog[id].status === 'published' ? 'Publicado' : catalog[id].status}</small></div></button>)}</aside><form className="admin-editor" onSubmit={saveCourse}><div className="admin-editor-heading"><div><p className="eyebrow">EDITAR CURSO</p><h2>{courseDraft.title}</h2></div><button className="button" disabled={busy}><Save size={16} /> {busy ? 'Guardando…' : 'Guardar cambios'}</button></div><div className="admin-form-grid"><label>Nombre del curso<input value={courseDraft.title} onChange={(event) => updateCourse('title', event.target.value)} required /></label><label>Subtítulo<input value={courseDraft.subtitle} onChange={(event) => updateCourse('subtitle', event.target.value)} required /></label><label className="form-span">Descripción<textarea rows={3} value={courseDraft.description} onChange={(event) => updateCourse('description', event.target.value)} required /></label><label>Precio regular (MXN)<input type="number" min="0" step="1" value={courseDraft.price} onChange={(event) => updateCourse('price', Number(event.target.value))} required /></label><label>Precio de oferta (opcional)<input type="number" min="0" step="1" value={courseDraft.salePrice ?? ''} onChange={(event) => updateCourse('salePrice', event.target.value === '' ? null : Number(event.target.value))} /></label><label>Inicio de oferta<input type="datetime-local" value={courseDraft.saleStartsAt?.slice(0, 16) || ''} onChange={(event) => updateCourse('saleStartsAt', event.target.value || null)} /></label><label>Fin de oferta<input type="datetime-local" value={courseDraft.saleEndsAt?.slice(0, 16) || ''} onChange={(event) => updateCourse('saleEndsAt', event.target.value || null)} /></label><label>Estado<select value={courseDraft.status} onChange={(event) => updateCourse('status', event.target.value as CourseRecord['status'])}><option value="published">Publicado</option><option value="draft">Borrador</option><option value="coming_soon">Próximamente</option><option value="hidden">Oculto</option></select></label><label>Nivel<input value={courseDraft.level} onChange={(event) => updateCourse('level', event.target.value)} /></label></div><div className="admin-offer-preview"><Tags size={22} /><div><small>PRECIO VISIBLE AHORA</small><strong>${currentCoursePrice(courseDraft)} MXN</strong>{courseDraft.salePrice != null && <span>Precio regular: ${courseDraft.price} MXN</span>}</div></div></form></div>}

    {tab === 'lessons' && lessonDraft && <div className="admin-workspace"><aside className="admin-list"><p className="eyebrow">ACUARELA BOTÁNICA</p>{lessons.map((lesson) => <button className={selectedLesson === lesson.id ? 'active' : ''} key={lesson.id} onClick={() => { setSelectedLesson(lesson.id); setStatus('') }}><span>{String(lesson.id).padStart(2, '0')}</span><div><strong>{lesson.title}</strong><small>{lesson.duration}</small></div></button>)}</aside><form className="admin-editor" onSubmit={saveLesson}><div className="admin-editor-heading"><div><p className="eyebrow">EDITAR LECCIÓN {String(lessonDraft.id).padStart(2, '0')}</p><h2>{lessonDraft.title}</h2></div><button className="button" disabled={busy}><Save size={16} /> {busy ? 'Guardando…' : 'Guardar lección'}</button></div><div className="admin-form-grid"><label className="form-span">Título<input value={lessonDraft.title} onChange={(event) => setLessonDraft({ ...lessonDraft, title: event.target.value })} required /></label><label>Duración<input value={lessonDraft.duration} onChange={(event) => setLessonDraft({ ...lessonDraft, duration: event.target.value })} placeholder="14 min" required /></label><label>ID de video YouTube<input value={lessonDraft.videoId || ''} onChange={(event) => setLessonDraft({ ...lessonDraft, videoId: event.target.value })} /></label><label className="form-span">Descripción<textarea rows={2} value={lessonDraft.description} onChange={(event) => setLessonDraft({ ...lessonDraft, description: event.target.value })} /></label><label>Encabezado, primera línea<input value={lessonDraft.headline[0]} onChange={(event) => setLessonDraft({ ...lessonDraft, headline: [event.target.value, lessonDraft.headline[1]] })} /></label><label>Encabezado, segunda línea<input value={lessonDraft.headline[1]} onChange={(event) => setLessonDraft({ ...lessonDraft, headline: [lessonDraft.headline[0], event.target.value] })} /></label><label className="form-span">Introducción<textarea rows={4} value={lessonDraft.intro} onChange={(event) => setLessonDraft({ ...lessonDraft, intro: event.target.value })} /></label></div></form></div>}

    {tab === 'access' && <div className="admin-access-panel"><form onSubmit={(event) => { event.preventDefault(); void changeAccess(accessEmail, accessCourse, true) }}><div><p className="eyebrow">CONCEDER ACCESO</p><h2>Inscribir por correo</h2><p>Puede registrarse después: el acceso se activará automáticamente si usa exactamente este correo.</p></div><label>Correo<input type="email" value={accessEmail} onChange={(event) => setAccessEmail(event.target.value)} placeholder="alumna@correo.com" required /></label><label>Curso<select value={accessCourse} onChange={(event) => setAccessCourse(event.target.value as CourseId)}>{courseIds.map((id) => <option key={id} value={id}>{catalog[id].title}</option>)}</select></label><button className="button" disabled={busy}><Check size={16} /> Conceder acceso</button></form><div className="admin-students"><div className="admin-editor-heading"><div><p className="eyebrow">ACCESOS E INVITACIONES</p><h2>Alumnas y cursos</h2></div><button className="button ghost small" onClick={() => void loadStudents()}>Actualizar</button></div>{students.length === 0 ? <p className="admin-empty">Todavía no hay cuentas ni invitaciones.</p> : students.map((student) => <article key={student.user_id || student.email}><div><strong>{student.full_name || (student.is_registered ? 'Sin nombre' : 'Invitación pendiente')}</strong><span>{student.email}</span><small>{student.is_registered ? `Registro: ${new Date(student.created_at).toLocaleDateString('es-MX')}` : 'Se activará al crear su cuenta'}</small></div><div>{student.course_ids?.length ? student.course_ids.map((id) => <button key={id} onClick={() => isCourseId(id) && void changeAccess(student.email, id, false)} title="Retirar acceso">{isCourseId(id) ? catalog[id].title : id} <X size={13} /></button>) : <em>Sin cursos asignados</em>}</div></article>)}</div></div>}

    {tab === 'commissions' && <div className="admin-finance-workspace">
      <form className="admin-finance-form" onSubmit={exportCommission}>
        <div className="admin-editor-heading"><div><p className="eyebrow">COLABORADORES</p><h2>Calculadora de comisiones</h2></div><Calculator size={30} /></div>
        <p className="admin-finance-intro">Calcula el pago sobre ventas netas. Las devoluciones se restan antes de aplicar la tasa; el bono se suma al final.</p>
        <div className="admin-form-grid">
          <label>Nombre del colaborador<input value={commission.collaborator} onChange={(event) => setCommission({ ...commission, collaborator: event.target.value })} placeholder="Nombre o proyecto" required /></label>
          <label>Periodo<input type="month" value={commission.period} onChange={(event) => setCommission({ ...commission, period: event.target.value })} required /></label>
          <label>Ventas brutas (MXN)<input type="number" min="0" step="0.01" value={commission.sales} onChange={(event) => setCommission({ ...commission, sales: Number(event.target.value) })} /></label>
          <label>Devoluciones (MXN)<input type="number" min="0" step="0.01" value={commission.refunds} onChange={(event) => setCommission({ ...commission, refunds: Number(event.target.value) })} /></label>
          <label>Porcentaje de comisión<input type="number" min="0" max="100" step="0.01" value={commission.rate} onChange={(event) => setCommission({ ...commission, rate: Number(event.target.value) })} /></label>
          <label>Bono o ajuste (MXN)<input type="number" step="0.01" value={commission.bonus} onChange={(event) => setCommission({ ...commission, bonus: Number(event.target.value) })} /></label>
        </div>
        <div className="admin-export-actions">
          <button className="button admin-export-button" type="submit" value="csv"><Download size={16} /> Descargar cálculo CSV</button>
          <button className="button ghost admin-export-button" type="submit" value="pdf"><Download size={16} /> Descargar cálculo PDF</button>
        </div>
      </form>
      <aside className="admin-finance-summary" aria-live="polite">
        <p className="eyebrow">RESUMEN DEL PAGO</p><h2>{commission.collaborator || 'Colaborador'}</h2>
        <dl><div><dt>Base comisionable</dt><dd>{formatMoney(commissionBase)}</dd></div><div><dt>Comisión ({commission.rate || 0}%)</dt><dd>{formatMoney(commissionAmount)}</dd></div><div><dt>Bono / ajuste</dt><dd>{formatMoney(commission.bonus)}</dd></div></dl>
        <div className="admin-finance-total"><span>Total a pagar</span><strong>{formatMoney(commissionTotal)}</strong><small>Periodo {commission.period || 'sin definir'}</small></div>
      </aside>
    </div>}

    {tab === 'finances' && <div className="admin-finance-workspace admin-report-area">
      <form className="admin-finance-form" onSubmit={exportFinanceReport}>
        <div className="admin-editor-heading"><div><p className="eyebrow">FINANZAS</p><h2>Generador de reportes básicos</h2></div><BarChart3 size={30} /></div>
        <p className="admin-finance-intro">Captura los totales del periodo para obtener un estado operativo sencillo y descargarlo en CSV.</p>
        <div className="admin-form-grid">
          <label>Periodo<input type="month" value={financeReport.period} onChange={(event) => setFinanceReport({ ...financeReport, period: event.target.value })} required /></label>
          <label>Ingresos brutos (MXN)<input type="number" min="0" step="0.01" value={financeReport.grossIncome} onChange={(event) => setFinanceReport({ ...financeReport, grossIncome: Number(event.target.value) })} /></label>
          <label>Reembolsos (MXN)<input type="number" min="0" step="0.01" value={financeReport.refunds} onChange={(event) => setFinanceReport({ ...financeReport, refunds: Number(event.target.value) })} /></label>
          <label>Gastos operativos (MXN)<input type="number" min="0" step="0.01" value={financeReport.operatingExpenses} onChange={(event) => setFinanceReport({ ...financeReport, operatingExpenses: Number(event.target.value) })} /></label>
          <label>Comisiones (MXN)<input type="number" min="0" step="0.01" value={financeReport.commissions} onChange={(event) => setFinanceReport({ ...financeReport, commissions: Number(event.target.value) })} /></label>
          <label>Impuestos o reservas (MXN)<input type="number" min="0" step="0.01" value={financeReport.taxes} onChange={(event) => setFinanceReport({ ...financeReport, taxes: Number(event.target.value) })} /></label>
        </div>
        <div className="admin-export-actions">
          <button className="button admin-export-button" type="submit" value="csv"><Download size={16} /> Descargar reporte CSV</button>
          <button className="button ghost admin-export-button" type="submit" value="pdf"><Download size={16} /> Descargar reporte PDF</button>
        </div>
      </form>
      <aside className="admin-finance-summary">
        <p className="eyebrow">ESTADO DEL PERIODO</p><h2>{financeReport.period || 'Sin periodo'}</h2>
        <dl><div><dt>Ingresos netos</dt><dd>{formatMoney(netIncome)}</dd></div><div><dt>Egresos totales</dt><dd>{formatMoney(totalOutflows)}</dd></div><div><dt>Margen operativo</dt><dd>{profitMargin.toFixed(1)}%</dd></div></dl>
        <div className={`admin-finance-total ${operatingProfit < 0 ? 'negative' : ''}`}><span>Resultado operativo</span><strong>{formatMoney(operatingProfit)}</strong><small>{operatingProfit >= 0 ? 'Resultado positivo' : 'Resultado negativo'}</small></div>
      </aside>
    </div>}
  </section>
}

function PurchaseModal({ course, close, confirm }: { course: CourseRecord, close: () => void, confirm: () => void }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.currentTarget === event.target && close()}><div className="purchase-modal" role="dialog" aria-modal="true" aria-label={`Comprar ${course.title}`}><button className="modal-close" onClick={close} aria-label="Cerrar"><X /></button><div className="purchase-icon"><ShoppingBag /></div><p className="eyebrow">COMPRA SIMULADA</p><h2>{course.title}</h2><p className="purchase-subtitle">{course.subtitle}</p><div className="purchase-price"><strong>${currentCoursePrice(course)}</strong><span>MXN</span></div><ul><li><Check size={16} /> Acceso asociado a esta cuenta local</li><li><Check size={16} /> Progreso guardado en este navegador</li><li><Check size={16} /> Sin tarjeta y sin cargos reales</li></ul><div className="demo-purchase-note"><ShieldCheck size={19} /><p>Esta es una demostración. Confirmar no procesa ningún pago ni envía información financiera.</p></div><button className="button full" onClick={confirm}>Confirmar compra demo <ArrowRight size={17} /></button><button className="cancel-purchase" onClick={close}>Ahora no</button></div></div>
}

function Footer({ navigate }: { navigate: (page: Page) => void }) {
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterStatus, setNewsletterStatus] = useState('')

  const subscribe = (event: FormEvent) => {
    event.preventDefault()
    const clean = newsletterEmail.trim().toLowerCase()
    if (!clean) return
    try {
      const existing = JSON.parse(localStorage.getItem('gn-newsletter-subscribers') || '[]') as string[]
      if (!existing.includes(clean)) {
        localStorage.setItem('gn-newsletter-subscribers', JSON.stringify([...existing, clean]))
      }
    } catch {
      // Ignore storage errors for newsletter preview.
    }
    setNewsletterEmail('')
    setNewsletterStatus('¡Gracias! Guardamos tu correo para futuras novedades.')
  }

  return (
    <footer>
      <div className="footer-brand"><img src="/branding/logo-cream.png" alt="Gin&Novels" /><p>Arte, historias y espacios para volver a ti.</p></div>
      <div><b>EXPLORA</b><button onClick={() => navigate('home')}>Inicio</button><button onClick={() => navigate('courses')}>Cursos</button></div>
      <div><b>ENCUÉNTRANOS</b><span>Instagram</span><span>Pinterest</span><a href="mailto:georginany8@gmail.com">georginany8@gmail.com</a></div>
      <div className="footer-letter">
        <b>UNA CARTA DE VEZ EN CUANDO</b>
        <p>Ideas, inspiración y nuevos cursos.</p>
        <form onSubmit={subscribe}>
          <label>
            <input
              type="email"
              value={newsletterEmail}
              onChange={(event) => {
                setNewsletterEmail(event.target.value)
                if (newsletterStatus) setNewsletterStatus('')
              }}
              placeholder="Tu correo electrónico"
              required
            />
            <button type="submit" aria-label="Suscribirme"><ArrowRight /></button>
          </label>
          {newsletterStatus && <small className="footer-letter-status" role="status">{newsletterStatus}</small>}
        </form>
      </div>
      <small>© 2026 GIN&NOVELS · HECHO CON INTENCIÓN</small>
    </footer>
  )
}

export default App
