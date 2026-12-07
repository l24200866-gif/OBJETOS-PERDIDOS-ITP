'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Check, Eye, EyeOff, GraduationCap, KeyRound, ShieldCheck, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'
import { isStaffEmail, staffPositions } from '@/lib/campus'
import { TermsDialog } from '@/components/terms-dialog'
import { requestPasswordResetEmail } from '@/app/actions'

type AccessMode = 'login' | 'register' | 'recover'

export function AccessView() {
  const router = useRouter()
  const [mode, setMode] = useState<AccessMode>('login')
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [accountType, setAccountType] = useState<'student' | 'staff'>('student')
  const [termsOpen, setTermsOpen] = useState(false)
  const [termsChecked, setTermsChecked] = useState(false)
  const isRegister = mode === 'register'
  const isStaff = isRegister && accountType === 'staff'

  // Aviso cuando la sesión se cerró por inactividad
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('recuperar') === '1') setMode('recover')
    if (new URLSearchParams(window.location.search).get('motivo') === 'inactividad') {
      setMessage('Tu sesión se cerró después de 15 minutos sin actividad. Vuelve a iniciar sesión.')
    }
  }, [])
  const isRecover = mode === 'recover'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')

    if (isRecover) {
      // Se envía un enlace al correo institucional de la cuenta
      const identifier = String(new FormData(event.currentTarget).get('identifier') ?? '')
      setIsSubmitting(true)
      try {
        const result = await requestPasswordResetEmail(identifier)
        if (result.ok) setMessage(result.message ?? 'Revisa tu correo institucional.')
        else setError(result.error)
      } catch {
        setError('No se pudo enviar el correo. Inténtalo de nuevo.')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') ?? '')
    const enrollment = String(form.get('enrollment') ?? '').trim()
    const email = String(form.get('email') ?? '').trim().toLowerCase()
    // Al iniciar sesión se acepta el No.Control (estudiantes) o el correo institucional (personal)
    const loginWithEmail = !isRegister && enrollment.includes('@')

    if (isStaff) {
      if (!isStaffEmail(email)) {
        setError('Usa tu correo institucional con la forma nombre.apellido@pachuca.tecnm.mx.')
        return
      }
    } else if (loginWithEmail) {
      if (!/@pachuca\.tecnm\.mx$/i.test(enrollment)) {
        setError('Ingresa tu correo institucional @pachuca.tecnm.mx.')
        return
      }
    } else if (!/^\d{8}$/.test(enrollment)) {
      setError(isRegister ? 'El número de control debe tener 8 dígitos.' : 'Escribe tu No.Control de 8 dígitos o, si eres personal, tu correo institucional.')
      return
    }

    if (isRegister && !termsChecked) {
      setError('Para crear tu cuenta debes leer y aceptar los términos y condiciones.')
      return
    }

    if (isRegister && password !== form.get('confirm-password')) {
      setError('Las contraseñas no coinciden. Revísalas e inténtalo de nuevo.')
      return
    }

    setIsSubmitting(true)
    try {
      // Primero se crea la cuenta y después se inicia sesión.
      // Así se puede revisar si la cuenta quedó pendiente de aprobación.
      const name = `${String(form.get('first-name') ?? '').trim()} ${String(form.get('last-name') ?? '').trim()}`.trim()
      let result = isRegister
        ? isStaff
          ? await authClient.signUp.email({ email, name, password, program: String(form.get('position') ?? ''), accountType: 'staff' })
          : await authClient.signUp.email({ email, name, username: enrollment, password, program: String(form.get('program') ?? ''), accountType: 'student' })
        : loginWithEmail
          ? await authClient.signIn.email({ email: enrollment.toLowerCase(), password })
          : await authClient.signIn.username({ username: enrollment, password })
      if (isRegister && !result.error) {
        result = isStaff ? await authClient.signIn.email({ email, password }) : await authClient.signIn.username({ username: enrollment, password })
      }

      if (result.error) {
        const code = String(result.error.code ?? '')
        const detail = String(result.error.message ?? '')
        if (/desactivada/i.test(detail)) setError(detail)
        else if (!isRegister) setError(loginWithEmail ? 'Correo o contraseña incorrectos.' : 'Número de control o contraseña incorrectos.')
        else if (/año de ingreso/i.test(detail)) setError(detail)
        else if (/USERNAME_IS_ALREADY_TAKEN|already taken/i.test(code + detail)) setError('Ese número de control ya está registrado. Inicia sesión.')
        else if (/USER_ALREADY_EXISTS|already exists/i.test(code + detail)) setError('Ya existe una cuenta con ese correo.')
        else if (/PASSWORD_TOO_SHORT/i.test(code)) setError('La contraseña debe tener al menos 8 caracteres.')
        else setError(/[áéíóúñ]/i.test(detail) ? detail : 'No se pudo crear la cuenta. Revisa tus datos e inténtalo de nuevo.')
        return
      }

      router.replace('/')
      router.refresh()
    } catch {
      setError('No se pudo completar el acceso. Verifica tus datos e inténtalo de nuevo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="access-page">
      <section className="access-story"><div className="access-brand"><span className="brand-mark brand-mark--logo"><img src="/logos/itp.webp" width={157} height={120} alt="Logo ITP" /></span><span><strong>Objetos Perdidos</strong><small>Instituto Tecnológico de Pachuca</small></span></div><div className="story-content"><span className="story-chip"><Sparkles size={14} /> CAMPUS QUE SE CUIDA</span><h1>Las buenas historias<br />siempre <em>regresan.</em></h1><p>Un espacio para conectar objetos perdidos con quienes los están buscando.</p><div className="story-visual"><span className="story-circle story-circle--one" /><span className="story-circle story-circle--two" /><div className="story-return"><span><Check /></span><strong>De vuelta<br />en buenas manos</strong><small>ITP · Comunidad</small></div><span className="story-decoration story-decoration--one">+</span><span className="story-decoration story-decoration--two" aria-hidden="true"><Sparkles size={16} /></span></div><div className="story-quote"><span>“</span><p>Pequeños actos de comunidad,<br />grandes reencuentros.</p></div></div><div className="access-story-foot"><span><ShieldCheck size={15} /> Plataforma segura del ITP</span><span>© 2026 · Departamento de Sistemas</span></div></section>
      <section className="access-form-side"><div className="access-form-wrap"><div className="mobile-access-brand"><span className="brand-mark brand-mark--logo"><img src="/logos/itp.webp" width={157} height={120} alt="Logo ITP" /></span><span className="access-form-brand-text"><small>TECNOLÓGICO NACIONAL DE MÉXICO</small><strong>Campus Pachuca</strong></span><img className="access-tecnm" src="/logos/tecnm.webp" width={68} height={96} alt="Logo TecNM" /></div><div className="access-heading"><span className="access-eyebrow">{isRecover ? 'RECUPERA TU ACCESO' : isRegister ? 'ÚNETE A LA COMUNIDAD' : 'BIENVENIDA DE VUELTA'}</span><h2>{isRecover ? 'Recuperar contraseña' : isRegister ? 'Crear una cuenta' : 'Inicia sesión'}</h2><p>{isRecover ? 'Te ayudamos a recuperar el acceso a tu cuenta.' : isRegister ? 'Regístrate con tu correo institucional.' : 'Ingresa con tu cuenta institucional para continuar.'}</p></div>
        {message && <div className="access-message" role="status"><ShieldCheck size={16} /> {message}</div>}
        {error && <div className="access-message" role="alert">{error}</div>}
        {isRecover ? <form className="access-form recover-card" aria-busy={isSubmitting} onSubmit={handleSubmit}><span className="recover-icon"><KeyRound /></span><p>Escribe tu No.Control (estudiantes) o tu correo institucional (personal). Te enviaremos un enlace a tu correo <strong>@pachuca.tecnm.mx</strong> para que elijas una contraseña nueva.</p><label className="form-label" htmlFor="identifier">No.Control o correo institucional<span>*</span><input id="identifier" name="identifier" placeholder="Ej. 24200123 o nombre.apellido@pachuca.tecnm.mx" autoComplete="username" maxLength={80} required /></label><Button type="submit" className="access-submit" disabled={isSubmitting}>{isSubmitting ? 'Enviando…' : 'Enviar enlace a mi correo'} <ArrowRight data-icon="inline-end" /></Button><Button type="button" variant="outline" onClick={() => { setMessage(''); setError(''); setMode('login') }}><ArrowLeft data-icon="inline-start" /> Volver al inicio de sesión</Button></form> : <form className="access-form" aria-busy={isSubmitting} onKeyDownCapture={(event) => { if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault() }} onSubmit={handleSubmit}>
          {isRegister && <div className="account-type-switch" role="radiogroup" aria-label="Tipo de cuenta"><button type="button" role="radio" aria-checked={accountType === 'student'} className={accountType === 'student' ? 'active' : ''} onClick={() => { setAccountType('student'); setError('') }}><GraduationCap size={17} /> Estudiante</button><button type="button" role="radio" aria-checked={accountType === 'staff'} className={accountType === 'staff' ? 'active' : ''} onClick={() => { setAccountType('staff'); setError('') }}><BriefcaseBusiness size={17} /> Personal o docente</button></div>}
          {isStaff && <p className="staff-note">El personal administrativo y los docentes se registran con su correo institucional (nombre.apellido@pachuca.tecnm.mx). Después deberás subir un documento que acredite tu puesto y la administración validará tu cuenta.</p>}
          {isRegister && <div className="access-fields-two"><label className="form-label" htmlFor="first-name">Nombre(s)<span>*</span><input id="first-name" name="first-name" placeholder="Ana" autoComplete="given-name" required /></label><label className="form-label" htmlFor="last-name">Apellidos<span>*</span><input id="last-name" name="last-name" placeholder="López" autoComplete="family-name" required /></label></div>}
          {!isRegister && <label className="form-label" htmlFor="enrollment">No.Control o correo institucional<span>*</span><input id="enrollment" name="enrollment" placeholder="Ej. 24200123 o nombre.apellido@pachuca.tecnm.mx" autoComplete="username" maxLength={80} required /><small>Estudiantes: No.Control · Personal y docentes: correo institucional</small></label>}
          {isRegister && !isStaff && <label className="form-label" htmlFor="enrollment">No.Control<span>*</span><input id="enrollment" name="enrollment" placeholder="Ej. 24200123" inputMode="numeric" pattern="[0-9]{8}" title="Ingresa los 8 dígitos de tu No.Control" autoComplete="username" maxLength={8} required /></label>}
          {isStaff && <label className="form-label" htmlFor="position">Puesto<span>*</span><select id="position" name="position" required defaultValue=""><option value="" disabled>Selecciona tu puesto</option>{staffPositions.map((position) => <option key={position}>{position}</option>)}</select></label>}
          {isRegister && !isStaff && <label className="form-label" htmlFor="program">Carrera<span>*</span><select id="program" name="program" required defaultValue=""><option value="" disabled>Selecciona tu carrera</option><option>Ing. en TIC</option><option>Ing. en Sistemas</option><option>Ing. Industrial</option><option>Ing. Civil</option><option>Ing. Electromecánica</option></select></label>}
          {isRegister && <label className="form-label" htmlFor="email">Correo institucional<span>*</span><input id="email" name="email" type="email" placeholder={isStaff ? 'nombre.apellido@pachuca.tecnm.mx' : 'nombre@pachuca.tecnm.mx'} pattern=".+@pachuca\.tecnm\.mx" autoComplete="email" required /><small>{isStaff ? 'Ejemplo: sergio.ta@pachuca.tecnm.mx' : 'Usa tu cuenta @pachuca.tecnm.mx'}</small></label>}
          {!isRecover && <>
            <label className="form-label" htmlFor="password">Contraseña<span>*</span><span className="password-input"><input id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Ingresa tu contraseña" minLength={8} autoComplete={isRegister ? 'new-password' : 'current-password'} required /><button type="button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
            {isRegister && <label className="form-label" htmlFor="confirm-password">Confirmar contraseña<span>*</span><input id="confirm-password" name="confirm-password" type={showPassword ? 'text' : 'password'} placeholder="Repite tu contraseña" minLength={8} autoComplete="new-password" required /></label>}
          </>}
          {isRegister && <label className="check-line access-privacy"><input type="checkbox" checked={termsChecked} onChange={(event) => setTermsChecked(event.target.checked)} /><span>He leído y acepto los <button type="button" className="terms-link" onClick={(event) => { event.preventDefault(); setTermsOpen(true) }}>términos y condiciones</button> del sistema de objetos perdidos del ITP.</span></label>}
          {!isRegister && !isRecover && <button type="button" className="forgot-link" onClick={() => { setMessage(''); setMode('recover') }}>¿Olvidaste tu contraseña?</button>}
          <Button type="submit" className="primary-action access-submit" disabled={isSubmitting}>{isSubmitting ? 'Procesando…' : isRegister ? 'Crear cuenta' : 'Iniciar sesión'} <ArrowRight data-icon="inline-end" /></Button>
        </form>}
        <TermsDialog open={termsOpen} onClose={() => setTermsOpen(false)} onAccept={isRegister ? () => setTermsChecked(true) : undefined} />
        <div className="access-switch">{isRegister ? <>¿Ya tienes una cuenta? <button onClick={() => { setError(''); setMessage(''); setMode('login') }}>Inicia sesión</button></> : <>¿Primera vez por aquí? <button onClick={() => { setMessage(''); setError(''); setMode('register') }}>Crear cuenta</button></>}</div><p className="access-privacy-note"><ShieldCheck size={14} /> Tus datos solo se usan para gestionar tus reportes. <button type="button" className="terms-link" onClick={() => setTermsOpen(true)}>Términos y condiciones</button></p></div></section>
    </main>
  )
}
