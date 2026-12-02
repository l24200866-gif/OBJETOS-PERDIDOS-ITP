export type FoundItem = {
  id: string
  name: string
  category: string
  location: string
  date: string
  kind: 'credential' | 'usb' | 'calculator' | 'backpack' | 'headphones' | 'keys' | 'other'
  color: 'sage' | 'blue' | 'gold' | 'rose' | 'violet' | 'mint'
  description: string
  reference: string
  image: string | null
  status?: string
}

export type SeedItem = FoundItem & { hoursAgo: number }

// Objetos de ejemplo que se cargan en la base de datos la primera vez
export const seedItems: SeedItem[] = [
  {
    id: 'OBJ-2026-0042',
    name: 'Credencial ITP',
    category: 'Documentos',
    location: 'Edificio K · Planta baja',
    date: 'Hoy, 10:42',
    kind: 'credential',
    image: '/objetos/credencial.svg',
    color: 'sage',
    description: 'Credencial universitaria encontrada junto a las bancas del edificio K. Se resguarda en Servicios Escolares.',
    reference: 'OBJ-2026-0042',
    hoursAgo: 2,
  },
  {
    id: 'OBJ-2026-0041',
    name: 'Memoria USB 32 GB',
    category: 'Tecnología',
    location: 'Laboratorio 3 · Edificio D',
    date: 'Ayer, 16:18',
    kind: 'usb',
    image: '/objetos/usb.svg',
    color: 'blue',
    description: 'Memoria USB negra de 32 GB. Encontrada conectada a uno de los equipos del laboratorio.',
    reference: 'OBJ-2026-0041',
    hoursAgo: 26,
  },
  {
    id: 'OBJ-2026-0039',
    name: 'Calculadora científica',
    category: 'Tecnología',
    location: 'Aula 5 · Edificio B',
    date: '18 nov, 12:05',
    kind: 'calculator',
    image: '/objetos/calculadora.svg',
    color: 'gold',
    description: 'Calculadora científica gris con funda negra. Tiene un pequeño rayón en la tapa.',
    reference: 'OBJ-2026-0039',
    hoursAgo: 72,
  },
  {
    id: 'OBJ-2026-0038',
    name: 'Mochila color arena',
    category: 'Accesorios',
    location: 'Biblioteca · Sala de lectura',
    date: '18 nov, 09:30',
    kind: 'backpack',
    image: '/objetos/mochila.svg',
    color: 'rose',
    description: 'Mochila beige con un llavero de tela en el cierre. En resguardo en la biblioteca.',
    reference: 'OBJ-2026-0038',
    hoursAgo: 74,
  },
  {
    id: 'OBJ-2026-0037',
    name: 'Audífonos inalámbricos',
    category: 'Tecnología',
    location: 'Cafetería · Terraza',
    date: '17 nov, 14:20',
    kind: 'headphones',
    image: '/objetos/audifonos.svg',
    color: 'violet',
    description: 'Estuche de audífonos blancos. La persona que lo reclame deberá describir el contenido del estuche.',
    reference: 'OBJ-2026-0037',
    hoursAgo: 98,
  },
  {
    id: 'OBJ-2026-0035',
    name: 'Juego de llaves',
    category: 'Accesorios',
    location: 'Cancha techada',
    date: '16 nov, 11:04',
    kind: 'keys',
    image: '/objetos/llaves.svg',
    color: 'mint',
    description: 'Tres llaves en un llavero verde. Se encuentran bajo resguardo en el Departamento de Sistemas.',
    reference: 'OBJ-2026-0035',
    hoursAgo: 122,
  },
]
