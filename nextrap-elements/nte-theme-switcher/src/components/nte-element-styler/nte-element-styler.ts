import { resetStyle } from '@nextrap/style-reset';
import { css, html, LitElement, nothing, unsafeCSS } from 'lit';
import { live } from 'lit/directives/live.js';
import { customElement, property, state } from 'lit/decorators.js';
import { ElementStyleUrl, type ElementOverride } from './ElementStyleUrl';

// Gemeinsame Optionen gelten auch für Elemente ohne eigene Style-Klasse.
interface Options {
  modifiers?: readonly string[];
  variables?: readonly `--${string}`[];
}

// Der Provider beschreibt genau ein Element. Die Suche im Klickpfad übernimmt der Styler.
export interface ElementStyles extends Options {
  label: string;
  // Nur freigegebene Modifier der aktiven Auswahl können sich gegenseitig ersetzen.
  exclusiveModifiers?: readonly (readonly string[])[];
  // Vorschläge ergänzen die freie CSS-Eingabe, ohne weitere Properties freizuschalten.
  suggestions?: Readonly<Record<string, readonly string[]>>;
  styles?: Readonly<Record<string, Options>>;
}

export type DiscoverElement = (element: HTMLElement) => ElementStyles | undefined;
export type SelectionKey = 'Control' | 'Alt' | 'Shift' | 'Meta';

// Das Theme liefert nur die Importfunktionen. Ohne Styler wird kein Modul angefordert.
type StyleModules = Record<string, () => Promise<{ default: DiscoverElement }>>;

declare global {
  interface Window {
    elementStylerLoader?: () => StyleModules;
  }
}

// Bearbeitet ausschließlich die vom Provider freigegebenen Optionen der gewählten Instanz.
@customElement('nte-element-styler')
export class NteElementStyler extends LitElement {
  // Das eigenständige Panel belegt keinen Platz im Seitenlayout.
  static override styles = [unsafeCSS(resetStyle), css`
    :host { position: fixed; top: 1rem; right: 1rem; z-index: 9999; }
    /* Nur die Optionen scrollen. Titel und Aktionen bleiben erreichbar. */
    [part=panel] {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) auto;
      width: min(23rem, 100vw - 2rem);
      max-height: min(42rem, 100dvh - 2rem);
      overflow: hidden;
      box-sizing: border-box;
      background: Canvas;
      color: CanvasText;
      font: .875rem system-ui;
      border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
      border-radius: .75rem;
      box-shadow: 0 .5rem 1.75rem #0003, 0 2px 6px #0001;
    }
    /* Der Griff umfasst den Titel, das Schließen bleibt eine eigene Aktion. */
    header, footer, label, [part=handle] { display: flex; align-items: center; gap: .5rem; }
    header, footer { padding: .25rem .5rem; background: color-mix(in srgb, currentColor 5%, Canvas); }
    [part=handle] {
      flex: 1;
      min-width: 0;
      cursor: grab;
      touch-action: none;
      user-select: none;
      font-weight: 600;
      min-height: 2rem;
    }
    [part=handle]:active { cursor: grabbing; }
    [part=handle]::before { content: '⠿'; opacity: .55; }
    [part=handle] span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    /* Dezente Aktionen lassen den Eingaben den Vorrang. */
    footer { justify-content: flex-end; }
    button {
      background: transparent;
      color: inherit;
      border: 0;
      border-radius: .375rem;
      font: .8125rem system-ui;
      padding: .375rem .5rem;
      cursor: pointer;
    }
    button:hover, button:focus-visible { background: color-mix(in srgb, currentColor 10%, transparent); }
    [part=close] { width: 2rem; height: 2rem; padding: 0; font-size: 1.25rem; }
    /* Lange Variablennamen dürfen die Wertefelder nicht verdrängen. */
    [part=controls] {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: .5rem;
      overflow: auto;
      overscroll-behavior: contain;
      padding: .75rem;
      overflow-wrap: anywhere;
    }
    input[type=text], select { min-width: 0; flex: 1; }
    [part=variable] { flex: 0 0 40%; margin-left: auto; box-sizing: border-box; }
    [readonly] { box-sizing: border-box; width: 100%; font: .8125rem monospace; }
    textarea { resize: vertical; white-space: pre; overflow: auto; }
  `];

