import { ThreadPeaceScript } from 'threadpeace/next';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Injects the bootstrap snippet — must come before any type="threadpeace" scripts */}
        <ThreadPeaceScript forward={['dataLayer', 'gtag', 'fbq']} />
      </head>
      <body>
        {children}

        {/* GTM — only the type attribute changes */}
        <script
          type="threadpeace"
          src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXXXX"
        />

        {/* Inline gtag config — runs in worker alongside GTM */}
        <script type="threadpeace">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){ dataLayer.push(arguments); }
          gtag('js', new Date());
          gtag('config', 'G-XXXXXXXXXXXX');
        `}</script>
      </body>
    </html>
  );
}
