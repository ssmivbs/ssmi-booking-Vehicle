import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Noto_Sans_Lao } from 'next/font/google'
import { AuthProvider } from '@/components/auth-provider'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const notoLao = Noto_Sans_Lao({
  subsets: ['lao'],
  variable: '--font-noto-lao',
  weight: ['400', '500', '600', '700'],
})

export const metadata: Metadata = {
  title: 'ລະບົບຈອງລົດ ສກຈຮ ສີນຊັບເມືອງເໜືອ',
  description:
    '',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/ssmi-icon.png',
        type: 'image/png',
      },
    ],
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#1e4fa8',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="lo" className={`${inter.variable} ${notoLao.variable} light`}>
      <body className="font-sans antialiased">
        <AuthProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </AuthProvider>
        <Toaster position="top-right" richColors />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
