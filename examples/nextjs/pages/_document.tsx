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
        <NextScript />
      </body>
    </Html>
  );
}
