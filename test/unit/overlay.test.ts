import { describe, it, expect, afterEach } from 'vitest';
import { mountDebugOverlay } from '../../src/debug/overlay.js';
import { debugBus } from '../../src/debug/debug-bus.js';
import { resetScriptStats } from '../../src/debug/stats.js';
import { resetTaskPool } from '../../src/task/pool-singleton.js';

afterEach(() => {
  debugBus.clear();
  resetScriptStats();
  resetTaskPool();
  document.body.innerHTML = '';
});

function getPanel() {
  return document.querySelector('[data-threadpeace-overlay]') as HTMLElement | null;
}

function getBody(panel: HTMLElement) {
  // body is the second child (after the header row)
  return panel.children[1] as HTMLElement;
}

describe('mountDebugOverlay', () => {
  it('mounts a panel in the DOM', () => {
    const overlay = mountDebugOverlay();
    expect(getPanel()).not.toBeNull();
    overlay.teardown();
  });

  it('panel body is visible by default', () => {
    const overlay = mountDebugOverlay();
    const body = getBody(getPanel()!);
    expect(body.style.display).not.toBe('none');
    overlay.teardown();
  });

  it('close() hides the body', () => {
    const overlay = mountDebugOverlay();
    overlay.close();
    const body = getBody(getPanel()!);
    expect(body.style.display).toBe('none');
    overlay.teardown();
  });

  it('open() shows the body again after close', () => {
    const overlay = mountDebugOverlay();
    overlay.close();
    overlay.open();
    const body = getBody(getPanel()!);
    expect(body.style.display).not.toBe('none');
    overlay.teardown();
  });

  it('toggle() flips open/closed state', () => {
    const overlay = mountDebugOverlay();
    const body = getBody(getPanel()!);
    overlay.toggle(); // close
    expect(body.style.display).toBe('none');
    overlay.toggle(); // open
    expect(body.style.display).not.toBe('none');
    overlay.teardown();
  });

  it('defaultOpen: false starts collapsed', () => {
    const overlay = mountDebugOverlay({ defaultOpen: false });
    const body = getBody(getPanel()!);
    expect(body.style.display).toBe('none');
    overlay.teardown();
  });

  it('teardown() removes the panel from the DOM', () => {
    const overlay = mountDebugOverlay();
    overlay.teardown();
    expect(getPanel()).toBeNull();
  });

  it('the [−]/[+] button toggles the panel', () => {
    const overlay = mountDebugOverlay();
    const btn = getPanel()!.querySelector('button')!;
    expect(btn.textContent).toBe('−');
    btn.click();
    expect(btn.textContent).toBe('+');
    btn.click();
    expect(btn.textContent).toBe('−');
    overlay.teardown();
  });

  it('renders events emitted before the overlay mounted', () => {
    debugBus.emit({ type: 'task:queue', taskId: 'script:1:inline' });

    const overlay = mountDebugOverlay();
    expect(getPanel()!.textContent).toContain('task:queue');
    expect(getPanel()!.textContent).toContain('script:1');
    overlay.teardown();
  });
});
