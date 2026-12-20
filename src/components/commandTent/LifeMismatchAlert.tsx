import { useEffect, useState } from 'react'
import AppModal from '../layout/AppModal'
import { useAuth } from '../../contexts/AuthContext'
import { useLifeHealthMismatch } from '../../hooks/useLifeHealthMismatch'

/** Emergency notice when the last life event and current health disagree. */
export default function LifeMismatchAlert() {
  const { profile, canUseFeature } = useAuth()
  const enabled = Boolean(profile?.rsi_handle_verified) && canUseFeature('command_tent')
  const mismatch = useLifeHealthMismatch(enabled)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (!mismatch) setDismissed(false)
  }, [mismatch])

  if (!mismatch || dismissed) return null

  const word = mismatch === 'dead' ? 'Dead' : 'Downed'
  return (
    <AppModal
      title="Your status does not match"
      size="sm"
      zIndex={80}
      closeOnBackdrop={false}
      onClose={() => setDismissed(true)}
      footer={
        <button type="button" className="site-btn-primary" onClick={() => setDismissed(true)}>
          Got it
        </button>
      }
    >
      <p className="text-sm text-slate-200">
        Command Tent still shows you as {word}, but your health is back. The game did not report that you got back up.
      </p>
      <p className="mt-3 text-sm text-slate-200">
        Log off Star Citizen properly, then log back in. Quitting to the menu is enough.
      </p>
    </AppModal>
  )
}
