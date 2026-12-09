import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { User as SupabaseUser } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './lib/supabase'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  Feather,
  Heart,
  Image as ImageIcon,
  LockKeyhole,
  MessageCircle,
  Palette,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react'

type Page = 'home' | 'literary-experiences' | 'creative-experiences' | 'contact' | 'courses' | 'course' | `lesson${number}`
type AuthMode = 'login' | 'signup'
type CourseId = 'watercolor' | 'ink' | 'color'
type AppRole = 'member' | 'admin'
type CollaborationType = 'creative' | 'brand' | 'editorial' | 'other'

const SIGNUP_PROMPT_DISMISSED_AT = 'gn-signup-prompt-dismissed-at'
const SIGNUP_PROMPT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000
const SIGNUP_PROMPT_DELAY_MS = 8_000

const displayNameForUser = (user: SupabaseUser) => {
  const metadata = user.user_metadata as Record<string, unknown>
  const name = metadata.full_name || metadata.name || metadata.display_name
  if (typeof name === 'string' && name.trim()) return name.trim()
  return user.email?.split('@')[0] || 'Artista'
}

const authRedirectUrl = () => `${window.location.origin}/#/`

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

const courseInfo: Record<CourseId, { title: string, subtitle: string, price: number }> = {
  watercolor: { title: 'Acuarela botánica', subtitle: 'Pinta tu propio jardín', price: 799 },
  ink: { title: 'Tinta y observación', subtitle: 'Cuaderno de artista', price: 649 },
  color: { title: 'Color sin miedo', subtitle: 'Teoría del color sensible', price: 599 },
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
    if (lessonId >= 1 && lessonId <= lessons.length) return `lesson${lessonId}`
  }
  if (window.location.hash === '#/curso/acuarela-botanica') return 'course'
  if (window.location.hash === '#/cursos') return 'courses'
  if (window.location.hash === '#/experiencias-literarias') return 'literary-experiences'
  if (window.location.hash === '#/experiencias-creativas') return 'creative-experiences'
  if (window.location.hash === '#/colabora-con-nosotros' || window.location.hash === '#/contacto') return 'contact'
  return 'home'
}

