import { nextrap_element } from '@nextrap/nt-core';
import '@nextrap/nte-icon';
import { resetStyle } from '@nextrap/style-reset';
import { html, unsafeCSS, type PropertyValues } from 'lit';
import { customElement } from 'lit/decorators.js';
import { resolveFileType } from '../../lib/file-type';
import { directDownloadLinks } from '../../lib/download-links';
import style from './nte-download.scss?inline';

@customElement('nte-download')
export class NteDownload extends nextrap_element({
  breakpoints: true,
  slotVisibility: true,
  eventBinding: false,
}) {
  static override styles = [unsafeCSS(resetStyle), unsafeCSS(style)];

  protected override render(): unknown {
    return html`
      ${super.render()}
      <div part="wrapper"><slot></slot></div>
    `;
  }

  protected override firstUpdated(changedProperties: PropertyValues): void {
    super.firstUpdated(changedProperties);

    // Den ursprünglichen Anchor behalten: href, download, target, ARIA und native Interaktion.
    const source = this.childElementCount === 1 && this.firstElementChild?.matches('p')
      ? this.firstElementChild
      : this;
    const links = directDownloadLinks(source);
    if (links.length !== 1) return;

    this.prepareDownload(links[0]);
  }

  // Medienregion, Inhalt und Download-Icon liegen innerhalb desselben nativen Links.
  private prepareDownload(anchor: HTMLAnchorElement): void {
    const { type, kind, icon } = resolveFileType(anchor);
    const image = anchor.querySelector('img');
    const picture = image?.closest('picture');
    const preview = picture && anchor.contains(picture) ? picture : image;
    const media = this.ownerDocument.createElement('span');
    media.className = 'download-media';
    media.append(preview ?? this.createIcon(icon));

    const body = this.ownerDocument.createElement('span');
    body.className = 'download-body';
    const title = this.ownerDocument.createElement('span');
    title.className = 'download-title';
    title.append(...Array.from(anchor.childNodes));

    // Bildlinks ohne Linktext erhalten einen sichtbaren Titel aus Alt-Text oder Dateiname.
    if (!title.textContent?.trim()) {
      title.textContent = image?.alt.trim() || anchor.pathname.split('/').pop() || anchor.href;
    }

    // Identischer Alt-Text und Linktitel werden nicht doppelt vorgelesen.
    if (image?.alt && image.alt.trim() === title.textContent?.trim()) {
      image.setAttribute('aria-hidden', 'true');
    }
    body.append(title);

    // Metadaten stammen ausschließlich aus URL und Autoren-Markup.
    const description = anchor.getAttribute('data-description')?.trim();
    if (description) {
      const text = this.ownerDocument.createElement('span');
      text.className = 'download-description';
      text.textContent = description;
      body.append(text);
    }

    const metadata = [type, anchor.getAttribute('data-size')?.trim()].filter(Boolean).join(' · ');
    if (metadata) {
      const meta = this.ownerDocument.createElement('span');
      meta.className = 'download-meta';
      meta.textContent = metadata;
      body.append(meta);
    }

    const action = this.createIcon('download');
    action.classList.add('download-action');
    anchor.classList.add('download-link');
    anchor.setAttribute('data-download-kind', kind);
    anchor.append(media, body, action);
  }

  private createIcon(name: string): HTMLElement {
    const icon = this.ownerDocument.createElement('nte-icon');
    icon.className = 'bi bi-' + name;
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'nte-download': NteDownload;
  }
}
