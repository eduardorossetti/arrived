import { useTranslation } from 'react-i18next'

import { changeLocale, type Locale, readStoredLocale } from '../i18n'

export function LocaleToggle() {
  const { t, i18n } = useTranslation('common')
  const active: Locale = i18n.language === 'pt-BR' ? 'pt-BR' : readStoredLocale()

  const set = (locale: Locale) => {
    void changeLocale(locale)
  }

  return (
    <fieldset className="locale-toggle">
      <legend className="sr-only">{t('language')}</legend>
      <button type="button" className="ghost" aria-pressed={active === 'en'} onClick={() => set('en')}>
        {t('lang_en')}
      </button>
      <button type="button" className="ghost" aria-pressed={active === 'pt-BR'} onClick={() => set('pt-BR')}>
        {t('lang_pt')}
      </button>
    </fieldset>
  )
}
