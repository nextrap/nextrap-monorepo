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
    [part=panel] {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: .5rem;
      width: min(22rem, 100vw - 2rem);
      max-height: 65vh;
      overflow: auto;
      box-sizing: border-box;
      padding: .75rem;
      background: Canvas;
      color: CanvasText;
      font: .875rem system-ui;
    }
    header, label { display: flex; align-items: center; gap: .5rem; }
    header { justify-content: space-between; }
    input[type=text], select { min-width: 0; flex: 1; }
    [readonly] { box-sizing: border-box; width: 100%; font: .8125rem monospace; }
    textarea { resize: vertical; white-space: pre; overflow: auto; }
  `];

  @property({ attribute: false }) discover?: DiscoverElement;
  @property({ attribute: 'modifier-key' }) modifierKey: SelectionKey = 'Control';
  @state() private selected?: HTMLElement;
  private readonly url = new ElementStyleUrl();
  private firstMatch?: HTMLElement;
  private highlight?: Animation;

  // Vor Link-Navigation und Click-Handlern der Seite auswählen.
  override async connectedCallback() {
    super.connectedCallback();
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
    this.highlight?.cancel();
    this.highlight = undefined;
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
    this.firstMatch = first;
    this.selected = matches[index] ?? first;
    const frame = { outline: '3px solid Highlight', outlineOffset: '-3px' };
    this.highlight = this.selected.animate([frame, frame], { duration: 1, fill: 'forwards' });
  };

  // Die URL darf nur deklarierte Styles, Modifier und CSS-Variablen beeinflussen.
  private restoreElement(element: HTMLElement, entry: ElementOverride): boolean {
    const definition = this.discover?.(element);
    if (!definition) return false;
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
        <header>${definition.label}
          <button type="button" aria-label="Schließen" @click=${this.clearSelection}>×</button>
        </header>
        ${names.length ? html`
          <label>Style
            <select part="style" @change=${(event: Event) => {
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
        <button type="button" part="reset" @click=${() => this.url.reset()}>
          Alle Elemente zurücksetzen
        </button>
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
