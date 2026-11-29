import { describe, expect, it } from 'vitest'
import { setLang, t } from './i18n'

describe('Spanish for crew screens', () => {
  it('falls back to English and fills placeholders', () => {
    setLang('en')
    expect(t('Water {n} today', { n: 9 })).toBe('Water 9 today')
    setLang('es')
    expect(t('Water {n} today', { n: 9 })).toBe('Regar 9 hoy')
    expect(t('Turn on by Thu')).toBe('Encender para el jue')
    expect(t('Hold until Thursday')).toBe('Esperar hasta el jueves')
    expect(t('Some line nobody translated')).toBe('Some line nobody translated')
    setLang('en')
  })
})
