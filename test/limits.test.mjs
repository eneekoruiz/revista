import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LONGEST, limiter, readContribution, visitorOf } from '../src/lib/limits.ts'

const sent = { title: ' La revolución del drill ', contributorName: 'Ane', contributorLink: '', excerpt: 'Dos líneas', content: 'Texto' }

test('un aporte normal pasa, sin espacios de más', () => {
  assert.deepEqual(readContribution(sent), { fields: { ...sent, title: 'La revolución del drill' } })
})

test('lo que no es un aporte se rechaza sin escribir nada', () => {
  assert.ok('error' in readContribution(null))
  assert.ok('error' in readContribution({ ...sent, contributorName: '   ' }))
  assert.ok('error' in readContribution({ ...sent, title: { toLowerCase: 1 } }))
  assert.ok('error' in readContribution({ ...sent, content: 'a'.repeat(LONGEST.content + 1) }))
  assert.ok('fields' in readContribution({ ...sent, content: 'a'.repeat(LONGEST.content) }))
})

test('un robot no puede llenar Sanity: cinco por visitante y un tope entre todos cada hora', () => {
  const allow = limiter(5, 8)
  const minute = 60_000
  assert.deepEqual(Array.from({ length: 7 }, (_, i) => allow('robot', i * minute)), [true, true, true, true, true, false, false])
  assert.deepEqual(['ane', 'jon', 'miren', 'leire'].map((who) => allow(who, 10 * minute)), [true, true, true, false])
  // Los primeros cinco ya han cumplido su hora; los otros tres siguen contando.
  assert.equal(allow('robot', 65 * minute), true)
})

test('se distingue a cada visitante por la cabecera de Vercel', () => {
  const from = (value) => visitorOf(new Request('https://ejemplo.invalid', { headers: value ? { 'x-forwarded-for': value } : {} }))
  assert.equal(from('203.0.113.7, 10.0.0.1'), '203.0.113.7')
  assert.equal(from(''), 'desconocido')
})
