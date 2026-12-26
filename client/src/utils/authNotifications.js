import { createElement } from 'react'
import { toast } from 'react-hot-toast'
import AuthToast from '../components/AuthToast.jsx'

function show(type, title, description, options = {}) {
  return toast.custom(
    (current) =>
      createElement(AuthToast, {
        type,
        title,
        description,
        onDismiss: () => toast.dismiss(current.id),
      }),
    {
      duration: options.duration || 5000,
      position: 'top-right',
    },
  )
}

export const authNotifications = {
  success(title, description, options) {
    return show('success', title, description, options)
  },
  error(title, description, options) {
    return show('error', title, description, options)
  },
  warning(title, description, options) {
    return show('warning', title, description, options)
  },
  info(title, description, options) {
    return show('info', title, description, options)
  },
  validation(errors) {
    const firstError = Object.values(errors || {})[0]
    const message =
      firstError?.message ||
      (typeof firstError === 'string' ? firstError : null) ||
      'Please review the highlighted fields and try again.'
    return show(
      'warning',
      'Check your details',
      message,
      { duration: 6500 },
    )
  },
}
