'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'

// Pantalla a la que llega el usuario desde el enlace del correo
export function ResetPasswordView({ token, invalid }: { token: string | null; invalid: boolean }) {
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') ?? '')
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (password !== form.get('confirm')) return setError('Las contraseñas no coinciden.')
    setSaving(true)
    setError('')
    try {
      const result = await authClient.resetPassword({ newPassword: password, token: token ?? '' })
      if (result.error) {
        setError('El enlace ya no es válido o venció. Solicita uno nuevo desde "¿Olvidaste tu contraseña?".')
        return
      }
      setDone(true)
    } catch {
      setError('No se pudo cambiar la contraseña. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="id-gate">
      <header className="id-gate-brand">
        <span className="brand-mark brand-mark--logo"><img src="/logos/itp.webp" width={157} height={120} alt="Logo ITP" /></span>
        <span className="access-form-brand-text"><small>TECNOLÓGICO NACIONAL DE MÉXICO</small><strong>Campus Pachuca</strong></span>
        <img className="access-tecnm" src="/logos/tecnm.webp" width={68} height={96} alt="Logo TecNM" />
      </header>
      <section className="id-gate-card">
        <span className="id-gate-icon"><KeyRound /></span>
        <p className="access-eyebrow">CAMBIO DE CONTRASEÑA</p>
        {invalid ? <>
          <h1>Enlace no válido</h1>
          <div className="id-gate-alert"><TriangleAlert size={16} /><span>El enlace venció o ya se usó. Los enlaces duran 1 hora y solo sirven una vez.</span></div>
          <Link className="access-submit id-submit reset-link-button" href="/sign-in?recuperar=1">Pedir un enlace nuevo <ArrowRight size={16} /></Link>
        </> : done ? <>
          <h1>¡Listo!</h1>
          <p className="inline-success"><CheckCircle2 size={16} /> Tu contraseña se cambió correctamente. Por seguridad cerramos tus otras sesiones.</p>
          <Link className="access-submit id-submit reset-link-button" href="/sign-in">Iniciar sesión <ArrowRight size={16} /></Link>
        </> : <>
          <h1>Elige tu nueva contraseña</h1>
          <p className="id-gate-intro">Usa al menos 8 caracteres. Te recomendamos combinar letras y números.</p>
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="form-label" htmlFor="password">Nueva contraseña<span>*</span>
              <span className="password-input"><input id="password" name="password" type={showPassword ? 'text' : 'password'} minLength={8} autoComplete="new-password" required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
            </label>
            <label className="form-label" htmlFor="confirm">Confirmar contraseña<span>*</span><input id="confirm" name="confirm" type={showPassword ? 'text' : 'password'} minLength={8} autoComplete="new-password" required /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button type="submit" className="access-submit id-submit" disabled={saving}>{saving ? 'Guardando…' : 'Cambiar contraseña'} <ArrowRight data-icon="inline-end" /></Button>
          </form>
        </>}
      </section>
    </main>
  )
}
