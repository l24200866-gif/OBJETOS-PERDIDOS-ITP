import nodemailer from 'nodemailer'

// Envío de correos con una cuenta de Gmail del proyecto.
// Variables en Vercel: SMTP_USER (correo de Gmail) y SMTP_PASS (contraseña de aplicación de 16 letras).
export function emailConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS)
}

let transporter: nodemailer.Transporter | null = null

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: Number(process.env.SMTP_PORT || 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  }
  return transporter
}

// Comprueba que el usuario y la contraseña del correo sean correctos antes de prometer un envío
let verified = false
export async function verifyEmailConnection() {
  if (!emailConfigured()) return false
  if (verified) return true
  try {
    await getTransporter().verify()
    verified = true
    return true
  } catch (error) {
    console.error('No se pudo conectar al correo de envío:', error)
    return false
  }
}

export async function sendEmail({ to, subject, html, text }: { to: string; subject: string; html: string; text: string }) {
  if (!emailConfigured()) throw new Error('El envío de correos no está configurado.')
  await getTransporter().sendMail({
    from: `"Objetos Perdidos ITP" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    html,
  })
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] as string)
}

export function resetPasswordEmail(name: string, url: string) {
  const safeName = escapeHtml(name.split(' ')[0] || name)
  const text = `Hola ${name}:\n\nRecibimos una solicitud para cambiar la contraseña de tu cuenta en el sistema de Objetos Perdidos del ITP.\n\nAbre este enlace para elegir una contraseña nueva (vence en 1 hora):\n${url}\n\nSi no fuiste tú, ignora este correo; tu contraseña no cambiará.\n\nDepartamento de Sistemas y Computación · Instituto Tecnológico de Pachuca`
  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;color:#26384d">
    <div style="background:#0050e4;color:#ffffff;padding:18px 24px;border-radius:12px 12px 0 0">
      <strong style="font-size:18px">Objetos Perdidos ITP</strong><br>
      <span style="font-size:12px;opacity:.85">Instituto Tecnológico de Pachuca</span>
    </div>
    <div style="border:1px solid #e1e7ef;border-top:0;padding:24px;border-radius:0 0 12px 12px">
      <p style="font-size:15px">Hola ${safeName}:</p>
      <p style="font-size:14px;line-height:1.6">Recibimos una solicitud para cambiar la contraseña de tu cuenta. Da clic en el botón para elegir una contraseña nueva. El enlace vence en <strong>1 hora</strong>.</p>
      <p style="text-align:center;margin:26px 0"><a href="${url}" style="background:#0050e4;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700;font-size:14px">Cambiar mi contraseña</a></p>
      <p style="font-size:12px;color:#718096;line-height:1.6">Si el botón no funciona, copia este enlace en tu navegador:<br><a href="${url}" style="color:#0050e4;word-break:break-all">${url}</a></p>
      <p style="font-size:12px;color:#718096;line-height:1.6">Si no fuiste tú, ignora este correo; tu contraseña no cambiará.</p>
    </div>
    <p style="font-size:11px;color:#8a97a6;text-align:center">Departamento de Sistemas y Computación · Instituto Tecnológico de Pachuca</p>
  </div>`
  return { subject: 'Cambia tu contraseña · Objetos Perdidos ITP', text, html }
}
