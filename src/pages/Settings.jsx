import React, { useState } from 'react'
import { getUser } from '../lib/auth'
import { gravatarUrl } from '../lib/gravatar'
import { api } from '../lib/api'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { Save } from 'lucide-react'

const TABS = [
  'Profile',
  'Security',
  'Notifications',
  'Appearance',
  'Purchases',
  'Saved Items',
  'Billing',
  'Privacy',
]

export default function Settings() {
  const u = getUser()
  const [tab, setTab] = useState('Profile')
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const notify = (m) => { setToast(m); setTimeout(() => setToast(''), 2500) }

  const [profile, setProfile] = useState({
    name: u?.name || '',
  })
  const setP = (k, v) => setProfile(p => ({ ...p, [k]: v }))

  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const defaultPrefs = {
    theme: 'dark', density: 'comfortable', language: 'English', defaultCategory: 'All', defaultSort: 'Recommended',
    notifyProducts: true, notifyReceipts: true, notifyDownloads: true, notifyRecommendations: true, notifyAnnouncements: false,
  }
  const [prefs, setPrefs] = useState(() => {
    try { return { ...defaultPrefs, ...JSON.parse(localStorage.getItem('orbit_settings') || '{}') } }
    catch { return defaultPrefs }
  })
  const setPref = (k, v) => setPrefs(p => ({ ...p, [k]: v }))
  const saveProfile = async () => {
    setError('')
    try {
      const result = await api('/api/auth/profile', { method: 'PUT', body: JSON.stringify({ name: profile.name }) })
      localStorage.setItem('orbit_user', JSON.stringify(result.user))
      window.dispatchEvent(new Event('orbit-user-updated'))
      notify('Profile saved')
    } catch (saveError) { setError(saveError.message || 'Could not save your profile.') }
  }
  const changePassword = async event => {
    event.preventDefault()
    setError('')
    if (password.newPassword !== password.confirmPassword) {
      setError('The new passwords do not match.')
      return
    }
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: password.currentPassword, newPassword: password.newPassword }),
      })
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' })
      notify('Password updated')
    } catch (saveError) { setError(saveError.message || 'Could not update your password.') }
  }
  const savePreferences = () => {
    localStorage.setItem('orbit_settings', JSON.stringify(prefs))
    notify('Preferences saved on this device')
  }

  return (
    <>
      <Navbar />
      <main className="container-orbit" style={{ padding: '40px 24px 64px' }}>
        <h1 className="orbit-h2 mb-3">Settings</h1>
        <div className="row g-4">
          <div className="col-md-3">
            <div className="orbit-card" style={{ padding: 8 }}>
              {TABS.map(t => (
                <button key={t} className={`btn-orbit w-100 text-start mb-1 ${tab === t ? 'btn-orbit-primary' : 'btn-orbit-ghost'}`} style={{ height: 'auto', padding: '8px 12px', justifyContent: 'flex-start' }} onClick={() => setTab(t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="col-md-9">
            <div className="orbit-card" style={{ padding: 24 }}>
              {tab === 'Profile' && (
                <div className="form-orbit">
                  <div className="d-flex align-items-center gap-3 mb-3">
                    <img src={gravatarUrl(u?.email)} alt="avatar" style={{ width: 64, height: 64, borderRadius: '50%' }} />
                    <span className="orbit-small">Avatar managed by your email profile.</span>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6"><label className="form-label">Full name</label><input className="form-control" value={profile.name} onChange={e => setP('name', e.target.value)} /></div>
                    <div className="col-md-6"><label className="form-label">Email</label><input className="form-control" value={u?.email || ''} readOnly /></div>
                  </div>
                  <button className="btn-orbit btn-orbit-primary mt-3" onClick={saveProfile}><Save size={16} /> Save changes</button>
                </div>
              )}

              {tab === 'Security' && (
                <div className="form-orbit">
                  <h3 className="orbit-h3 mb-3">Change password</h3>
                  <form onSubmit={changePassword}>
                    <div className="mb-3"><label className="form-label" htmlFor="current-password">Current password</label><input id="current-password" type="password" autoComplete="current-password" className="form-control" value={password.currentPassword} onChange={e => setPassword(p => ({ ...p, currentPassword: e.target.value }))} required /></div>
                    <div className="mb-3"><label className="form-label" htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" minLength={8} className="form-control" value={password.newPassword} onChange={e => setPassword(p => ({ ...p, newPassword: e.target.value }))} required /></div>
                    <div className="mb-3"><label className="form-label" htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={8} className="form-control" value={password.confirmPassword} onChange={e => setPassword(p => ({ ...p, confirmPassword: e.target.value }))} required /></div>
                    <button type="submit" className="btn-orbit btn-orbit-primary mb-4">Update password</button>
                  </form>
                  <h3 className="orbit-h3 mb-2">Two-factor authentication</h3>
                  <p className="orbit-small mb-4">Two-factor authentication is not available yet.</p>
                  <h3 className="orbit-h3 mb-2">Sessions</h3>
                  <p className="orbit-small mb-4">Session management is not available yet.</p>
                </div>
              )}

              {tab === 'Notifications' && (
                <div className="form-orbit">
                  {[
                    ['notifyProducts', 'Product updates'],
                    ['notifyReceipts', 'Purchase receipts'],
                    ['notifyDownloads', 'Download availability'],
                    ['notifyRecommendations', 'Product recommendations'],
                    ['notifyAnnouncements', 'Marketplace announcements'],
                  ].map(([k, label]) => (
                    <label key={k} className="filter-option mb-2">
                      <input type="checkbox" checked={prefs[k]} onChange={e => setPref(k, e.target.checked)} /> {label}
                    </label>
                  ))}
                  <button className="btn-orbit btn-orbit-primary mt-3" onClick={savePreferences}><Save size={16} /> Save</button>
                </div>
              )}

              {tab === 'Appearance' && (
                <div className="form-orbit">
                  <div className="mb-3"><label className="form-label">Theme</label>
                    <select className="form-select" value={prefs.theme} onChange={e => setPref('theme', e.target.value)}>
                      <option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option>
                    </select>
                  </div>
                  <div className="mb-3"><label className="form-label">Density</label>
                    <select className="form-select" value={prefs.density} onChange={e => setPref('density', e.target.value)}>
                      <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
                    </select>
                  </div>
                  <div className="mb-3"><label className="form-label">Language</label>
                    <select className="form-select" value={prefs.language} onChange={e => setPref('language', e.target.value)}>
                      <option>English</option>
                    </select>
                  </div>
                  <div className="mb-3"><label className="form-label">Default category</label>
                    <select className="form-select" value={prefs.defaultCategory} onChange={e => setPref('defaultCategory', e.target.value)}>
                      <option>All</option><option>Templates</option><option>UI Kits</option>
                    </select>
                  </div>
                  <div className="mb-3"><label className="form-label">Default sort</label>
                    <select className="form-select" value={prefs.defaultSort} onChange={e => setPref('defaultSort', e.target.value)}>
                      <option>Recommended</option><option>Newest</option><option>Price Low to High</option>
                    </select>
                  </div>
                  <button className="btn-orbit btn-orbit-primary mt-2" onClick={savePreferences}><Save size={16} /> Save</button>
                </div>
              )}

              {tab === 'Purchases' && (
                <div>
                  <p className="orbit-body">Your purchases and downloadable products are available here:</p>
                  <div className="d-flex gap-2"><Link to="/purchases" className="btn-orbit btn-orbit-secondary">Purchase history</Link><Link to="/downloads" className="btn-orbit btn-orbit-primary">Downloads</Link></div>
                </div>
              )}

              {tab === 'Saved Items' && (
                <div>
                  <p className="orbit-body">Manage your saved products on the <Link to="/favorites">Saved Templates</Link> page.</p>
                </div>
              )}

              {tab === 'Billing' && (
                <div>
                  <p className="orbit-body">Payments are processed securely by Stripe during checkout. Saved payment methods and subscriptions are not supported.</p>
                </div>
              )}

              {tab === 'Privacy' && (
                <div className="form-orbit">
                  <p className="orbit-body">Data export and account deletion requests are not available in the self-service settings yet. Contact marketplace support for assistance.</p>
                </div>
              )}
            </div>
          </div>
        </div>
        {error && <p role="alert" className="mt-3" style={{ color: 'var(--orbit-danger)' }}>{error}</p>}
        {toast && <div className="orbit-toast">{toast}</div>}
      </main>
      <Footer />
    </>
  )
}