  @property({ attribute: false }) discover?: DiscoverElement;
  @property({ attribute: 'modifier-key' }) modifierKey: SelectionKey = 'Control';
  @state() private selected?: HTMLElement;
  private readonly url = new ElementStyleUrl();
  private firstMatch?: HTMLElement;
  private highlight?: Animation;
  private readonly original = new Map<HTMLElement, string>();
  private readonly frames = new Map<HTMLElement, Animation>();

  // Nur freigegebene Klassen und Inline-Werte bestimmen, ob ein Rahmen nötig ist.
  private snapshot(element: HTMLElement, definition: ElementStyles) {
    const { active, modifiers, variables } = this.options(element, definition);
    return JSON.stringify([
      active,
      modifiers.filter(name => element.classList.contains(name)),
      variables.map(name => [name, element.style.getPropertyValue(name)]),
    ]);
  }

  // Vor dem ersten Eingriff auch die Vorgaben einer geladenen Vorschau festhalten.
  private rememberOriginal(element: HTMLElement, definition: ElementStyles) {
    if (!this.original.has(element)) {
      this.original.set(element, this.snapshot(element, definition));
    }
  }

  // Beim Wechsel die bisherige Auswahl gestrichelt markieren, falls sie geändert wurde.
  private updateFrame(element: HTMLElement) {
    this.frames.get(element)?.cancel();
    this.frames.delete(element);
    if (!element.isConnected) {
      this.original.delete(element);
      return;
    }
    const definition = this.discover?.(element);
    if (!definition || element === this.selected) return;
    if (this.original.get(element) === this.snapshot(element, definition)) {
      this.original.delete(element);
      return;
    }
    const frame = { outline: '2px dashed Highlight', outlineOffset: '-2px' };
    this.frames.set(element, element.animate([frame, frame], { duration: 1, fill: 'forwards' }));
  }

  // Nur die Fensterposition gehört zum Tab. Die Vorschau bleibt über die URL teilbar.
  private readonly positionKey = 'nte-element-styler.position';
  private position?: { x: number; y: number };
  private drag?: { id: number; dx: number; dy: number };
  private panelObserver?: ResizeObserver;

  // Bei gesperrtem Session Storage funktioniert das Verschieben weiterhin im Speicher.
  private readPosition() {
    try {
      const point = JSON.parse(sessionStorage.getItem(this.positionKey) ?? 'null');
      if (Number.isFinite(point?.x) && Number.isFinite(point?.y)) {
        this.position = { x: point.x, y: point.y };
      }
    } catch {
      // Ohne gültige Position gilt die Vorgabe oben rechts.
    }
  }

  // Bei größeren Formularen nur die Anzeige begrenzen, die Wunschposition erhalten.
  private fitPanel = () => {
    if (!this.position || !this.selected) return;
    const { width, height } = this.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    const x = Math.max(0, Math.min(this.position.x, clientWidth - width));
    const y = Math.max(0, Math.min(this.position.y, clientHeight - height));
    this.style.right = 'auto';
    this.style.left = x + 'px';
    this.style.top = y + 'px';
    return { x, y };
  };

  // Pointer Capture hält Maus, Stift oder Finger auch außerhalb des Griffs fest.
  private startDrag(event: PointerEvent) {
    if (this.drag || !event.isPrimary || event.button !== 0) return;
    const { left, top } = this.getBoundingClientRect();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.drag = { id: event.pointerId, dx: event.clientX - left, dy: event.clientY - top };
  }

  // Der Abstand zum Griff bleibt während der Bewegung konstant.
  private movePanel(event: PointerEvent) {
    if (this.drag?.id !== event.pointerId) return;
    this.position = { x: event.clientX - this.drag.dx, y: event.clientY - this.drag.dy };
    this.position = this.fitPanel();
  }

  // Erst beim Loslassen schreiben, auch wenn der Browser die Geste abbricht.
  private endDrag(event: PointerEvent) {
    if (this.drag?.id !== event.pointerId) return;
    this.drag = undefined;
    if (!this.position) return;
    try {
      sessionStorage.setItem(this.positionKey, JSON.stringify(this.position));
    } catch {
      // Die aktuelle Instanz behält die Position ohne Storage-Zugriff.
    }
  }

