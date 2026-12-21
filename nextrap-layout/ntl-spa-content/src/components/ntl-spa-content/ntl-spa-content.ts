// Die Nextrap-Basis übernimmt Slot-Zustände und die Content-Pane-Zuordnung.
import { nextrap_element } from '@nextrap/nt-core';
import { html, unsafeCSS } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import style from './ntl-spa-content.scss?inline';

type Side = 'left' | 'right';

@customElement('ntl-spa-content')
export class NtlSpaContent extends nextrap_element({
  slotVisibility: true,
  breakpoints: true,
  subLayoutApply: true,
  logging: false,
}) {
  static override styles = unsafeCSS(style);

  // Im Inspector bleibt die Werkzeugleiste über der gesamten Arbeitsfläche.
  @property({ type: Boolean, reflect: true }) accessor inspector = false;

  // Der Trenner bleibt neben der scrollenden Spalte und erhält deren Namen.
  private separator(side: Side) {
    return html`
      <div id="resize-${side}" part="sidebar-${side}-resizer" class="resizer"
        role="separator" aria-orientation="vertical" aria-controls="sidebar-${side}"
        tabindex="0" hidden
        @pointerdown=${this.startResize} @pointermove=${this.moveResize}
        @pointerup=${this.finishResize} @lostpointercapture=${this.cancelResize}
        @keydown=${this.resizeByKey} @dblclick=${this.resetWidth}></div>
    `;
  }

  private drag?: { handle: HTMLElement; pointer: number; x: number; width: number; previous: string };

  // Prozentwerte beziehen sich auf die aktuelle Workspace-Breite.
  private sizes?: ResizeObserver;

  private handles() {
    return Array.from(this.renderRoot.querySelectorAll<HTMLElement>('.resizer:not([hidden])'));
  }

  private observeWidths() {
    this.sizes ??= new ResizeObserver(() => {
      this.alignInspector();
      for (const handle of this.handles()) {
        const width = this.panel(handle).getBoundingClientRect().width;
        if (!this.clientWidth) continue;
        handle.setAttribute('aria-valuenow', String(Math.round(100 * width / this.clientWidth)));
        handle.setAttribute('aria-valuetext', Math.round(width) + ' px');
      }
    });
    this.sizes.observe(this);
    const toolbar = this.renderRoot.querySelector('#toolbar');
    if (toolbar) this.sizes.observe(toolbar, { box: 'border-box' });
    for (const handle of this.handles()) {
      this.sizes.observe(this.panel(handle), { box: 'border-box' });
    }
  }

  // Der Header kann durch Filter umbrechen oder im Plugin-Modus ganz entfallen.
  private alignInspector() {
    const toolbar = this.renderRoot.querySelector<HTMLElement>('#toolbar');
    if (!toolbar) return;
    const top = toolbar.getBoundingClientRect().height;
    const stacked = this.getAttribute('mode') === 'mobile';
    const panels = this.renderRoot.querySelectorAll<HTMLElement>('#columns > :not(#main)');
    panels.forEach(panel => {
      panel.style.insetBlockStart = stacked ? '' : top + 'px';
      panel.style.blockSize = stacked ? '' : 'calc(100dvh - ' + top + 'px)';
    });
  }

  override connectedCallback() {
    super.connectedCallback();
    if (this.hasUpdated && (this.inspector || this.handles().length)) this.observeWidths();
  }

  override disconnectedCallback() {
    this.sizes?.disconnect();
    if (this.drag) this.restoreWidth(this.drag);
    this.drag = undefined;
    super.disconnectedCallback();
  }

  // Initiale Slot-Belegung auch bei bereits gerenderten Light-DOM-Kindern übernehmen.
  protected override updated(changes: Map<string, unknown>) {
    super.updated(changes);
    if (!changes.has('inspector')) return;
    this.drag = undefined;
    this.sizes?.disconnect();
    this.renderRoot.querySelectorAll<HTMLSlotElement>('slot[name="sidebar-left"], slot[name="sidebar-right"]')
      .forEach(slot => this.configureResize(slot));
    if (this.inspector && this.isConnected) this.observeWidths();
  }

  // Nur die Resize-Konfiguration hängt vom belegenden Element ab.
  private onSidebarChange(event: Event) {
    this.configureResize(event.currentTarget as HTMLSlotElement);
  }

  private configureResize(slot: HTMLSlotElement) {
    const panel = slot.parentElement!;
    const handle = this.renderRoot.querySelector<HTMLElement>(`[aria-controls="${panel.id}"]`)!;
    const owner = slot.assignedElements().find(element => element.hasAttribute('resizable'));
    if (this.drag?.handle === handle) this.drag = undefined;
    this.sizes?.unobserve(panel);
    handle.hidden = !owner;
    panel.style.removeProperty('--' + panel.id + '-width');
    if (!owner) {
      if (!this.inspector && !this.handles().length) this.sizes?.disconnect();
      return;
    }

    handle.setAttribute('aria-label', owner.getAttribute('aria-label') || slot.getAttribute('aria-label')!);
    handle.dataset['key'] = owner.id ? 'ntl-spa-content:' + owner.id + ':width' : '';
    const key = handle.dataset['key'];
    if (key) {
      try {
        const width = Number(sessionStorage.getItem(key));
        if (Number.isFinite(width) && width > 0) this.setWidth(handle, width);
      } catch {
        // Ohne Storage bleibt die Breite für die aktuelle Instanz verstellbar.
      }
    }
    if (this.isConnected) this.observeWidths();
  }

  private panel(handle: HTMLElement): HTMLElement {
    return this.renderRoot.querySelector<HTMLElement>('#' + handle.getAttribute('aria-controls'))!;
  }

  private setWidth(handle: HTMLElement, width: number) {
    const panel = this.panel(handle);
    panel.style.setProperty('--' + panel.id + '-width', Math.max(0, width) + 'px');
  }

  // Nur eine abgeschlossene Benutzeraktion speichert die tatsächlich erreichbare Breite.
  private persistWidth(handle: HTMLElement, reset = false) {
    const panel = this.panel(handle);
    const width = Math.round(panel.getBoundingClientRect().width);
    if (reset) panel.style.removeProperty('--' + panel.id + '-width');
    else this.setWidth(handle, width);
    const key = handle.dataset['key'];
    if (!key) return;
    try {
      if (reset) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, String(width));
    } catch {
      // Der Browser kann Storage auch beim Schreiben sperren.
    }
  }

  private direction(handle: HTMLElement) {
    const left = handle.id === 'resize-left';
    return left === (getComputedStyle(this).direction === 'ltr') ? 1 : -1;
  }

  private startResize(event: PointerEvent) {
    if (event.button !== 0 || this.drag) return;
    const handle = event.currentTarget as HTMLElement;
    const panel = this.panel(handle);
    handle.setPointerCapture(event.pointerId);
    this.drag = {
      handle, pointer: event.pointerId, x: event.clientX,
      width: panel.getBoundingClientRect().width,
      previous: panel.style.getPropertyValue('--' + panel.id + '-width'),
    };
  }

  private moveResize(event: PointerEvent) {
    const drag = this.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    this.setWidth(drag.handle, drag.width + (event.clientX - drag.x) * this.direction(drag.handle));
  }

  private finishResize(event: PointerEvent) {
    const drag = this.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    this.moveResize(event);
    this.drag = undefined;
    if (drag.x !== event.clientX) {
      this.persistWidth(drag.handle);
    } else {
      this.restoreWidth(drag);
    }
  }

  // Abbruch durch Browser oder Touch-Geste verwirft die laufende Änderung.
  private cancelResize(event: PointerEvent) {
    if (this.drag?.pointer !== event.pointerId) return;
    this.restoreWidth(this.drag);
    this.drag = undefined;
  }

  private restoreWidth(drag: { handle: HTMLElement; previous: string }) {
    const panel = this.panel(drag.handle);
    panel.style.setProperty('--' + panel.id + '-width', drag.previous);
  }

  private resetWidth(event: Event) {
    this.persistWidth(event.currentTarget as HTMLElement, true);
  }

  private resizeByKey(event: KeyboardEvent) {
    const handle = event.currentTarget as HTMLElement;
    if (event.key === 'Enter') return this.resetWidth(event);
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 16 : -16;
    this.setWidth(handle, this.panel(handle).getBoundingClientRect().width + step * this.direction(handle));
    this.persistWidth(handle);
  }

  // Die beiden Griffzonen nehmen im Flex-Layout keinen zusätzlichen Platz ein.
  protected override render() {
    const columns = html`
      <div id="sidebar-left" part="sidebar-left">
        <slot name="sidebar-left-header" part="sidebar-left-header"></slot>
        <slot name="sidebar-left" part="sidebar-left-content" @slotchange=${this.onSidebarChange}
          tabindex="0" role="region" aria-label="Left sidebar"></slot>
      </div>
      ${this.separator('left')}
      <div id="main" part="main">
        ${this.inspector ? null : html`<slot name="header" part="header"></slot>`}
        <slot part="content" tabindex="0" role="region" aria-label="Content"></slot>
        <slot name="footer" part="footer"></slot>
      </div>
      ${this.separator('right')}
      <div id="sidebar-right" part="sidebar-right">
        <slot name="sidebar-right-header" part="sidebar-right-header"></slot>
        <slot name="sidebar-right" part="sidebar-right-content" @slotchange=${this.onSidebarChange}
          tabindex="0" role="region" aria-label="Right sidebar"></slot>
      </div>
    `;
    return html`
      ${super.render()}
      ${this.inspector ? html`
        <slot id="toolbar" name="header" part="header"></slot>
        <div id="columns">${columns}</div>
      ` : columns}
    `;
  }
}

// Macht DOM-Abfragen auf das registrierte Element auch für TypeScript typisiert.
declare global {
  interface HTMLElementTagNameMap {
    'ntl-spa-content': NtlSpaContent;
  }
}
