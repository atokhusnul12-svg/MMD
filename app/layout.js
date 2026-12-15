import './globals.css';
import { Plus_Jakarta_Sans, Source_Code_Pro, Lora } from 'next/font/google';
import FinovaShell from '@/components/FinovaShell';
import { ShellStatsProvider } from '@/components/ShellStatsContext';
import ScrollToTop from '@/components/ScrollToTop';
import AutoScrollManager from '@/components/AutoScrollManager';
import { AuthProvider } from '@/lib/auth';
import { AcademicYearProvider } from '@/components/AcademicYearContext';
import MotionProvider from '@/components/motion/MotionProvider';
import SmoothScrollProvider from '@/components/motion/SmoothScrollProvider';
import ScrollProgressBar from '@/components/motion/ScrollProgressBar';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-code',
  display: 'swap',
});

const lora = Lora({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-lora',
  display: 'swap',
});

export const viewport = {
  themeColor: '#0B0E0D',
};

export const metadata = {
  title: 'MMD • Majlis Musyawaroh Darussalam, Madrasah Islamiyah Darussalamah',
  description:
    'Portal Resmi Majlis Musyawaroh Darussalam (MMD), Madrasah Islamiyah Darussalamah, Pondok Pesantren Darussalam Sumbersari Kencong Pare Kediri.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32', type: 'image/x-icon' },
      { url: '/icon.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      className={`h-full ${plusJakartaSans.variable} ${sourceCodePro.variable} ${lora.variable}`}
    >
      <body className="min-h-full bg-[#0B0E0D] text-[#0F1714] font-sans antialiased">
        <AuthProvider>
          <AcademicYearProvider>
            <ShellStatsProvider>
              <MotionProvider>
                <SmoothScrollProvider>
                  <ScrollProgressBar />
                  <AutoScrollManager />
                  <FinovaShell>{children}</FinovaShell>
                  <ScrollToTop />
                </SmoothScrollProvider>
              </MotionProvider>
            </ShellStatsProvider>
          </AcademicYearProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
