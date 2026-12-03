# Objetos Perdidos ITP

Sistema de objetos perdidos y encontrados del Instituto Tecnológico de Pachuca.

## Cómo ponerlo a funcionar

1. Conecta una base de datos Postgres (en v0 o Vercel: integración **Neon**).
2. Verifica que existan las variables de entorno:
   - `DATABASE_URL` (la pone Neon automáticamente)
   - `BETTER_AUTH_SECRET` (cualquier texto largo y aleatorio)
3. Abre la app. La primera vez se crean solas las tablas, las categorías, los 6 objetos de ejemplo y las cuentas de prueba. No hay que correr comandos.

## Cuentas de prueba

- Administrador: No. de control `00000001`, contraseña `Admin12345`
- Estudiante: No. de control `24200866`, contraseña `Prueba12345`

Los registros nuevos deben usar un correo `@pachuca.tecnm.mx`.

## Qué hace

- Registro e inicio de sesión con número de control.
- Catálogo de objetos con búsqueda y filtro por categoría.
- Reportar un objeto perdido o encontrado (con foto opcional) y recibir un folio.
- Solicitar la recuperación de un objeto describiendo rasgos que solo el dueño conoce.
- Mis reportes: estado real de cada reporte y solicitud, con el comentario del administrador.
- Notificaciones cuando cambia el estado de un caso.
- Cambio de contraseña desde Ayuda y cuenta.
- Panel de administrador: métricas reales, validar reportes (al aprobar un hallazgo se publica en el catálogo), aprobar, rechazar o marcar como entregadas las solicitudes, casos archivados, usuarios (dar o quitar rol de administrador) y categorías.

## Archivos principales

- `lib/db/setup.ts`: crea las tablas y los datos de prueba.
- `lib/app-data.ts`: consultas que cargan la información de cada pantalla.
- `app/actions.ts`: acciones que guardan reportes, solicitudes y decisiones del administrador.

## Publicarlo gratis en internet (Vercel + Neon)

1. Crea una cuenta en github.com, crea un repositorio nuevo y arrastra ahí todos los archivos del proyecto (descomprimidos).
2. Entra a vercel.com con tu cuenta de GitHub, da clic en "Add New → Project" e importa el repositorio.
3. Antes de desplegar, en "Environment Variables" agrega `BETTER_AUTH_SECRET` con un texto largo.
4. Da clic en "Deploy". Cuando termine, en el proyecto ve a "Storage → Create Database → Neon", conéctala al proyecto y vuelve a desplegar ("Deployments → ⋯ → Redeploy").
5. Abre el link que te da Vercel. La primera carga tarda unos segundos porque crea las tablas.

## Ejecutarlo en tu computadora

1. Instala Node.js (versión LTS) desde nodejs.org.
2. Crea una base vacía en PostgreSQL (por ejemplo `objetos_perdidos` desde DBeaver o pgAdmin) o usa una base de Neon.
3. Copia `.env.example`, renómbralo a `.env.local` y llena `DATABASE_URL`.
4. Abre una terminal en la carpeta del proyecto y ejecuta:
   - `npm install`
   - `npm run dev`
5. Abre http://localhost:3000 en Chrome.

Última publicación: diciembre 2026.