function App() {
  const [page, setPage] = useState<Page>(pageFromHash)
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [authPromptAuto, setAuthPromptAuto] = useState(false)
  const [purchaseModal, setPurchaseModal] = useState<CourseId | null>(null)
  const [pendingPurchase, setPendingPurchase] = useState<CourseId | null>(null)
  const [userId, setUserId] = useState('')
  const [userName, setUserName] = useState('')
  const [userRole, setUserRole] = useState<AppRole>('member')
  const [authReady, setAuthReady] = useState(false)
  const [purchases, setPurchases] = useState<CourseId[]>(() => {
    try { return JSON.parse(localStorage.getItem('gn-purchases') || '[]') }
    catch { return [] }
  })
  const [completed, setCompleted] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem('gn-progress') || '[]') }
    catch { return [] }
  })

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
    const applyUser = (user: SupabaseUser | null) => {
      if (!active) return
      setUserId(user?.id ?? '')
      setUserName(user ? displayNameForUser(user) : '')
      setAuthReady(true)
      if (user) {
        localStorage.setItem(SIGNUP_PROMPT_DISMISSED_AT, String(Date.now()))
        setAuthPromptAuto(false)
        setAuthMode(null)
      }
    }

    void supabase.auth.getSession().then(({ data }) => applyUser(data.session?.user ?? null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      applyUser(session?.user ?? null)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !userId) {
      setUserRole('member')
      return
    }

    let active = true
    void supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setUserRole(data?.role === 'admin' ? 'admin' : 'member')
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
    setAuthPromptAuto(false)
    setAuthMode(mode)
  }

  const closeAuth = () => {
    if (authPromptAuto) {
      localStorage.setItem(SIGNUP_PROMPT_DISMISSED_AT, String(Date.now()))
    }
    setAuthPromptAuto(false)
    setAuthMode(null)
  }

  const navigate = (next: Page) => {
    const routes: Partial<Record<Page, string>> = {
      home: '#/',
      courses: '#/cursos',
      course: '#/curso/acuarela-botanica',
      'literary-experiences': '#/experiencias-literarias',
      'creative-experiences': '#/experiencias-creativas',
      contact: '#/colabora-con-nosotros',
    }
    window.location.hash = next.startsWith('lesson')
      ? `#/curso/acuarela-botanica/leccion-${next.replace('lesson', '')}`
      : routes[next] || '#/'
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleLesson = (id: number) => {
    const next = completed.includes(id) ? completed.filter((item) => item !== id) : [...completed, id]
    setCompleted(next)
    localStorage.setItem('gn-progress', JSON.stringify(next))
  }

  const saveUser = (user: SupabaseUser) => {
    setUserId(user.id)
    setUserName(displayNameForUser(user))
    localStorage.setItem(SIGNUP_PROMPT_DISMISSED_AT, String(Date.now()))
    setAuthPromptAuto(false)
    setAuthMode(null)
    if (pendingPurchase) {
      if (purchases.includes(pendingPurchase)) {
        if (pendingPurchase === 'watercolor') navigate('course')
      } else {
        setPurchaseModal(pendingPurchase)
      }
      setPendingPurchase(null)
    }
  }

  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    setUserId('')
    setUserName('')
    setUserRole('member')
    localStorage.setItem(SIGNUP_PROMPT_DISMISSED_AT, String(Date.now()))
  }

  const requestPurchase = (id: CourseId) => {
    if (!userName) {
      setPendingPurchase(id)
      setAuthMode('login')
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
    const next = purchases.includes(id) ? purchases : [...purchases, id]
    setPurchases(next)
    localStorage.setItem('gn-purchases', JSON.stringify(next))
    setPurchaseModal(null)
    if (id === 'watercolor') navigate('course')
  }

  const canAccessWatercolor = Boolean(userName && purchases.includes('watercolor'))
  const activeLessonId = page.startsWith('lesson') ? Number(page.replace('lesson', '')) : null

  return (
    <div className="app-shell">
      <Announcement />
      <Header page={page} navigate={navigate} userName={userName} userRole={userRole} onAuth={openAuth} onLogout={logout} />
      <main>
        {page === 'home' && <Home navigate={navigate} onAuth={openAuth} hasAccess={canAccessWatercolor} onCourseAction={() => openOrPurchase('watercolor')} />}
        {page === 'literary-experiences' && <LiteraryExperiencesPage />}
        {page === 'creative-experiences' && <NewSectionPage kind="creative" />}
        {page === 'contact' && <CollaborationPage />}
        {page === 'courses' && <Courses navigate={navigate} userName={userName} purchases={purchases} onCourseAction={openOrPurchase} />}
        {page === 'course' && (canAccessWatercolor ? <Course completed={completed} toggleLesson={toggleLesson} navigate={navigate} userName={userName} onAuth={openAuth} /> : <CourseAccessGate userName={userName} owned={purchases.includes('watercolor')} onAuth={openAuth} onPurchase={() => requestPurchase('watercolor')} navigate={navigate} />)}
        {activeLessonId && (canAccessWatercolor ? <LessonPage key={activeLessonId} lessonId={activeLessonId} completed={completed} toggleLesson={toggleLesson} navigate={navigate} userName={userName} /> : <CourseAccessGate userName={userName} owned={purchases.includes('watercolor')} onAuth={openAuth} onPurchase={() => requestPurchase('watercolor')} navigate={navigate} />)}
      </main>
      <Footer navigate={navigate} />
      {authMode && <AuthModal mode={authMode} setMode={setAuthMode} close={closeAuth} saveUser={saveUser} />}
      {purchaseModal && <PurchaseModal courseId={purchaseModal} close={() => setPurchaseModal(null)} confirm={() => confirmPurchase(purchaseModal)} />}
    </div>
  )
}

function Announcement() {
  return <div className="announcement"><Sparkles size={14} /> TU CREATIVIDAD TAMBIÉN MERECE UN LUGAR DONDE CRECER <Sparkles size={14} /></div>
}

function Header({ page, navigate, userName, userRole, onAuth, onLogout }: {
  page: Page
  navigate: (page: Page) => void
  userName: string
  userRole: AppRole
  onAuth: (mode: AuthMode) => void
  onLogout: () => void
}) {
  const go = (next: Page) => navigate(next)
  const navItems: { page: Page, href: string, label: string }[] = [
    { page: 'home', href: '#/', label: 'Inicio' },
    { page: 'literary-experiences', href: '#/experiencias-literarias', label: 'Experiencias literarias' },
    { page: 'creative-experiences', href: '#/experiencias-creativas', label: 'Experiencias creativas' },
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
          {userName ? <><span><User size={16} /> Hola, {userName.split(' ')[0]} {userRole === 'admin' && <b className="admin-badge">Administrador</b>}</span><button onClick={onLogout}>Cerrar sesión</button></> : <><button onClick={() => onAuth('login')}>Iniciar sesión</button><button onClick={() => onAuth('signup')}>Crear cuenta</button></>}
        </div>
      </nav>
      <div className="header-actions">
        {userName ? (
          <div className="user-pill"><span><User size={16} /> Hola, {userName.split(' ')[0]} {userRole === 'admin' && <b className="admin-badge">Admin</b>}</span><button onClick={onLogout}>Salir</button></div>
        ) : (
          <><button className="text-button" onClick={() => onAuth('login')}>Iniciar sesión</button><button className="button small" onClick={() => onAuth('signup')}>Crear cuenta</button></>
        )}
      </div>
    </header>
  )
}

