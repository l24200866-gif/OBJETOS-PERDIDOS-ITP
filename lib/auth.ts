import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { username } from 'better-auth/plugins'
import { pool } from '@/lib/db'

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
    autoSignIn: true,
    minPasswordLength: 8,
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

      const username = ctx.body?.username
      if (typeof username !== 'string' || !/^\d{8}$/.test(username)) {
        throw new APIError('BAD_REQUEST', {
          message: 'Ingresa un No.Control válido de 8 dígitos.',
        })
      }

      const program = ctx.body?.program
      if (typeof program !== 'string' || !allowedPrograms.has(program)) {
        throw new APIError('BAD_REQUEST', {
          message: 'Selecciona una carrera válida.',
        })
      }

      const email = ctx.body?.email
      if (typeof email !== 'string' || !/^[^\s@]+@pachuca\.tecnm\.mx$/i.test(email.trim())) {
        throw new APIError('BAD_REQUEST', {
          message: 'Regístrate con tu correo institucional @pachuca.tecnm.mx.',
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
