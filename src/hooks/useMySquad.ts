import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { onMySquad, readMySquad, type MySquadState } from '../lib/mySquad'

export function useMySquad(): MySquadState & { userId: string | undefined } {
  const { user } = useAuth()
  const [state, setState] = useState(() => readMySquad(user?.id))

  useEffect(() => {
    setState(readMySquad(user?.id))
    return onMySquad(() => setState(readMySquad(user?.id)))
  }, [user?.id])

  return { ...state, userId: user?.id }
}
