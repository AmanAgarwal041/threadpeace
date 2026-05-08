import type { ThreadpeaceConfig } from '../core/types.js';
import { init } from '../core/config.js';
import { setupInterceptor, flushQueue, type ScriptQueueEntry } from './interceptor.js';
import { createScriptWorker } from './executor.js';

/**
 * Returns a minified inline script string to embed in <head>.
 * Paste the output of this function into a <script> tag before all
 * type="threadpeace" scripts.
 */
export function getSnippet(config: ThreadpeaceConfig = {}): string {
  const configJson = JSON.stringify(config);
  return `(function(c){
    window.__tp_q=[];
    window.__tp_cfg=${configJson};
    var fwd=(c.forward||[]);
    fwd.forEach(function(f){
      var parts=f.split('.');
      var obj=window;
      for(var i=0;i<parts.length-1;i++){obj=obj[parts[i]]=obj[parts[i]]||{};}
      var last=parts[parts.length-1];
      obj[last]=obj[last]||function(){window.__tp_q.push([f,arguments]);};
    });
    document.querySelectorAll('script[type="threadpeace"]').forEach(function(el){
      el.type='javascript/blocked';
      window.__tp_q.push(['__script__',el.getAttribute('src')||el.textContent]);
    });
    var mo=new MutationObserver(function(ms){
      ms.forEach(function(m){
        m.addedNodes.forEach(function(n){
          if(n.tagName==='SCRIPT'&&n.type==='threadpeace'){
            n.type='javascript/blocked';
            window.__tp_q.push(['__script__',n.getAttribute('src')||n.textContent]);
          }
        });
      });
    });
    mo.observe(document.documentElement,{childList:true,subtree:true});
  })(window.__tp_cfg||{});`;
}

/**
 * Imperatively initializes threadpeace on the client.
 * Call once, before any type="threadpeace" scripts execute.
 */
export function injectSnippet(config: ThreadpeaceConfig = {}): void {
  init(config);

  let scriptWorker: ReturnType<typeof createScriptWorker> | null = null;

  const dispatch = (entry: ScriptQueueEntry) => {
    if (!scriptWorker) scriptWorker = createScriptWorker();
    scriptWorker.postScript(entry);
  };

  setupInterceptor(config, dispatch);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => flushQueue(dispatch), { once: true });
  } else {
    flushQueue(dispatch);
  }

  // Replay queued forward calls accumulated by the inline snippet
  const win = window as unknown as Record<string, unknown>;
  const q = win.__tp_q as Array<[string, unknown]> | undefined;
  if (q) {
    // Forward-stubs replay is handled by the main thread function wrappers
    // which are already re-wired after init()
    win.__tp_q = [];
  }
}
