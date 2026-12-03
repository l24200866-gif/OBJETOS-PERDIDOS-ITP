// Lugares del campus que se usan en los reportes (Edificio Y y sus alrededores)
export const campusLocations = [
  'Edificio Y · Aulas',
  'Edificio Y · Planta baja',
  'Mesitas afuera del Edificio Y',
  'Laboratorio de Métodos',
  'Centro de Cómputo',
  'Área de Mantenimiento',
  'Gimnasio Miguel Hidalgo',
  'Otro espacio cercano',
]

// Semestres máximos permitidos para crear una cuenta sin aprobación del administrador
export const MAX_SEMESTERS = 11

// Los dos primeros dígitos del No. de control indican el año de ingreso (24200866 → 2024).
// Se toma agosto como inicio del primer semestre: ago-dic es semestre impar y ene-jul es par.
export function semesterFromControlNumber(controlNumber: string, now = new Date()) {
  if (!/^\d{8}$/.test(controlNumber)) return null
  const entryYear = 2000 + Number(controlNumber.slice(0, 2))
  const year = now.getFullYear()
  if (entryYear > year) return null
  const semester = now.getMonth() >= 7 ? (year - entryYear) * 2 + 1 : (year - entryYear) * 2
  return { entryYear, semester: Math.max(1, semester) }
}

// 'active': puede entrar de inmediato · 'pending': necesita aprobación · 'invalid': no se acepta
export function controlNumberStatus(controlNumber: string, now = new Date()): 'active' | 'pending' | 'invalid' {
  const info = semesterFromControlNumber(controlNumber, now)
  if (!info) return 'invalid'
  return info.semester > MAX_SEMESTERS ? 'pending' : 'active'
}

// Puestos del personal que puede registrarse con su correo institucional
export const staffPositions = ['Docente', 'Personal administrativo', 'Jefatura de departamento']

// Correo del personal: nombre.apellido@pachuca.tecnm.mx (letras y puntos, sin números)
export function isStaffEmail(email: string) {
  return /^[a-záéíóúñ]+(\.[a-záéíóúñ]+)+@pachuca\.tecnm\.mx$/i.test(email.trim())
}

// Tiempo sin actividad antes de cerrar la sesión (términos y condiciones, punto 2)
export const INACTIVITY_MINUTES = 15
