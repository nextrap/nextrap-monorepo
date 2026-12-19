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
    if (typeof navigator.share !== 'function') {
      // Eine .btn-Regel mit display: inline-flex kann das native hidden übersteuern.
      this.hidden = true;
      this.style.setProperty('display', 'none', 'important');
      return;
    }
    this.setAttribute('role', 'button');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
  }

  private async sharePage(): Promise<void> {
    if (this.hidden || typeof navigator.share !== 'function') return;
    try {
      const url = this.getAttribute('url')?.trim();
      await navigator.share({
        url: url ? new URL(url, location.origin).href : location.href,
        title: this.getAttribute('title') ?? document.title,
        text: this.getAttribute('text') ?? 'Schau mal, ist das nicht etwas für dich?',
      });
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
