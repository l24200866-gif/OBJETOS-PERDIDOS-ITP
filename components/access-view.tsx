'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, ShieldCheck, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'

type AccessMode = 'login' | 'register' | 'recover'

export function AccessView() {
  const router = useRouter()
  const [mode, setMode] = useState<AccessMode>('login')
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isRegister = mode === 'register'
  const isRecover = mode === 'recover'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')

    if (isRecover) {
      setMessage('Para restablecer tu contraseña, acude al Departamento de Sistemas con tu credencial.')
      return
    }

    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') ?? '')
    const enrollment = String(form.get('enrollment') ?? '').trim()

    if (!/^\d{8}$/.test(enrollment)) {
      setError('El número de control debe tener 8 dígitos.')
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
      let result = isRegister
        ? await authClient.signUp.email({
            email: String(form.get('email') ?? '').trim().toLowerCase(),
            name: `${String(form.get('first-name') ?? '').trim()} ${String(form.get('last-name') ?? '').trim()}`.trim(),
            username: enrollment,
            password,
            program: String(form.get('program') ?? ''),
          })
        : await authClient.signIn.username({ username: enrollment, password })
      if (isRegister && !result.error) result = await authClient.signIn.username({ username: enrollment, password })

      if (result.error) {
        const code = String(result.error.code ?? '')
        const detail = String(result.error.message ?? '')
        if (/pendiente de aprobación/i.test(detail)) {
          setError('')
          setMessage(isRegister ? 'Tu cuenta se creó, pero quedó pendiente de aprobación porque tu No.Control supera los 11 semestres. El administrador la revisará; cuando la apruebe podrás iniciar sesión.' : detail)
          if (isRegister) setMode('login')
        }
        else if (/desactivada/i.test(detail)) setError(detail)
        else if (!isRegister) setError('Número de control o contraseña incorrectos.')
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
      <section className="access-story"><div className="access-brand"><span className="brand-mark brand-mark--logo"><img src="/logos/itp.png" alt="Logo ITP" /></span><span><strong>Objetos Perdidos</strong><small>Instituto Tecnológico de Pachuca</small></span></div><div className="story-content"><span className="story-chip"><Sparkles size={14} /> CAMPUS QUE SE CUIDA</span><h1>Las buenas historias<br />siempre <em>regresan.</em></h1><p>Un espacio para conectar objetos perdidos con quienes los están buscando.</p><div className="story-visual"><span className="story-circle story-circle--one" /><span className="story-circle story-circle--two" /><div className="story-return"><span><Check /></span><strong>De vuelta<br />en buenas manos</strong><small>ITP · Comunidad</small></div><span className="story-decoration story-decoration--one">+</span><span className="story-decoration story-decoration--two" aria-hidden="true"><Sparkles size={16} /></span></div><div className="story-quote"><span>“</span><p>Pequeños actos de comunidad,<br />grandes reencuentros.</p></div></div><div className="access-story-foot"><span><ShieldCheck size={15} /> Plataforma segura del ITP</span><span>© 2026 · Departamento de Sistemas</span></div></section>
      <section className="access-form-side"><div className="access-form-wrap"><div className="mobile-access-brand"><span className="brand-mark brand-mark--logo"><img src="/logos/itp.png" alt="Logo ITP" /></span><span className="access-form-brand-text"><small>TECNOLÓGICO NACIONAL DE MÉXICO</small><strong>Campus Pachuca</strong></span><img className="access-tecnm" src="/logos/tecnm.png" alt="Logo TecNM" /></div><div className="access-heading"><span className="access-eyebrow">{isRecover ? 'RECUPERA TU ACCESO' : isRegister ? 'ÚNETE A LA COMUNIDAD' : 'BIENVENIDA DE VUELTA'}</span><h2>{isRecover ? 'Recuperar contraseña' : isRegister ? 'Crear una cuenta' : 'Inicia sesión'}</h2><p>{isRecover ? 'Te ayudamos a recuperar el acceso a tu cuenta.' : isRegister ? 'Regístrate con tu correo institucional.' : 'Ingresa con tu cuenta institucional para continuar.'}</p></div>
        {message && <div className="access-message" role="status"><ShieldCheck size={16} /> {message}</div>}
        {error && <div className="access-message" role="alert">{error}</div>}
        {isRecover ? <div className="recover-card"><span className="recover-icon"><KeyRound /></span><p>Este sistema no envía correos para restablecer contraseñas.</p><p>Acude con el administrador del Departamento de Sistemas y comparte tu matrícula.</p><Button variant="outline" onClick={() => { setMessage(''); setMode('login') }}><ArrowLeft data-icon="inline-start" /> Volver al inicio de sesión</Button></div> : <form className="access-form" aria-busy={isSubmitting} onKeyDownCapture={(event) => { if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault() }} onSubmit={handleSubmit}>
          {isRegister && <div className="access-fields-two"><label className="form-label" htmlFor="first-name">Nombre(s)<span>*</span><input id="first-name" name="first-name" placeholder="Ana" autoComplete="given-name" required /></label><label className="form-label" htmlFor="last-name">Apellidos<span>*</span><input id="last-name" name="last-name" placeholder="López" autoComplete="family-name" required /></label></div>}
          <label className="form-label" htmlFor="enrollment">No.Control<span>*</span><input id="enrollment" name="enrollment" placeholder="Ej. 24200123" inputMode="numeric" pattern="[0-9]{8}" title="Ingresa los 8 dígitos de tu No.Control" autoComplete="username" maxLength={8} required /></label>
          {isRegister && <label className="form-label" htmlFor="program">Carrera<span>*</span><select id="program" name="program" required defaultValue=""><option value="" disabled>Selecciona tu carrera</option><option>Ing. en TIC</option><option>Ing. en Sistemas</option><option>Ing. Industrial</option><option>Ing. Civil</option><option>Ing. Electromecánica</option></select></label>}
          {isRegister && <label className="form-label" htmlFor="email">Correo institucional<span>*</span><input id="email" name="email" type="email" placeholder="nombre@pachuca.tecnm.mx" pattern=".+@pachuca\.tecnm\.mx" autoComplete="email" required /><small>Usa tu cuenta @pachuca.tecnm.mx</small></label>}
          {!isRecover && <>
            <label className="form-label" htmlFor="password">Contraseña<span>*</span><span className="password-input"><input id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Ingresa tu contraseña" minLength={8} autoComplete={isRegister ? 'new-password' : 'current-password'} required /><button type="button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
            {isRegister && <label className="form-label" htmlFor="confirm-password">Confirmar contraseña<span>*</span><input id="confirm-password" name="confirm-password" type={showPassword ? 'text' : 'password'} placeholder="Repite tu contraseña" minLength={8} autoComplete="new-password" required /></label>}
          </>}
          {isRegister && <label className="check-line access-privacy"><input type="checkbox" required /><span>Acepto el aviso de privacidad del Instituto Tecnológico de Pachuca.</span></label>}
          {!isRegister && !isRecover && <button type="button" className="forgot-link" onClick={() => { setMessage(''); setMode('recover') }}>¿Olvidaste tu contraseña?</button>}
          <Button type="submit" className="primary-action access-submit" disabled={isSubmitting}>{isSubmitting ? 'Procesando…' : isRegister ? 'Crear cuenta' : 'Iniciar sesión'} <ArrowRight data-icon="inline-end" /></Button>
        </form>}
        <div className="access-switch">{isRegister ? <>¿Ya tienes una cuenta? <button onClick={() => { setError(''); setMessage(''); setMode('login') }}>Inicia sesión</button></> : <>¿Primera vez por aquí? <button onClick={() => { setMessage(''); setError(''); setMode('register') }}>Crear cuenta</button></>}</div><p className="access-privacy-note"><ShieldCheck size={14} /> Tus datos solo se usan para gestionar tus reportes.</p></div></section>
    </main>
  )
}
