import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Sheet } from './components/ui'
import { AULA } from './lib/content'
import { createRoom, hostedRooms } from './lib/room'

export function Home() {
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
      <Sheet kicker={`${AULA.disciplina} · ${AULA.curso}`} title={AULA.tituloCompleto}>
        <p className="lead">
          Plataforma da aula: o professor cria a sala e projeta o telão; os alunos entram pelo QR code.
        </p>
        <button type="button" className="primary big" onClick={create} disabled={busy}>
          {busy ? 'Criando…' : 'Criar sala (professor)'}
        </button>
        {err && <p className="note-red">{err}</p>}
        {rooms.length > 0 && (
          <div className="home-rooms">
            <h3>Salas criadas neste navegador</h3>
            {rooms.map((c) => (
              <Link key={c} to={`/host/${c}`} className="chip">
                {c}
              </Link>
            ))}
          </div>
        )}
        <form onSubmit={join} className="home-join">
          <label htmlFor="code">Sou aluno, código da sala:</label>
          <input
            id="code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            maxLength={8}
            placeholder="ABCDE"
          />
          <button type="submit" className="ghost">
            Entrar
          </button>
        </form>
      </Sheet>
    </div>
  )
}
