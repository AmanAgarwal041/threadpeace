import { ThreadPeaceScript } from 'threadpeace/next';
import { Providers } from '../providers';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Injects the bootstrap snippet — must come before any type="threadpeace" scripts */}
        <ThreadPeaceScript forward={['dataLayer', 'gtag', 'fbq']} />
      </head>
      <body>
        <Providers>{children}</Providers>

        {/* GA4/GTM loader — runs in a worker */}
        <script
          type="threadpeace"
          src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXXXX"
        />

        {/* Inline gtag config — runs in worker alongside GTM */}
        <script type="threadpeace">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){ window.dataLayer.push(arguments); }
          gtag('js', new Date());
          gtag('config', 'G-XXXXXXXXXXXX');
        `}</script>
      </body>
    </html>
  );
}
