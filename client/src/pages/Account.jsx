import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Camera, Mail, Phone, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import AccountPageShell from '../components/AccountPageShell.jsx'

const phonePattern = /^(01[3-9]\d{8}|\+8801[3-9]\d{8})$/
const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least 2 characters'),
  email: z.union([z.literal(''), z.string().email('Enter a valid email')]),
  phone: z.union([z.literal(''), z.string().regex(phonePattern, 'Enter a valid Bangladesh mobile number')]),
}).refine((profile) => profile.email || profile.phone, {
  message: 'Keep an email address or phone number on your account',
  path: ['email'],
})

export default function Account() {
  const { user, loading, updateProfile, updateAvatar } = useAuth()
  const [avatarUploading, setAvatarUploading] = useState(false)
  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', email: '', phone: '' },
  })
  const { reset: resetProfile, register: registerProfile, handleSubmit: submitProfile, formState: profileState } = profileForm

  useEffect(() => {
    resetProfile({
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
    })
  }, [user, resetProfile])

  if (loading) return <p className="p-8" role="status">Loading account...</p>
  if (!user) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p>Login to view your account.</p>
        <Link to="/login" className="mt-4 inline-block text-emerald-700">Login</Link>
      </div>
    )
  }

  const accountInitial = user.name?.trim().charAt(0).toUpperCase() || 'U'

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Choose a JPG, PNG, or WebP image')
      event.target.value = ''
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Profile photo must be 2 MB or smaller')
      event.target.value = ''
      return
    }

    setAvatarUploading(true)
    try {
      await updateAvatar(file)
      toast.success('Profile photo updated')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Profile photo upload failed')
    } finally {
      setAvatarUploading(false)
      event.target.value = ''
    }
  }

  return (
    <AccountPageShell
      eyebrow="Your account"
      title="My profile"
      description="Manage your personal details and the information used for your BazaarBD orders."
      icon={UserRound}
    >
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-slate-950 via-emerald-950 to-emerald-800 px-6 py-7 text-white sm:px-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative size-24 shrink-0">
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={`${user.name}'s profile`}
                    className="size-24 rounded-3xl border-4 border-white/20 object-cover shadow-lg"
                  />
                ) : (
                  <div className="grid size-24 place-items-center rounded-3xl border-4 border-white/20 bg-white/10 text-3xl font-black shadow-lg">
                    {accountInitial}
                  </div>
                )}
                <label
                  htmlFor="profile-avatar"
                  className={`absolute -bottom-2 -right-2 grid size-10 cursor-pointer place-items-center rounded-xl border-2 border-emerald-950 bg-white text-emerald-800 shadow-md transition hover:bg-emerald-50 ${avatarUploading ? 'pointer-events-none opacity-60' : ''}`}
                  title="Upload profile photo"
                >
                  <Camera size={18} aria-hidden="true" />
                  <span className="sr-only">Upload profile photo</span>
                </label>
                <input
                  id="profile-avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  disabled={avatarUploading}
                  className="sr-only"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-emerald-200">Personal account</p>
                <h2 className="mt-1 truncate text-2xl font-black">{user.name}</h2>
                <p className="mt-1 truncate text-sm text-emerald-50/80">{user.email || user.phone}</p>
                <p className="mt-3 text-xs text-emerald-100/80">
                  {avatarUploading ? 'Uploading photo...' : 'JPG, PNG, or WebP · up to 2 MB'}
                </p>
              </div>
              <Link
                to="/privacy-security"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-bold text-white transition hover:bg-white/10"
              >
                Privacy &amp; security
              </Link>
            </div>
          </div>

          <form
            onSubmit={submitProfile(async (payload) => {
              try {
                await updateProfile(payload)
                toast.success('Profile updated')
              } catch (error) {
                toast.error(error.response?.data?.message || 'Update failed')
              }
            })}
            className="p-6 sm:p-8"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold text-slate-950">Personal information</h2>
                <p className="mt-1 text-sm text-slate-500">Keep your contact details up to date.</p>
              </div>
              <UserRound className="hidden size-6 text-emerald-700 sm:block" aria-hidden="true" />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-bold text-slate-700 sm:col-span-2">
                Full name
                <span className="relative mt-2 block">
                  <UserRound className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    {...registerProfile('name')}
                    autoComplete="name"
                    aria-invalid={Boolean(profileState.errors.name)}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-normal text-slate-950 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                  />
                </span>
                {profileState.errors.name && <span role="alert" className="mt-1 block text-xs font-medium text-red-600">{profileState.errors.name.message}</span>}
              </label>
              <label className="text-sm font-bold text-slate-700">
                Email address
                <span className="relative mt-2 block">
                  <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    {...registerProfile('email')}
                    type="email"
                    autoComplete="email"
                    aria-invalid={Boolean(profileState.errors.email)}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-normal text-slate-950 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                  />
                </span>
                {profileState.errors.email && <span role="alert" className="mt-1 block text-xs font-medium text-red-600">{profileState.errors.email.message}</span>}
              </label>
              <label className="text-sm font-bold text-slate-700">
                Phone number
                <span className="relative mt-2 block">
                  <Phone className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    {...registerProfile('phone')}
                    type="tel"
                    autoComplete="tel"
                    aria-invalid={Boolean(profileState.errors.phone)}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-normal text-slate-950 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                  />
                </span>
                {profileState.errors.phone && <span role="alert" className="mt-1 block text-xs font-medium text-red-600">{profileState.errors.phone.message}</span>}
              </label>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">
              Changing your email address may require you to verify it again.
            </p>
            <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
              <button
                disabled={profileState.isSubmitting}
                className="h-11 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {profileState.isSubmitting ? 'Saving changes...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>
    </AccountPageShell>
  )
}