function NewSectionPage({ kind }: { kind: 'literary' | 'creative' }) {
  const content = {
    literary: {
      eyebrow: 'HISTORIAS PARA HABITAR',
      title: 'Experiencias literarias',
      description: 'Encuentros, lecturas y espacios para descubrir nuevas historias en compañía.',
      note: 'Muy pronto compartiremos aquí nuestras próximas experiencias literarias.',
      icon: <BookOpen size={30} />,
    },
    creative: {
      eyebrow: 'CREAR PARA CONECTAR',
      title: 'Experiencias creativas',
      description: 'Talleres y momentos sensibles para explorar ideas, materiales y nuevas formas de expresión.',
      note: 'Muy pronto compartiremos aquí nuestras próximas experiencias creativas.',
      icon: <Palette size={30} />,
    },
  }[kind]

  return (
    <section className="new-section-page">
      <div className="new-section-card">
        <span className="new-section-icon">{content.icon}</span>
        <p className="eyebrow">{content.eyebrow}</p>
        <h1>{content.title}</h1>
        {kind === 'creative' && (
          <figure className="creative-experience-photo">
            <img src="/branding/experiencia-creativa-pintura.jpeg" alt="Participante pintando una obra durante una experiencia creativa de Gin & Novels" />
          </figure>
        )}
        <p className="new-section-description">{content.description}</p>
        <p className="new-section-note">{content.note}</p>
      </div>
    </section>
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
          </div>
          <div className="literary-experience-copy">
            <p className="eyebrow">DESDE CUALQUIER LUGAR</p>
            <h2>Eventos<br /><em>en línea</em></h2>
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
          </div>
          <div className="literary-experience-copy">
            <p className="eyebrow">ENCONTRARNOS ALREDEDOR DE UN LIBRO</p>
            <h2>Eventos<br /><em>presenciales</em></h2>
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

function Home({ navigate, onAuth, hasAccess, onCourseAction }: { navigate: (page: Page) => void, onAuth: (mode: AuthMode) => void, hasAccess: boolean, onCourseAction: () => void }) {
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
        <div><p className="eyebrow">TU MESA ESTÁ LISTA</p><h2>Empieza donde estás,<br /><em>con lo que tienes.</em></h2><p>Crea tu cuenta y guarda tu progreso. El resto lo construimos paso a paso.</p></div>
        <button className="button cream" onClick={() => onAuth('signup')}>Crear mi cuenta <ArrowRight size={17} /></button>
      </section>
    </>
  )
}

function Courses({ navigate, userName, purchases, onCourseAction }: { navigate: (page: Page) => void, userName: string, purchases: CourseId[], onCourseAction: (id: CourseId) => void }) {
  const accessLabel = (id: CourseId) => userName && purchases.includes(id) ? 'DESBLOQUEADO' : 'CURSO BLOQUEADO'
  return (
    <section className="catalog-page">
      <div className="catalog-intro"><p className="eyebrow">NUESTRA BIBLIOTECA CREATIVA</p><h1>Cursos para aprender<br /><em>con las manos y el corazón.</em></h1><p>Inicia sesión, elige tu curso y desbloquea el contenido con una compra simulada. No se realiza ningún cargo real.</p></div>
      <div className="catalog-grid">
        <article className={`course-card watercolor-course ${purchases.includes('watercolor') ? 'unlocked' : 'locked'}`}>
          <div className="card-art watercolor-card"><span>NUEVO</span><i>acuarela<br />botánica</i></div>
          <div className="card-content"><div><div className="access-status">{purchases.includes('watercolor') ? <ShieldCheck size={14} /> : <LockKeyhole size={14} />} {accessLabel('watercolor')}</div><small>CURSO 01 · NIVEL INICIAL</small><h2>Acuarela botánica</h2><p>De las primeras mezclas a tu propio jardín pintado.</p></div><div className="course-purchase-row"><div><strong>{purchases.includes('watercolor') ? 'Ya es tuyo' : '$799 MXN'}</strong><small>10 lecciones · 3 h 04 min</small></div><button className="card-action" onClick={() => onCourseAction('watercolor')}>{userName && purchases.includes('watercolor') ? <>Entrar <ArrowRight size={16} /></> : !userName && purchases.includes('watercolor') ? <>Iniciar sesión <User size={16} /></> : <>Comprar <ShoppingBag size={16} /></>}</button></div></div>
        </article>
        <article className={`course-card ${purchases.includes('ink') ? 'unlocked' : 'locked'}`}><div className="card-art ink-card"><span>NUEVO</span><i>tinta &<br />observación</i></div><div className="card-content"><div><div className="access-status">{purchases.includes('ink') ? <ShieldCheck size={14} /> : <LockKeyhole size={14} />} {accessLabel('ink')}</div><small>CURSO 02 · NIVEL INICIAL</small><h2>Cuaderno de artista</h2><p>Una práctica cotidiana para mirar con más atención.</p></div><div className="course-purchase-row"><div><strong>{purchases.includes('ink') ? 'Ya es tuyo' : '$649 MXN'}</strong><small>{purchases.includes('ink') ? 'Contenido próximamente' : 'Compra demo · sin cargos'}</small></div><button className="card-action" disabled={Boolean(userName && purchases.includes('ink'))} onClick={() => onCourseAction('ink')}>{userName && purchases.includes('ink') ? <>Adquirido <Check size={16} /></> : !userName && purchases.includes('ink') ? <>Iniciar sesión <User size={16} /></> : <>Comprar <ShoppingBag size={16} /></>}</button></div></div></article>
        <article className={`course-card ${purchases.includes('color') ? 'unlocked' : 'locked'}`}><div className="card-art color-card"><span>NUEVO</span><i>color<br />sin miedo</i></div><div className="card-content"><div><div className="access-status">{purchases.includes('color') ? <ShieldCheck size={14} /> : <LockKeyhole size={14} />} {accessLabel('color')}</div><small>CURSO 03 · NIVEL INICIAL</small><h2>Teoría del color sensible</h2><p>Paletas expresivas para contar lo que todavía no tiene palabras.</p></div><div className="course-purchase-row"><div><strong>{purchases.includes('color') ? 'Ya es tuyo' : '$599 MXN'}</strong><small>{purchases.includes('color') ? 'Contenido próximamente' : 'Compra demo · sin cargos'}</small></div><button className="card-action" disabled={Boolean(userName && purchases.includes('color'))} onClick={() => onCourseAction('color')}>{userName && purchases.includes('color') ? <>Adquirido <Check size={16} /></> : !userName && purchases.includes('color') ? <>Iniciar sesión <User size={16} /></> : <>Comprar <ShoppingBag size={16} /></>}</button></div></div></article>
      </div>
    </section>
  )
}

function CourseAccessGate({ userName, owned, onAuth, onPurchase, navigate }: { userName: string, owned: boolean, onAuth: (mode: AuthMode) => void, onPurchase: () => void, navigate: (page: Page) => void }) {
  return <section className="access-gate"><button className="back-link" onClick={() => navigate('courses')}><ArrowLeft size={17} /> Volver a cursos</button><div className="access-gate-card"><div className="access-gate-art watercolor-card"><i>acuarela<br />botánica</i></div><div className="access-gate-copy"><span className="gate-icon"><LockKeyhole /></span><p className="eyebrow">CONTENIDO PROTEGIDO</p><h1>{owned && !userName ? <>Inicia sesión para<br /><em>volver a tu curso.</em></> : <>Desbloquea tu<br /><em>próximo jardín.</em></>}</h1><p>{owned && !userName ? 'Este curso ya está asociado a tu cuenta simulada. Inicia sesión para recuperar el acceso.' : 'Compra el curso en esta demostración para acceder a sus 10 lecciones, guardar tu progreso y usar tu portafolio.'}</p><div className="gate-price">{owned ? <><ShieldCheck /> Curso adquirido</> : <><strong>$799 MXN</strong><small>Pago simulado · no se realizará ningún cargo</small></>}</div><button className="button full" onClick={() => owned && !userName ? onAuth('login') : onPurchase()}>{owned && !userName ? 'Iniciar sesión' : 'Desbloquear curso'} <ArrowRight size={17} /></button></div></div></section>
}

function Course({ completed, toggleLesson, navigate, userName, onAuth }: { completed: number[], toggleLesson: (id: number) => void, navigate: (page: Page) => void, userName: string, onAuth: (mode: AuthMode) => void }) {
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

async function getPortfolioItems(lessonId: number): Promise<PortfolioItem[]> {
  const db = await openPortfolioDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction(PORTFOLIO_STORE, 'readonly').objectStore(PORTFOLIO_STORE).getAll()
    request.onsuccess = () => resolve((request.result as PortfolioItem[])
      .filter((item) => (item.lessonId ?? 6) === lessonId)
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

function LessonPage({ lessonId, completed, toggleLesson, navigate, userName }: { lessonId: number, completed: number[], toggleLesson: (id: number) => void, navigate: (page: Page) => void, userName: string }) {
  const lesson = lessons.find((item) => item.id === lessonId) || lessons[0]
  const commentsKey = `gn-lesson${lessonId}-comments`
  const [comments, setComments] = useState<Comment[]>(() => {
    try { return JSON.parse(localStorage.getItem(commentsKey) || '[]') }
    catch { return [] }
  })
  const [message, setMessage] = useState('')
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([])
  const [portfolioUrls, setPortfolioUrls] = useState<Record<string, string>>({})
  const [uploadError, setUploadError] = useState('')

  useEffect(() => {
    getPortfolioItems(lessonId).then(setPortfolio).catch(() => setUploadError('No pudimos abrir el portafolio local en este navegador.'))
  }, [lessonId])

  useEffect(() => {
    const nextUrls = Object.fromEntries(portfolio.map((item) => [item.id, URL.createObjectURL(item.blob)]))
    setPortfolioUrls(nextUrls)
    return () => Object.values(nextUrls).forEach((url) => URL.revokeObjectURL(url))
  }, [portfolio])

  const addComment = (event: FormEvent) => {
    event.preventDefault()
    if (!message.trim()) return
    const next = [{ id: crypto.randomUUID(), author: userName || 'Invitada creativa', message: message.trim(), createdAt: new Date().toISOString() }, ...comments]
    setComments(next)
    localStorage.setItem(commentsKey, JSON.stringify(next))
    setMessage('')
  }

  const removeComment = (id: string) => {
    const next = comments.filter((comment) => comment.id !== id)
    setComments(next)
    localStorage.setItem(commentsKey, JSON.stringify(next))
  }

  const uploadEvidence = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    setUploadError('')
    const validFiles = files.filter((file) => file.type.startsWith('image/') && file.size <= 8 * 1024 * 1024)
    if (validFiles.length !== files.length) setUploadError('Cada evidencia debe ser una imagen de máximo 8 MB.')
    for (const file of validFiles) {
      await savePortfolioItem({ id: crypto.randomUUID(), lessonId, name: file.name, createdAt: new Date().toISOString(), blob: file })
    }
    setPortfolio(await getPortfolioItems(lessonId))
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

function AuthModal({ mode, setMode, close, saveUser }: { mode: AuthMode, setMode: (mode: AuthMode) => void, close: () => void, saveUser: (user: SupabaseUser) => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')
    if (!supabase) {
      setAuthError('La conexión con Supabase todavía no está configurada.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo: authRedirectUrl(),
          },
        })
        if (error) throw error
        if (data.session && data.user) saveUser(data.user)
        else setAuthNotice('Te enviamos un correo para confirmar tu cuenta. Ábrelo para completar el registro.')
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        if (data.user) saveUser(data.user)
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'No pudimos completar la solicitud. Inténtalo de nuevo.')
    } finally {
      setSubmitting(false)
    }
  }

  const continueWith = async (provider: 'google' | 'apple') => {
    setAuthError('')
    setAuthNotice('')
    if (!supabase) {
      setAuthError('La conexión con Supabase todavía no está configurada.')
      return
    }

    setSubmitting(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: authRedirectUrl() },
    })
    if (error) {
      setAuthError(error.message)
      setSubmitting(false)
    }
  }

  useEffect(() => {
    setAuthError('')
    setAuthNotice('')
  }, [mode])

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
          <button type="button" onClick={() => void continueWith('google')} disabled={submitting}>
            <span className="google-mark" aria-hidden="true">G</span>
            {mode === 'signup' ? 'Crear cuenta con Google' : 'Continuar con Google'}
          </button>
          <button type="button" onClick={() => void continueWith('apple')} disabled={submitting}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.05 12.54c-.02-2.24 1.83-3.33 1.92-3.38a4.13 4.13 0 0 0-3.25-1.76c-1.37-.14-2.7.82-3.4.82-.72 0-1.8-.8-2.97-.78a4.3 4.3 0 0 0-3.62 2.2c-1.58 2.74-.4 6.76 1.11 8.98.76 1.08 1.64 2.29 2.8 2.24 1.14-.05 1.56-.72 2.94-.72 1.36 0 1.76.72 2.95.7 1.22-.02 1.99-1.08 2.72-2.17.88-1.24 1.23-2.47 1.24-2.53a3.9 3.9 0 0 1-2.44-3.6ZM14.83 5.95a4 4 0 0 0 .92-2.87 4.08 4.08 0 0 0-2.65 1.36 3.8 3.8 0 0 0-.95 2.76 3.37 3.37 0 0 0 2.68-1.25Z" /></svg>
            {mode === 'signup' ? 'Crear cuenta con Apple' : 'Continuar con Apple'}
          </button>
        </div>
        <div className="auth-divider"><span>o usa tu correo</span></div>
        <form onSubmit={submit}>
          {mode === 'signup' && <label>Nombre<input value={name} onChange={(event) => setName(event.target.value)} placeholder="¿Cómo te llamamos?" required /></label>}
          <label>Correo electrónico<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="hola@ejemplo.com" required /></label>
          <label>Contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo 6 caracteres" minLength={6} required /></label>
          {authError && <p className="form-error" role="alert">{authError}</p>}
          {authNotice && <p className="form-success" role="status">{authNotice}</p>}
          <button className="button full" type="submit" disabled={submitting}>{submitting ? 'Conectando…' : mode === 'signup' ? 'Crear mi cuenta' : 'Entrar a mi cuenta'} {!submitting && <ArrowRight size={17} />}</button>
        </form>
        <small className="demo-note">{supabaseConfigured ? 'Cuenta y sesión protegidas con Supabase Auth.' : 'Autenticación no configurada en este entorno.'}</small>
        <p className="auth-switch">{mode === 'signup' ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'} <button onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}>{mode === 'signup' ? 'Inicia sesión' : 'Regístrate'}</button></p>
      </div>
    </div>
  )
}

