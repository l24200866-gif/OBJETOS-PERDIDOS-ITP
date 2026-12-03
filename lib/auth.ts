import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { username } from 'better-auth/plugins'
import { pool } from '@/lib/db'
import { resetPasswordEmail, sendEmail } from '@/lib/email'
import { controlNumberStatus, isStaffEmail, staffPositions } from '@/lib/campus'

const allowedPrograms = new Set([
  'Ing. en TIC',
  'Ing. en Sistemas',
  'Ing. Industrial',
  'Ing. Civil',
  'Ing. Electromecánica',
])

export const auth = betterAuth({
  database: pool,
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.V0_RUNTIME_URL),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    minPasswordLength: 8,
    // Cambio de contraseña por correo institucional: el enlace vence en 1 hora
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const message = resetPasswordEmail(user.name, url)
      await sendEmail({ to: user.email, ...message })
    },
  },
  user: {
    additionalFields: {
      program: {
        type: 'string',
        required: false,
        input: true,
      },
      role: {
        type: 'string',
        required: false,
        input: false,
        defaultValue: 'student',
      },
      status: {
        type: 'string',
        required: false,
        input: false,
        defaultValue: 'active',
      },
      accountType: {
        type: 'string',
        required: false,
        input: true,
        defaultValue: 'student',
      },
      termsAcceptedAt: {
        type: 'date',
        required: false,
        input: false,
      },
    },
  },
  plugins: [
    username({
      minUsernameLength: 8,
      maxUsernameLength: 8,
      usernameNormalization: false,
      usernameValidator: (value) => /^\d{8}$/.test(value),
      immutableUsername: true,
    }),
  ],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-up/email') return

      const accountType = ctx.body?.accountType ?? 'student'
      if (accountType !== 'student' && accountType !== 'staff') {
        throw new APIError('BAD_REQUEST', { message: 'Tipo de cuenta no válido.' })
      }

      const email = typeof ctx.body?.email === 'string' ? ctx.body.email.trim() : ''
      if (!/^[^\s@]+@pachuca\.tecnm\.mx$/i.test(email)) {
        throw new APIError('BAD_REQUEST', {
          message: 'Regístrate con tu correo institucional @pachuca.tecnm.mx.',
        })
      }

      // Personal administrativo y docentes: correo nombre.apellido@pachuca.tecnm.mx, sin No.Control
      if (accountType === 'staff') {
        if (ctx.body?.username) {
          throw new APIError('BAD_REQUEST', { message: 'El personal se registra solo con su correo institucional.' })
        }
        if (!isStaffEmail(email)) {
          throw new APIError('BAD_REQUEST', {
            message: 'El correo del personal debe tener la forma nombre.apellido@pachuca.tecnm.mx (sin números).',
          })
        }
        if (typeof ctx.body?.program !== 'string' || !staffPositions.includes(ctx.body.program)) {
          throw new APIError('BAD_REQUEST', { message: 'Selecciona tu puesto.' })
        }
        return
      }

      const username = ctx.body?.username
      if (typeof username !== 'string' || !/^\d{8}$/.test(username)) {
        throw new APIError('BAD_REQUEST', {
          message: 'Ingresa un No.Control válido de 8 dígitos.',
        })
      }

      if (controlNumberStatus(username) === 'invalid') {
        throw new APIError('BAD_REQUEST', {
          message: 'Ese No.Control no corresponde a un año de ingreso válido.',
        })
      }

      const program = ctx.body?.program
      if (typeof program !== 'string' || !allowedPrograms.has(program)) {
        throw new APIError('BAD_REQUEST', {
          message: 'Selecciona una carrera válida.',
        })
      }
    }),
  },
  trustedOrigins: [
    ...(process.env.NODE_ENV === 'development'
      ? [
          'http://localhost:3000',
          ...(process.env.V0_RUNTIME_URL ? [process.env.V0_RUNTIME_URL] : []),
          ...(process.env.V0_DEV_APP_URL ? [process.env.V0_DEV_APP_URL] : []),
          ...(process.env.V0_BUILD_URL ? [process.env.V0_BUILD_URL] : []),
          ...(process.env.V0_SANDBOX_URL ? [process.env.V0_SANDBOX_URL] : []),
        ]
      : []),
    ...(process.env.NODE_ENV === 'production'
      ? [
          ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
          ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
            ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
            : []),
        ]
      : []),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  databaseHooks: {
    user: {
      create: {
        // El personal siempre queda pendiente hasta que el administrador revise su documento.
        // Los estudiantes que superan los semestres permitidos también quedan pendientes.
        // Registrarse implica aceptar los términos y condiciones (la casilla es obligatoria).
        before: async (user) => {
          const data = user as { username?: string; accountType?: string }
          const status = data.accountType === 'staff' || controlNumberStatus(String(data.username ?? '')) === 'pending' ? 'pending' : 'active'
          return { data: { ...user, status, termsAcceptedAt: new Date() } }
        },
      },
    },
    session: {
      create: {
        // Las cuentas pendientes sí pueden entrar, pero solo a la pantalla de verificación.
        // Las cuentas desactivadas no pueden iniciar sesión.
        before: async (session) => {
          const { rows } = await pool.query('SELECT "status" FROM "user" WHERE "id" = $1', [session.userId])
          const status = rows[0]?.status ?? 'active'
          if (status !== 'active' && status !== 'pending') {
            throw new APIError('FORBIDDEN', { message: 'Tu cuenta fue desactivada. Acude al Departamento de Sistemas.' })
          }
        },
      },
    },
  },
  ...(process.env.NODE_ENV === 'development'
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: 'none' as const,
            secure: true,
          },
        },
      }
    : {}),
})
