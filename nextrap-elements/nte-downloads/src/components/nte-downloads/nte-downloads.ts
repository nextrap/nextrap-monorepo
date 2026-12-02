import { nextrap_element } from '@nextrap/nt-core';
import { resetStyle } from '@nextrap/style-reset';
import { html, unsafeCSS, type PropertyValues } from 'lit';
import { customElement } from 'lit/decorators.js';
import '../nte-download/nte-download';
import { directDownloadLinks, listItemLinks } from '../../lib/download-links';
import style from './nte-downloads.scss?inline';

@customElement('nte-downloads')
export class NteDownloads extends nextrap_element({
  breakpoints: true,
  subLayoutApply: true,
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

    // Content Pane ersetzt den Absatz oder die Liste, nicht die darin enthaltenen Links.
    // Der Wrapper bleibt ein normales Element innerhalb des umgebenden Layouts.
    for (const child of Array.from(this.children)) {
      if (child instanceof HTMLAnchorElement && child.hasAttribute('href')) {
        this.wrapBlock(child, [child]);
      } else if (child instanceof HTMLBRElement) {
        child.remove();
      } else if (child.matches('p, li')) {
        this.wrapBlock(child, child.matches('li') ? listItemLinks(child) : directDownloadLinks(child));
      } else if (child.matches('ul, ol')) {
        const items = Array.from(child.children);
        const links = items.map((item) => item.matches('li') ? listItemLinks(item) : []);
        if (links.length && links.every((group) => group.length)) {
          this.wrapBlock(child, links.flat());
        }
      }
    }

    // Auch aus mehreren Markdown-Links entsteht eine für Screenreader erkennbare Liste.
    const items = Array.from(this.children);
    if (items.length && items.every((item) => item.matches('nte-download'))) {
      if (!this.hasAttribute('role')) this.setAttribute('role', 'list');
      for (const item of items) {
        if (!item.hasAttribute('role')) item.setAttribute('role', 'listitem');
      }
    }
  }

  // Den bestehenden Link in ein eigenes Download-Element verschieben, nie nachbauen.
  private wrapBlock(block: Element, links: HTMLAnchorElement[]): void {
    if (!links.length) return;

    const items = links.map(() => {
      const item = this.ownerDocument.createElement('nte-download');
      item.className = 'style-parent';
      return item;
    });

    block.replaceWith(...items);
    items.forEach((item, index) => item.append(links[index]));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'nte-downloads': NteDownloads;
  }
}