  // Vor Link-Navigation und Click-Handlern der Seite auswählen.
  override async connectedCallback() {
    super.connectedCallback();
    this.readPosition();
    window.addEventListener('resize', this.fitPanel);
    if (typeof ResizeObserver !== 'undefined') {
      this.panelObserver = new ResizeObserver(this.fitPanel);
      this.panelObserver.observe(this);
    }
    document.addEventListener('click', this.pick, true);
    document.addEventListener('keydown', this.onKeyDown);

    // Der Demo-Entry setzt den Loader nach dem Import, der das Element registriert.
    await this.updateComplete;
    if (!this.isConnected) return;
    if (!this.discover && window.elementStylerLoader) {
      const discover = await this.loadDiscovery(window.elementStylerLoader());
      this.discover ??= discover;
    }
    if (this.isConnected && this.discover) {
      this.url.restore((element, entry) => this.restoreElement(element, entry));
    }
  }

  // Nach dem Öffnen auch bei unveränderter Panelgröße die Position wiederherstellen.
  protected override updated(changed: Map<PropertyKey, unknown>) {
    super.updated(changed);
    if (changed.has('selected')) this.fitPanel();
  }

  // Alle Definitionen müssen vor der Wiederherstellung verfügbar sein.
  private async loadDiscovery(imports: StyleModules): Promise<DiscoverElement> {
    const loaders = Object.values(imports);
    const modules = await Promise.all(loaders.map(load => load()));
    return element => {
      for (const module of modules) {
        const definition = module.default(element);
        if (definition) return definition;
      }
      return undefined;
    };
  }

