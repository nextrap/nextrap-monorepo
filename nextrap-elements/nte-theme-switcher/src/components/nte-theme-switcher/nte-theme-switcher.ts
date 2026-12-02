import { resetStyle } from '@nextrap/style-reset';
import { html, LitElement, nothing, unsafeCSS } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import style from './nte-theme-switcher.scss?inline';

interface ThemeGroup {
  name: string;
  prefix: string;
  options: string[];
  active: string;
}

/** Kombiniert unabhängige CSS-Klassengruppen auf einem gemeinsamen Target. */
@customElement('nte-theme-switcher')
export class NteThemeSwitcherElement extends LitElement {
  static override styles = [unsafeCSS(style), unsafeCSS(resetStyle)];

  /** Bisherige Einzelgruppen-API ohne automatische Präfixbereinigung. */
  @property({ type: String })
  public themes = '';

  /** CSS-Selector des gemeinsamen Klassenträgers. */
  @property({ type: String, reflect: true })
  public target = 'body';

  @state()
  private _groups: ThemeGroup[] = [];

  /** Initialisiert die Controls, ohne nicht gespeicherte Target-Klassen zu verändern. */
  override connectedCallback() {
    super.connectedCallback();
    const target = document.querySelector(this.target);
    this._groups = this._readGroups().map((group) => {
      const stored = sessionStorage.getItem(this._storageKey(group));
      if (stored !== null && (stored === '' || group.options.includes(stored))) {
        this._applyGroup(group, stored);
        return { ...group, active: stored };
      }
      const active = group.options.find((option) => target?.classList.contains(option))
        ?? Array.from(target?.classList ?? []).find((name) =>
          group.prefix !== '' && name.startsWith(group.prefix))
        ?? '';
      return { ...group, active };
    });
  }

  /** Jeder nicht leere data-*-Wert definiert eine eigene Gruppe mit vollständigen Klassennamen. */
  private _readGroups(): ThemeGroup[] {
    const groups = this.getAttributeNames()
      .filter((name) => name.startsWith('data-') && name.length > 5)
      .map((attribute) => ({
        name: attribute.slice(5),
        prefix: attribute.slice(5) + '-',
        options: this._parseOptions(this.getAttribute(attribute) ?? ''),
        active: '',
      }))
      .filter((group) => group.options.length > 0);
    if (groups.length > 0) return groups;
    const options = this._parseOptions(this.themes);
    return options.length > 0 ? [{ name: 'theme', prefix: '', options, active: '' }] : [];
  }

  /** Akzeptiert Leerzeichen und Kommas als Trennzeichen. */
  private _parseOptions(value: string): string[] {
    return [...new Set(value.split(/[\s,]+/).filter(Boolean))];
  }

  /** Trennt Session-Werte nach Target und Gruppe, auch bei mehreren Switchern. */
  private _storageKey(group: ThemeGroup): string {
    return 'nte-theme-switcher:' + this.target + ':' + group.name;
  }

  /** Entfernt ausschließlich Klassen der betreffenden Gruppe, inklusive unbekannter Präfixe. */
  private _applyGroup(group: ThemeGroup, value: string) {
    const target = document.querySelector(this.target);
    if (!target) return;
    const classes = Array.from(target.classList).filter((name) =>
      group.options.includes(name) || (group.prefix !== '' && name.startsWith(group.prefix)));
    target.classList.remove(...classes);
    if (value) target.classList.add(value);
  }

  /** Eine Benutzerauswahl ersetzt nur ihre eigene Gruppe und bleibt in der Tab-Session erhalten. */
  private _onGroupChange(group: ThemeGroup, event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (value !== '' && !group.options.includes(value)) return;
    this._applyGroup(group, value);
    sessionStorage.setItem(this._storageKey(group), value);
    this._groups = this._groups.map((item) =>
      item.name === group.name ? { ...item, active: value } : item);
  }

  /** Zeigt vorhandene unbekannte Klassen an, bis eine konfigurierte Option gewählt wird. */
  override render() {
    super.render();
    if (this._groups.length === 0) return nothing;
    return html`
      <div class="switcher" part="switcher">
        ${this._groups.map((group) => html`
          <span class="label" part="label">${group.name}:</span>
          <select part="select" aria-label="${group.name}"
            @change=${(event: Event) => this._onGroupChange(group, event)}>
            <option value="" ?selected=${group.active === ''}>Default</option>
            ${group.active && !group.options.includes(group.active)
              ? html`<option value="${group.active}" selected disabled>${group.active}</option>`
              : nothing}
            ${group.options.map((option) => html`
              <option value="${option}" ?selected=${option === group.active}>${option}</option>
            `)}
          </select>
        `)}
      </div>
      <slot NO-DEFAULT-SLOT></slot>
    `;
  }
}
