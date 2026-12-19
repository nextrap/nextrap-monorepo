/** Öffnet den nativen Teilen-Dialog mit den beim Klick aktuellen Seitendaten. */
export class NteShareBtn extends HTMLElement {
  constructor() {
    super();
    const slot = document.createElement('slot');
    slot.textContent = 'Teilen';
    this.attachShadow({ mode: 'open' }).append(slot);

    // Einmal pro Instanz registrieren, auch wenn Content Pane den Host verschiebt.
    this.addEventListener('click', () => this.sharePage());
    this.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat && event.key === 'Enter') this.click();
    });
    this.addEventListener('keyup', (event) => {
      if (event.key === ' ') this.click();
    });
  }

  connectedCallback(): void {
    if (this.classList.length === 0) this.classList.add('text-link');
    this.setAttribute('role', 'button');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
  }

  private async sharePage(): Promise<void> {
    if (this.hidden) return;
    try {
      const target = this.getAttribute('url')?.trim();
      const url = target ? new URL(target, location.origin).href : location.href;
      const title = this.getAttribute('title') ?? document.title;
      const text = this.getAttribute('text') ?? 'Schau mal, ist das nicht etwas für dich?';
      if (!window.isSecureContext || typeof navigator.share !== 'function') {
        const subject = encodeURIComponent(title);
        const body = encodeURIComponent(text ? `${text}\r\n\r\n${url}` : url);
        console.warn('nte-share-btn: Natives Teilen ist nicht verfügbar. Stattdessen wird ein E-Mail-Entwurf per mailto: geöffnet.');
        window.location.href = `mailto:?subject=${subject}&body=${body}`;
        return;
      }
      await navigator.share({ url, title, text });
    } catch (error) {
      // Abbruch und fehlende Freigabeziele sind normale Dialogausgänge.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error('nte-share-btn: Teilen fehlgeschlagen', error);
    }
  }
}

if (!customElements.get('nte-share-btn')) {
  customElements.define('nte-share-btn', NteShareBtn);
}

declare global {
  interface HTMLElementTagNameMap {
    'nte-share-btn': NteShareBtn;
  }
}
