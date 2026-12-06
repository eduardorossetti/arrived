import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'

import { LocaleToggle } from './components/LocaleToggle'
import { Sheet } from './components/ui'
import { useLesson } from './i18n/lesson'
import { createRoom, hostedRooms } from './lib/room'

export function Home() {
  const { t } = useTranslation('home')
  const lesson = useLesson()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const rooms = hostedRooms()

  const create = async () => {
    setBusy(true)
    setErr('')
    try {
      navigate(`/host/${await createRoom()}`)
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }

  const join = (e: FormEvent) => {
    e.preventDefault()
    const code = joinCode.trim().toUpperCase()
    if (code) navigate(`/s/${code}`)
  }

  return (
    <div className="home">
      <div className="home-locale">
        <LocaleToggle />
      </div>
      <Sheet kicker={`${lesson.meta.subject} · ${lesson.meta.course}`} title={lesson.meta.fullTitle}>
        <p className="lead">{t('lead')}</p>
        <button type="button" className="primary big" onClick={create} disabled={busy}>
          {busy ? t('creating') : t('create_room')}
        </button>
        {err && <p className="note-red">{err}</p>}
        {rooms.length > 0 && (
          <div className="home-rooms">
            <h3>{t('rooms_here')}</h3>
            {rooms.map((c) => (
              <Link key={c} to={`/host/${c}`} className="chip">
                {c}
              </Link>
            ))}
          </div>
        )}
        <form onSubmit={join} className="home-join">
          <label htmlFor="code">{t('student_label')}</label>
          <input
            id="code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            maxLength={8}
            placeholder="ABCDE"
          />
          <button type="submit" className="ghost">
            {t('join')}
          </button>
        </form>
      </Sheet>
    </div>
  )
}
