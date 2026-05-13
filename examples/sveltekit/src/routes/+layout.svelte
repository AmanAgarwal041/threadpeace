<script lang="ts">
  import { browser, dev } from '$app/environment';
  import { onMount } from 'svelte';
  import { attachLogger, mountDebugOverlay } from 'threadpeace';
  import { injectSnippet } from 'threadpeace/snippet';

  const scriptTag = 'script';
  const gtagConfig = `
    window.dataLayer = window.dataLayer || [];
    function gtag(){ window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'G-XXXX');
  `;

  onMount(() => {
    injectSnippet({
      pool: { min: 1, max: 4 },
      forward: ['dataLayer', 'gtag'],
      debug: dev,
    });

    if (dev) {
      attachLogger();
      mountDebugOverlay({
        position: 'bottom-right',
        keyboard: 'Alt+D',
      });
    }
  });
</script>

<slot />

{#if browser}
  <svelte:element this={scriptTag} type="threadpeace" src="https://www.googletagmanager.com/gtag/js?id=G-XXXX" />
  <svelte:element this={scriptTag} type="threadpeace">{gtagConfig}</svelte:element>
{/if}
