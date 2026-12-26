import {
  CheckCircle2,
  CircleAlert,
  Info,
  LoaderCircle,
  TriangleAlert,
  X,
} from 'lucide-react'
import { Toaster } from 'sonner'
import { Toaster as AuthToaster } from 'react-hot-toast'

export default function NotificationCenter() {
  return (
    <>
      <Toaster
        position="top-right"
        theme="light"
        richColors={false}
        expand
        visibleToasts={3}
        duration={4500}
        gap={12}
        closeButton
        offset={20}
        mobileOffset={12}
        icons={{
          success: <CheckCircle2 size={20} />,
          info: <Info size={20} />,
          warning: <TriangleAlert size={20} />,
          error: <CircleAlert size={20} />,
          loading: <LoaderCircle size={20} className="animate-spin" />,
          close: <X size={15} />,
        }}
        toastOptions={{
          duration: 4500,
          closeButton: true,
          classNames: {
            toast: 'bazaar-toast',
            title: 'bazaar-toast-title',
            description: 'bazaar-toast-description',
            icon: 'bazaar-toast-icon',
            closeButton: 'bazaar-toast-close',
            success: 'bazaar-toast-success',
            error: 'bazaar-toast-error',
            warning: 'bazaar-toast-warning',
            info: 'bazaar-toast-info',
            loading: 'bazaar-toast-loading',
          },
        }}
      />
      <AuthToaster
        position="top-right"
        gutter={12}
        containerStyle={{ zIndex: 99999 }}
      />
    </>
  )
}
