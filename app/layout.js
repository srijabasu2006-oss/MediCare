import './globals.css';
import '../aesthetic.css';
import PhotoBackground from '../components/PhotoBackground';

export const metadata = {
  title: 'MediCare — Clinical Medication & Care Atelier',
  description:
    'Thoughtful daily medication adherence, biometric vitals tracking, and geriatric clinical safety.',
  applicationName: 'MediCare',
  manifest: '/manifest.json',
  icons: {
    icon: '/medicare-logo.png',
    apple: '/medicare-logo.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'MediCare',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#0D6E6E',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://googleapis.com" />
        <link rel="preconnect" href="https://gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://googleapis.com"
        />
        <style>{`
          :root {
            --font-serif: 'Fraunces', Georgia, serif;
            --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
            --font-mono: 'JetBrains Mono', monospace;
          }
        `}</style>
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="MediCare" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      </head>
      <body>
        <PhotoBackground />
        {children}
      </body>
    </html>
  );
}
