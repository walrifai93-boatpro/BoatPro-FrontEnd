import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { adminTeamApi } from '../api/adminTeam'
import { toast } from '../ui'
import { translatePortalText, translatePortalTemplate } from '../i18n/runtime'

/** Where a head-office team member sets their password from the emailed invite. */
export default function AdminTeamInvite() {
  const { token = '' } = useParams()
  const nav = useNavigate()
  const [invite, setInvite] = useState<{ name: string; email: string; department: string } | null>(null)
  const [invalid, setInvalid] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    adminTeamApi.inviteDetails(token).then(r => setInvite(r.data)).catch(() => setInvalid(true))
  }, [token])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8 || password !== confirm) {
      toast('Use at least 8 characters and matching passwords.', 'warn')
      return
    }
    setBusy(true)
    try {
      await adminTeamApi.acceptInvite(token, password)
      toast('Your BoatPro team account is ready. Sign in to continue.')
      nav('/login', { replace: true })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'This invitation could not be accepted', 'warn')
    } finally { setBusy(false) }
  }

  return <main className="grid min-h-screen place-items-center bg-sand p-4">
    <form onSubmit={submit} className="card w-full max-w-md space-y-4 p-6">
      <h1 className="font-display text-xl font-bold text-deep-900">{translatePortalText('Join the BoatPro team')}</h1>
      {invalid ? <>
        <p className="text-sm text-slate-500">{translatePortalText('This invitation has expired or was already used. Ask a BoatPro owner to send you a new one.')}</p>
        <button type="button" className="btn-ghost w-full" onClick={() => nav('/login')}>{translatePortalText('Go to sign in')}</button>
      </> : <>
        <p className="text-sm text-slate-500">
          {invite
            ? translatePortalTemplate('Hello {{name}} — set a password for {{email}} to start working in the admin console ({{department}}).', invite)
            : translatePortalText('Set a password for your admin console account.')}
        </p>
        <label className="block text-sm">{translatePortalText('Password')}<input className="input mt-1 w-full" type="password" minLength={8} autoComplete="new-password"
          value={password} onChange={e => setPassword(e.target.value)} required /></label>
        <label className="block text-sm">{translatePortalText('Confirm password')}<input className="input mt-1 w-full" type="password" autoComplete="new-password"
          value={confirm} onChange={e => setConfirm(e.target.value)} required /></label>
        <button className="btn-admin w-full" disabled={busy}>{translatePortalText(busy ? 'Setting password…' : 'Activate account')}</button>
      </>}
    </form>
  </main>
}
