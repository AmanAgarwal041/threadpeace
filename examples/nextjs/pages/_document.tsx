import { Html, Head, Main, NextScript } from 'next/document';
import { ThreadPeaceScript } from 'threadpeace/next';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        {/* Injects the bootstrap snippet for Pages Router */}
        <ThreadPeaceScript forward={['dataLayer', 'gtag', 'fbq']} />
      </Head>
      <body>
        <Main />
        <script
          type="threadpeace"
          src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXXXX"
        />
        <script type="threadpeace">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){ window.dataLayer.push(arguments); }
          gtag('js', new Date());
          gtag('config', 'G-XXXXXXXXXXXX');
        `}</script>
        <NextScript />
      </body>
    </Html>
  );
}
