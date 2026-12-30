/*
 * Topes para los formularios abiertos a cualquiera: cada envío escribe en Sanity o en Resend, y sus planes gratis
 * cuentan las escrituras del mes.
 */

/** Lo más largo que admite cada campo de un aporte. Un artículo de 50.000 letras son unas 25 páginas. */
export const LONGEST = { title: 200, contributorName: 100, contributorLink: 500, excerpt: 1_000, content: 50_000 }

type Contribution = Record<keyof typeof LONGEST, string>

export function readContribution(body: unknown): { fields: Contribution } | { error: string } {
  const sent = (body ?? {}) as Record<string, unknown>
  const fields = {} as Contribution
  for (const name of Object.keys(LONGEST) as (keyof typeof LONGEST)[]) {
    const value = sent[name] ?? ''
    if (typeof value !== 'string') return { error: 'Hay un campo que no es texto.' }
    if (value.length > LONGEST[name]) return { error: `Hay un campo demasiado largo: caben ${LONGEST[name]} letras.` }
    fields[name] = value.trim()
  }
  if (!fields.title || !fields.contributorName) return { error: 'El título y tu nombre son obligatorios.' }
  return { fields }
}

/**
 * Deja pasar `max` envíos por visitante y `total` entre todos en cada plazo. La cuenta vive en la memoria del
 * servidor y se pierde al reiniciarse: frena a un robot, no a un ataque repartido entre muchos.
 */
export function limiter(max: number, total: number, everyMs = 3_600_000) {
  let sent: { who: string; at: number }[] = []
  return (who: string, now = Date.now()): boolean => {
    sent = sent.filter(({ at }) => now - at < everyMs)
    if (sent.length >= total || sent.filter((one) => one.who === who).length >= max) return false
    sent.push({ who, at: now })
    return true
  }
}

/** En Vercel, la primera dirección de esta cabecera es la del visitante. */
export const visitorOf = (request: Request) => request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'desconocido'