function PurchaseModal({ courseId, close, confirm }: { courseId: CourseId, close: () => void, confirm: () => void }) {
  const course = courseInfo[courseId]
  return <div className="modal-backdrop" onMouseDown={(event) => event.currentTarget === event.target && close()}><div className="purchase-modal" role="dialog" aria-modal="true" aria-label={`Comprar ${course.title}`}><button className="modal-close" onClick={close} aria-label="Cerrar"><X /></button><div className="purchase-icon"><ShoppingBag /></div><p className="eyebrow">COMPRA SIMULADA</p><h2>{course.title}</h2><p className="purchase-subtitle">{course.subtitle}</p><div className="purchase-price"><strong>${course.price}</strong><span>MXN</span></div><ul><li><Check size={16} /> Acceso asociado a esta cuenta local</li><li><Check size={16} /> Progreso guardado en este navegador</li><li><Check size={16} /> Sin tarjeta y sin cargos reales</li></ul><div className="demo-purchase-note"><ShieldCheck size={19} /><p>Esta es una demostración. Confirmar no procesa ningún pago ni envía información financiera.</p></div><button className="button full" onClick={confirm}>Confirmar compra demo <ArrowRight size={17} /></button><button className="cancel-purchase" onClick={close}>Ahora no</button></div></div>
}

function Footer({ navigate }: { navigate: (page: Page) => void }) {
  return <footer><div className="footer-brand"><img src="/branding/logo-cream.png" alt="Gin&Novels" /><p>Arte, historias y espacios para volver a ti.</p></div><div><b>EXPLORA</b><button onClick={() => navigate('home')}>Inicio</button><button onClick={() => navigate('courses')}>Cursos</button></div><div><b>ENCUÉNTRANOS</b><span>Instagram</span><span>Pinterest</span><span>georginany8@gmail.com</span></div><div className="footer-letter"><b>UNA CARTA DE VEZ EN CUANDO</b><p>Ideas, inspiración y nuevos cursos.</p><label><input placeholder="Tu correo electrónico" /><button aria-label="Suscribirme"><ArrowRight /></button></label></div><small>© 2026 GIN&NOVELS · HECHO CON INTENCIÓN</small></footer>
}

export default App
