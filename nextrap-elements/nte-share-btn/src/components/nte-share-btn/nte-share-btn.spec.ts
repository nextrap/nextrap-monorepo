import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './nte-share-btn';

describe('nte-share-btn', () => {
  const share = vi.fn();
  const originalTitle = document.title;
  let button: HTMLElement;

  beforeEach(() => {
    share.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    button = document.createElement('nte-share-btn');
    document.body.append(button);
  });

  afterEach(() => {
    button.remove();
    document.title = originalTitle;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reads page defaults on click and exposes a default slot', () => {
    document.title = 'Aktuelle Seite';
    const slot = button.shadowRoot!.querySelector('slot')!;
    expect(slot.textContent).toBe('Teilen');
    button.innerHTML = '<span>Weiterleiten</span>';
    expect(slot.assignedElements()).toEqual([button.firstElementChild]);
    button.firstElementChild!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(share).toHaveBeenCalledWith({
      title: 'Aktuelle Seite',
      text: 'Schau mal, ist das nicht etwas für dich?',
      url: location.href,
    });
  });

  it('resolves targets and reads attributes again after reconnect', () => {
    button.setAttribute('url', '/jobs.html?typ=mfa#stellen');
    button.setAttribute('title', 'MFA');
    button.setAttribute('text', 'Für dich');
    button.remove();
    document.body.append(button);
    button.click();
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      title: 'MFA', text: 'Für dich', url: location.origin + '/jobs.html?typ=mfa#stellen',
    });
    button.setAttribute('url', 'https://example.org/stelle');
    button.click();
    expect(share.mock.lastCall?.[0].url).toBe('https://example.org/stelle');
  });

  it('supports keyboard activation without repeated keydown clicks', () => {
    expect(button.tabIndex).toBe(0);
    expect(button.getAttribute('role')).toBe('button');
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true }));
    button.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(share).toHaveBeenCalledTimes(1);
    button.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }));
    expect(share).toHaveBeenCalledTimes(2);
  });

  it('hides the action without Web Share', () => {
    button.remove();
    vi.stubGlobal('navigator', {});
    document.body.append(button);
    expect(button.hidden).toBe(true);
    expect(button.style.display).toBe('none');
    button.click();
    expect(share).not.toHaveBeenCalled();
  });

  it('respects cancellation', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    share.mockRejectedValueOnce(new DOMException('Abbruch', 'AbortError'));
    button.click();
    await Promise.resolve();
    expect(log).not.toHaveBeenCalled();
  });
});
