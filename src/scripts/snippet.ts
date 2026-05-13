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
    window.__tp_cfg=c;
    function queueScript(el){
      if(el.__tpQueued)return;
      el.__tpQueued=1;
      var src=el.getAttribute('src');
      window.__tp_q.push(['__script__',src?{s:src}:{e:el}]);
    }
    var fwd=(c.forward||[]);
    fwd.forEach(function(f){
      var parts=f.split('.');
      if(parts[0]==='dataLayer'&&parts[1]==='push'){
        window.dataLayer=window.dataLayer||[];
        return;
      }
      var obj=window;
      for(var i=0;i<parts.length-1;i++){obj=obj[parts[i]]=obj[parts[i]]||{};}
      var last=parts[parts.length-1];
      if(last==='dataLayer'){obj[last]=obj[last]||[];}
      else{obj[last]=obj[last]||function(){window.__tp_q.push([f,arguments]);};}
    });
    document.querySelectorAll('script[type="threadpeace"]').forEach(queueScript);
    window.__tp_mo=new MutationObserver(function(ms){
      ms.forEach(function(m){
        m.addedNodes.forEach(function(n){
          if(n.tagName==='SCRIPT'&&n.getAttribute('type')==='threadpeace'){
            queueScript(n);
          }else if(n.querySelectorAll){
            n.querySelectorAll('script[type="threadpeace"]').forEach(queueScript);
          }
        });
      });
    });
    window.__tp_mo.observe(document.documentElement,{childList:true,subtree:true});
  })(${configJson});`;
}

/**
 * Imperatively initializes threadpeace on the client.
 * Call once, before any type="threadpeace" scripts execute.
 */
export function injectSnippet(config: ThreadpeaceConfig = {}): void {
  init(config);

  let scriptWorker: ReturnType<typeof createScriptWorker> | null = null;

  const dispatch = (entry: ScriptQueueEntry) => {
    if (!scriptWorker) scriptWorker = createScriptWorker(config);
    scriptWorker.postScript(entry);
  };

  setupInterceptor(config, dispatch);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => flushQueue(dispatch), { once: true });
  } else {
    flushQueue(dispatch);
  }

  // Disconnect the snippet's MutationObserver now that the full interceptor is active
  const win = window as unknown as Record<string, unknown>;
  const snippetObserver = win.__tp_mo as MutationObserver | undefined;
  if (snippetObserver) {
    snippetObserver.disconnect();
    delete win.__tp_mo;
  }

  // Replay script entries queued by the inline snippet before injectSnippet ran
  const q = win.__tp_q as Array<[string, { s?: string; i?: string; e?: HTMLScriptElement }]> | undefined;
  if (Array.isArray(q)) {
    for (const [key, value] of q) {
      if (key === '__script__' && value) {
        const entry: ScriptQueueEntry = value.s
          ? { src: value.s }
          : { inline: value.i ?? value.e?.textContent ?? '' };
        if (entry.src || entry.inline) dispatch(entry);
      }
    }
    win.__tp_q = [];
  }
}