  // Beim Entfernen des Stylers auch den Rahmen im Dokument aufheben.
  override disconnectedCallback() {
    document.removeEventListener('click', this.pick, true);
    document.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.fitPanel);
    this.panelObserver?.disconnect();
    this.original.clear();
    this.url.disconnect();
    this.clearSelection();
    super.disconnectedCallback();
  }

  // Escape beendet die Auswahl ohne die bearbeiteten Werte zurückzusetzen.
  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') this.clearSelection();
  };

  // Die Animation hinterlässt keine Inline-Styles und folgt Layoutänderungen automatisch.
  private clearSelection() {
    this.drag = undefined;
    this.highlight?.cancel();
    this.highlight = undefined;
    for (const frame of this.frames.values()) frame.cancel();
    this.frames.clear();
    this.firstMatch = this.selected = undefined;
  }

  // Bei gleichem Einstieg zum nächsten Treffer aufsteigen, nach dem letzten neu beginnen.
  private pick = (event: MouseEvent) => {
    if (!this.discover || !event.getModifierState(this.modifierKey)) return;
    const path = event.composedPath();
    if (path.includes(this)) return;

    const matches = path.filter((node): node is HTMLElement =>
      node instanceof HTMLElement && !!this.discover?.(node));
    const first = matches[0];
    if (!first) {
      this.clearSelection();
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    const index = first === this.firstMatch && this.selected
      ? matches.indexOf(this.selected) + 1 : 0;
    this.clearSelection();
    const controls = this.renderRoot.querySelector('[part=controls]');
    if (controls) controls.scrollTop = 0;
    this.firstMatch = first;
    this.selected = matches[index] ?? first;
    for (const element of this.original.keys()) this.updateFrame(element);
    const frame = { outline: '3px solid Highlight', outlineOffset: '-3px' };
    this.highlight = this.selected.animate([frame, frame], { duration: 1, fill: 'forwards' });
  };

  // Die URL darf nur deklarierte Styles, Modifier und CSS-Variablen beeinflussen.
  private restoreElement(element: HTMLElement, entry: ElementOverride): boolean {
    const definition = this.discover?.(element);
    if (!definition) return false;
    this.rememberOriginal(element, definition);
    if (entry.style) {
      if (!definition.styles || !Object.hasOwn(definition.styles, entry.style)) return true;
      this.changeStyle(element, definition, entry.style);
    }

    const current = this.discover?.(element) ?? definition;
    const { modifiers } = this.options(element, current);
    for (const name of modifiers) {
      this.toggleModifier(element, current, modifiers, name, entry.modifiers.includes(name));
    }

    // Auch vor dem Style-Wechsel gesetzte Inline-Werte gehören zur Instanz.
    const restored = this.discover?.(element) ?? current;
    const styles: Readonly<Record<string, Options>> = restored.styles ?? {};
    for (const option of [restored, ...Object.values(styles)]) {
      for (const name of option.variables ?? []) {
        const value = entry.variables[name];
        if (typeof value !== 'string' || /[\\;{}"']|url\s*\(/i.test(value)) continue;
        element.style.setProperty(name, value);
      }
    }
    if (this.selected) this.updateFrame(element);
    return true;
  }

  // Abwählen der letzten Option stellt die Profilvorgabe wieder her.
  private toggleModifier(
    element: HTMLElement, definition: ElementStyles, allowed: readonly string[],
    name: string, enabled: boolean
  ) {
    if (enabled) {
      for (const group of definition.exclusiveModifiers ?? []) {
        if (group.includes(name)) {
          element.classList.remove(...group.filter(other => other !== name && allowed.includes(other)));
        }
      }
    }
    element.classList.toggle(name, enabled);
  }

  // Nur die aktive Auswahl speichern. Fehlende Modifier sind ausdrücklich abgewählt.
  private saveElement(element: HTMLElement, variable?: string) {
    const definition = this.discover?.(element);
    if (!definition) return;
    const { active, modifiers } = this.options(element, definition);
    const style = active && Object.hasOwn(definition.styles ?? {}, active) ? active : undefined;
    this.url.save(element, style, modifiers.filter(name => element.classList.contains(name)), variable);
  }

  // Nur Modifier entfernen, die beim Wechsel ihre Gültigkeit verlieren.
  private changeStyle(element: HTMLElement, definition: ElementStyles, value: string) {
    const classes = element.classList;
    const styles: Record<string, Options> = definition.styles ?? {};
    if (!Object.hasOwn(styles, value)) return;
    const previous = Object.entries(styles).flatMap(([name, options]) =>
      classes.contains(name) ? options?.modifiers ?? [] : []);
    classes.remove(...Array.from(classes).filter(name => name.startsWith('style-')));
    classes.add(value);
    const valid = this.options(element, this.discover?.(element) ?? definition);
    classes.remove(...previous.filter(name => !valid.modifiers.includes(name)));
    this.requestUpdate();
  }

  // Die aktuelle Klasse entscheidet über zusätzliche Eingabefelder.
  private options(element: HTMLElement, definition: ElementStyles) {
    const active = Array.from(element.classList).find(name => name.startsWith('style-'));
    const style = active ? definition.styles?.[active] : undefined;
    return {
      active,
      modifiers: [...new Set([...(definition.modifiers ?? []), ...(style?.modifiers ?? [])])],
      variables: [...new Set([...(definition.variables ?? []), ...(style?.variables ?? [])])],
    };
  }

  // Bevorzugt eine ID oder einen eindeutigen Style. Gleiche Geschwister nach Position trennen.
  private cssSelector(element: HTMLElement): string {
    if (element.id) return '#' + CSS.escape(element.id);
    const tag = CSS.escape(element.localName);
    const style = Array.from(element.classList).find(name => name.startsWith('style-'))
      ?? element.classList.item(0);
    const selector = style ? tag + '.' + CSS.escape(style) : tag;
    const root = element.getRootNode() as Document | ShadowRoot;
    if (root.querySelectorAll(selector).length === 1) return selector;

    // Nur so viele Eltern einbeziehen, wie für diese Instanz nötig sind.
    let path = '';
    for (let node: Element | null = element; node; node = node.parentElement) {
      if (node.id) return '#' + CSS.escape(node.id) + ' > ' + path;
      const { localName } = node;
      const name = CSS.escape(localName);
      const siblings = node.parentElement?.children ?? root.children;
      const peers = Array.from(siblings).filter(child => child.localName === localName);
      const position = peers.length > 1 ? ':nth-of-type(' + (peers.indexOf(node) + 1) + ')' : '';
      path = name + position + (path ? ' > ' + path : '');
      if (root.querySelectorAll(path).length === 1) return path;
    }
    return path;
  }

  // Nur explizite Inline-Werte der aktiven Optionen übernehmen, keine geerbten Defaults.
  private cssText(element: HTMLElement, variables: readonly string[]): string {
    const declarations: string[] = [];
    for (const name of variables) {
      const value = element.style.getPropertyValue(name).trim();
      if (!value) continue;
      const priority = element.style.getPropertyPriority(name) ? ' !important' : '';
      declarations.push('  ' + name + ': ' + value + priority + ';');
    }
    if (!declarations.length) return '';
    return [this.cssSelector(element) + ' {', ...declarations, '}'].join('\n');
  }

  // Die vollständige Klassenliste als HTML-Attribut kopierbar machen.
  private classAttribute(element: HTMLElement): string {
    const classes = Array.from(element.classList).join(' ')
      .replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    return 'class="' + classes + '"';
  }

  // Klick und Tastaturfokus markieren den gesamten Quelltext.
  private selectSource(event: Event) {
    (event.currentTarget as HTMLInputElement | HTMLTextAreaElement).select();
  }

  // Ein leeres Feld entfernt den Override. Der berechnete Wert bleibt als Hinweis sichtbar.
  private renderControls(element: HTMLElement, definition: ElementStyles) {
    const { active, modifiers, variables } = this.options(element, definition);
    const names = Object.keys(definition.styles ?? {});
    const computed = getComputedStyle(element);
    return html`
      <section part="panel">
        <header part="header">
          <div part="handle" title="Zum Verschieben ziehen"
            @pointerdown=${this.startDrag} @pointermove=${this.movePanel}
            @lostpointercapture=${this.endDrag}>
            <span>${definition.label}</span>
          </div>
          <button type="button" part="close" aria-label="Schließen"
            @click=${this.clearSelection}>×</button>
        </header>
        <div part="controls">
        ${names.length ? html`
          <label>Style
            <select part="style" @change=${(event: Event) => {
              this.rememberOriginal(element, definition);
              this.changeStyle(element, definition, (event.target as HTMLSelectElement).value);
              this.saveElement(element);
            }}>
              ${!active || !names.includes(active)
                ? html`<option disabled selected>${active ?? '–'}</option>` : nothing}
              ${names.map(name => html`<option ?selected=${name === active}>${name}</option>`)}
            </select>
          </label>` : nothing}
        ${modifiers.map(name => html`
          <label>
            <input part="modifier" type="checkbox" .checked=${live(element.classList.contains(name))}
              @change=${(event: Event) => {
                this.rememberOriginal(element, definition);
                this.toggleModifier(element, definition, modifiers, name, (event.target as HTMLInputElement).checked);
                this.saveElement(element);
                this.requestUpdate();
              }}>
            ${name}
          </label>`)}
        <input part="class-source" type="text" readonly aria-label="HTML-Klassen"
          .value=${this.classAttribute(element)}
          @focus=${this.selectSource} @click=${this.selectSource}>
        ${variables.map(name => html`
          <label>${name}
            <input part="variable" type="text" .value=${live(element.style.getPropertyValue(name))}
              list=${definition.suggestions?.[name]?.length ? 'values-' + name : nothing}
              placeholder=${computed.getPropertyValue(name).trim()}
              @input=${(event: Event) => {
                this.rememberOriginal(element, definition);
                const value = (event.target as HTMLInputElement).value.trim();
                if (value) element.style.setProperty(name, value);
                else element.style.removeProperty(name);
                this.saveElement(element, name);

                // Nur die Ausgabe aktualisieren, damit Leerzeichen und Cursor im Input bleiben.
                const output = this.renderRoot.querySelector<HTMLTextAreaElement>('[part=css-source]');
                if (output) output.value = this.cssText(element, variables);
              }}>
            ${definition.suggestions?.[name]?.length ? html`
              <datalist id=${'values-' + name}>
                ${definition.suggestions[name].map(value => html`<option value=${value}></option>`)}
              </datalist>` : nothing}
          </label>`)}
        <textarea part="css-source" readonly rows="5" spellcheck="false" aria-label="CSS"
          placeholder="Keine CSS-Variablen gesetzt"
          .value=${live(this.cssText(element, variables))}
          @focus=${this.selectSource} @click=${this.selectSource}></textarea>
        </div>
        <footer part="actions">
          <button type="button" part="reset" @click=${() => this.url.reset()}>
            Alle Elemente zurücksetzen
          </button>
        </footer>
      </section>
    `;
  }

  // Bei jeder Änderung auch zustandsabhängige Definitionen neu auswerten.
  override render() {
    super.render();
    const element = this.selected;
    const definition = element && this.discover?.(element);
    return html`
      ${element && definition ? this.renderControls(element, definition) : nothing}
      <slot NO-DEFAULT-SLOT></slot>
    `;
  }
}
