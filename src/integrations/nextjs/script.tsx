import type { ThreadpeaceConfig } from '../../core/types.js';
import { getSnippet } from '../../scripts/snippet.js';

export type ThreadPeaceScriptProps = ThreadpeaceConfig;

/**
 * Renders the threadpeace initialization snippet as an inline <script> tag.
 * Place this component inside <head> (or <Head> for Pages Router) BEFORE any
 * type="threadpeace" scripts.
 *
 * Works as a server component (App Router) or inside next/document (Pages Router).
 *
 * @example — App Router (app/layout.tsx)
 * import { ThreadPeaceScript } from 'threadpeace/next';
 * export default function RootLayout({ children }) {
 *   return (
 *     <html>
 *       <head>
 *         <ThreadPeaceScript forward={['dataLayer.push', 'gtag', 'fbq']} />
 *       </head>
 *       <body>{children}</body>
 *     </html>
 *   );
 * }
 *
 * @example — Pages Router (pages/_document.tsx)
 * import { Html, Head, Main, NextScript } from 'next/document';
 * import { ThreadPeaceScript } from 'threadpeace/next';
 * export default function Document() {
 *   return (
 *     <Html>
 *       <Head>
 *         <ThreadPeaceScript forward={['dataLayer.push', 'gtag']} />
 *       </Head>
 *       <body><Main /><NextScript /></body>
 *     </Html>
 *   );
 * }
 */
export function ThreadPeaceScript(props: ThreadPeaceScriptProps) {
  const snippet = getSnippet(props);
  return (
    <script
      // Runs before any type="threadpeace" scripts so the MutationObserver
      // and function stubs are in place immediately
      dangerouslySetInnerHTML={{ __html: snippet }}
    />
  );
}
