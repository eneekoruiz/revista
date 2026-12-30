import { test } from 'node:test'
import assert from 'node:assert/strict'
import { photo } from '../src/sanity/client.ts'

const name = `${'a'.repeat(40)}-4000x3000`

test('una foto se pide al ancho de la pantalla y en un formato ligero, nunca el original', () => {
  const sources = [
    { _type: 'image', asset: { _type: 'reference', _ref: `image-${name}-jpg` } }, // como la guarda un artículo
    { asset: { _id: `image-${name}-jpg`, url: `https://cdn.sanity.io/images/x/production/${name}.jpg` } }, // como la trae la galería
  ]
  for (const source of sources) {
    const url = new URL(photo(source, 900))
    assert.ok(url.pathname.endsWith(`/${name}.jpg`))
    assert.deepEqual(Object.fromEntries(url.searchParams), { w: '900', fit: 'max', auto: 'format' })
  }
})
