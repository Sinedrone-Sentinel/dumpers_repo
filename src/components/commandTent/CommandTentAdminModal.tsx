import { useEffect, useState } from 'react'
import AppModal from '../layout/AppModal'
import SiteTooltip from '../SiteTooltip'
import { supabase } from '../../lib/supabase'
import { teamActions } from '../../lib/commandTentTeam'

/** Super-admin settings for Command Tent: the team size limit. */
export default function CommandTentAdminModal({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState('')
  const [saved, setSaved] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void supabase
      .from('command_tent_settings')
      .select('max_team_members')
      .maybeSingle()
      .then(({ data, error: loadError }) => {
        if (cancelled) return
        if (loadError) {
          setError('Could not load Command Tent settings.')
          return
        }
        const max = typeof data?.max_team_members === 'number' ? data.max_team_members : 20
        setSaved(max)
        setValue(String(max))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const parsed = Number.parseInt(value, 10)
  const valid = Number.isInteger(parsed) && parsed >= 1 && parsed <= 200

  const save = async () => {
    if (!valid) return
    setBusy(true)
    setError(null)
    setNotice(null)
    const result = await teamActions.setMaxMembers(parsed)
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setSaved(parsed)
    setNotice('Saved.')
  }

  return (
    <AppModal
      title="Command Tent"
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="site-btn-secondary px-4 py-2" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="site-btn-primary px-4 py-2"
            disabled={busy || !valid || parsed === saved}
            onClick={() => void save()}
          >
            Save
          </button>
        </>
      }
    >
      <div className="space-y-1.5">
        <SiteTooltip side="top" content="Most people one team can hold, Commander included. Lowering it removes no one; full teams just cannot add more.">
          <label className="site-label" htmlFor="ct-max-members">
            Team size limit
          </label>
        </SiteTooltip>
        <input
          id="ct-max-members"
          type="number"
          min={1}
          max={200}
          className="site-input w-32 px-3 py-2"
          value={value}
          aria-invalid={value !== '' && !valid ? 'true' : undefined}
          onChange={(e) => {
            setValue(e.target.value)
            setNotice(null)
          }}
          disabled={busy || saved == null}
        />
        {!valid && value !== '' && <p className="site-error-text">Pick a number from 1 to 200.</p>}
        {error && <p className="site-error-text">{error}</p>}
        {notice && <p className="site-hint">{notice}</p>}
      </div>
    </AppModal>
  )
}
