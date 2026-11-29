// English and Spanish for the crew screens (Today, Turn on / Turn off, sign-in, tab bar).
// Strings are keyed by their English text, so English needs no table and a missing Spanish
// line falls back to English instead of showing a blank. Office screens stay in English for now.
// The language is a per-phone setting ('lang'), switched with the EN | ES button on Today and sign-in.

export type Lang = 'en' | 'es'
let current: Lang = 'en'
export const setLang = (l: Lang) => { current = l }
export const lang = () => current

const ES: Record<string, string> = {
  // tab bar
  Today: 'Hoy', Map: 'Mapa', Log: 'Registro', Fields: 'Campos', Reports: 'Informes',
  // Today
  'as of': 'al día', pivots: 'pivotes', 'cotton pivots': 'pivotes de algodón', 'peanut pivots': 'pivotes de maní', 'corn pivots': 'pivotes de maíz',
  'Water {n} today': 'Regar {n} hoy', 'Nothing needs water today': 'Nada necesita agua hoy', 'No water balance yet': 'Todavía no hay balance de agua',
  '{n} running': '{n} encendidos', '{n} to check': '{n} para revisar',
  'Soil full': 'Suelo lleno', 'Rain last night': 'Lluvia anoche', 'Crop use today': 'Uso del cultivo hoy',
  'Check first': 'Revisar primero', 'Turn on': 'Encender', 'Running': 'Encendidos', 'Coming up': 'Pronto', 'Hold': 'Esperar',
  'Turn off': 'Apagar', Check: 'Revisar', Open: 'Abrir',
  'Show {n} more': 'Ver {n} más', 'Hide': 'Ocultar', 'Near me': 'Cerca de mí',
  'Soil {n}% full': 'Suelo {n}% lleno', 'rain {x} in last night': 'lluvia {x} in anoche', 'No field this year': 'Sin campo este año',
  'Back around {t}': 'Da la vuelta {t}', 'Should be around since {t}': 'Debió dar la vuelta a las {t}', 'On {h}': 'Encendido {h}',
  'Forward': 'Adelante', 'Reverse': 'Reversa',
  'Nothing to do in this list.': 'Nada que hacer en esta lista.',
  'Tap a button to log it. Tap a name to open the pivot.': 'Toque un botón para registrarlo. Toque un nombre para abrir el pivote.',
  'Jobs': 'Trabajos', 'Board': 'Tablero',
  // model action lines
  'Turn on today': 'Encender hoy', 'Season done for water': 'Temporada de riego terminada', 'Not planted yet': 'Todavía no sembrado',
  'Hold, OK for a week': 'Esperar, bien por una semana',
  // Turn on / off sheet
  'No fields linked': 'Sin campos', 'Percent timer': 'Porcentaje del reloj', 'One lap': 'Una vuelta', 'Keep going': 'Seguir',
  'Stop at a spot': 'Parar en un punto', 'lap time not known yet': 'todavía no se sabe el tiempo de vuelta',
  'Started earlier, other stop point, or a note': 'Encendido antes, otro punto de parada o una nota',
  'Stopped earlier, or add a note': 'Apagado antes, o agregar una nota',
  When: 'Cuándo', Now: 'Ahora', Earlier: 'Antes', 'Started at': 'Encendido a las', 'Stopped at': 'Apagado a las', Stop: 'Parar', 'At a spot': 'En un punto',
  'Starting at (°)': 'Empieza en (°)', 'Stop at (°)': 'Parar en (°)', Note: 'Nota', Optional: 'Opcional',
  'Did it make it around?': '¿Dio la vuelta completa?', 'Made it around': 'Dio la vuelta', 'Stopped part way': 'Paró a medio camino',
  'No ON logged for this pivot. The OFF will be saved and listed as a gap to fill.': 'No hay ENCENDIDO registrado. Se guarda el APAGADO y queda como un hueco por llenar.',
  Started: 'Encendido', Stopped: 'Apagado', Direction: 'Dirección', 'Made it around?': '¿Dio la vuelta?', 'Save run': 'Guardar riego', Cancel: 'Cancelar',
  Start: 'Iniciar', 'per lap': 'por vuelta', 'no stop set': 'sin parada', 'back around': 'da la vuelta', 'on since': 'encendido desde', 'put on': 'aplicado', 'Stop the pivot now': 'Parar el pivote ahora', 'Start the pivot now': 'Iniciar el pivote ahora',
  '{p} on': '{p} encendido', '{p} off': '{p} apagado', 'Run saved': 'Riego guardado', 'Stop must be after start': 'El apagado debe ser después del encendido',
  'Starting {w}': 'Empieza {w}', 'Stopping {w}': 'Para {w}', now: 'ahora', 'end gun on': 'cañón final encendido',
  'lap time learned from past laps': 'tiempo de vuelta aprendido de vueltas pasadas', 'no flow rate yet, so inches are unknown': 'sin caudal todavía, no se saben las pulgadas',
  '"made it around" guessed from lap time, tap to change': '"dio la vuelta" calculado por el tiempo de vuelta, toque para cambiar',
  // sign-in
  "Who's logging?": '¿Quién registra?', 'Pick your name, then enter your PIN.': 'Escoja su nombre y luego su PIN.',
  "I'm new here": 'Soy nuevo aquí', 'Back to the list': 'Volver a la lista', 'Not me': 'No soy yo',
  'Your name': 'Su nombre', 'First and last name': 'Nombre y apellido',
  'Pick a 4-digit PIN. The last four of your phone number is easy to remember.': 'Escoja un PIN de 4 dígitos. Los últimos cuatro de su teléfono son fáciles de recordar.',
  'Save and start': 'Guardar y empezar', 'Saving…': 'Guardando…',
  'This phone remembers you. Next time the app opens straight to your screens.': 'Este teléfono lo recuerda. La próxima vez la app abre directo a sus pantallas.',
  'That PIN is not right. Ask the office if you forgot it.': 'Ese PIN no es correcto. Pregunte a la oficina si lo olvidó.',
  'No one set up on this phone yet': 'Nadie configurado en este teléfono',
  'Tap "I\'m new here" to make your profile.': 'Toque "Soy nuevo aquí" para hacer su perfil.',
  'Viewers can look but not turn pivots on or off.': 'Los observadores pueden ver pero no encender ni apagar pivotes.',
}

