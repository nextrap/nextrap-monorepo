import { nextrap_element } from '@nextrap/nt-core';
import { resetStyle } from '@nextrap/style-reset';
import { html, unsafeCSS } from 'lit';
import { customElement } from 'lit/decorators.js';
import style from './ntl-image-gallery.scss?inline';

@customElement('ntl-image-gallery')
export class NtlImageGallery extends nextrap_element({
  subLayoutApply: true,
  slotVisibility: true,
  breakpoints: true,
  eventBinding: false,
}) {
  static override styles = [unsafeCSS(resetStyle), unsafeCSS(style)];
  private disposeLightbox?: () => void;

  protected override render(): unknown {
    return html`
      ${super.render()}
      <div part="header" class="header">
        <slot name="header" data-query=":scope > :is(h1,h2,h3,h4,h5,h6)"></slot>
      </div>
      <div part="gallery" class="gallery"><slot></slot></div>
    `;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.connectLightbox();
  }

  override disconnectedCallback() {
    this.disposeLightbox?.();
    this.disposeLightbox = undefined;
    super.disconnectedCallback();
  }

  // Load interaction code only for galleries that opt in.
  private async connectLightbox() {
    await this.updateComplete;
    if (!this.isConnected || !this.classList.contains('with-lightbox')) return;

    const { attachLightbox } = await import('../../plugins/lightbox');
    if (this.isConnected && !this.disposeLightbox && this.shadowRoot) {
      this.disposeLightbox = attachLightbox(this, this.shadowRoot);
    }
  }
}
