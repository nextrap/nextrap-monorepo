import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './nte-share-btn';

describe('nte-share-btn', () => {
  const share = vi.fn();
  const originalTitle = document.title;
  let button: HTMLElement;

  beforeEach(() => {
    share.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    vi.stubGlobal('isSecureContext', true);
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

  it.each([false, true])('falls back to email (secure context: %s)', (secure) => {
    if (secure) vi.stubGlobal('navigator', {});
    vi.stubGlobal('isSecureContext', secure);
    const location = { origin: 'https://example.com', href: 'https://example.com/' };
    vi.stubGlobal('location', location);
    button.setAttribute('title', 'Fragen & Antworten');
    button.setAttribute('url', '/faq#kontakt');
    button.setAttribute('text', 'Schau mal!');
    expect(button.hidden).toBe(false);
    button.click();
    const mail = new URL(location.href);
    expect(mail.protocol).toBe('mailto:');
    expect(mail.searchParams.get('subject')).toBe('Fragen & Antworten');
    expect(mail.searchParams.get('body')).toBe('Schau mal!\r\n\r\nhttps://example.com/faq#kontakt');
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