const DAYS_ES: Record<string, string> = {
  Sunday: 'domingo', Monday: 'lunes', Tuesday: 'martes', Wednesday: 'miércoles', Thursday: 'jueves', Friday: 'viernes', Saturday: 'sábado',
  Sun: 'dom', Mon: 'lun', Tue: 'mar', Wed: 'mié', Thu: 'jue', Fri: 'vie', Sat: 'sáb',
}
// Lines built with a value inside them (from the model and the run checks).
const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Turn on by (\w+)$/, (m) => `Encender para el ${DAYS_ES[m[1]] ?? m[1]}`],
  [/^Hold until (\w+)$/, (m) => `Esperar hasta el ${DAYS_ES[m[1]] ?? m[1]}`],
  [/^Still running\? ON for (\d+) h$/, (m) => `¿Sigue encendido? ${m[1]} h encendido`],
  [/^Stop at (\d+)°$/, (m) => `Parar en ${m[1]}°`],
  [/^about (.+)$/, (m) => `como ${m[1]}`],
]

/** The text in the phone's language. {name} placeholders are filled from vars. */
export function t(en: string, vars?: Record<string, string | number>): string {
  let out = en
  if (current === 'es') {
    const hit = ES[en]
    if (hit) out = hit
    else for (const [re, f] of PATTERNS) { const m = en.match(re); if (m) { out = f(m); break } }
  }
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v))
  return out
}

/** Dates and times in the phone's language. */
export const locale = () => (current === 'es' ? 'es-US' : 'en-US')

export const hasSpanish = (en: string) => en in ES
