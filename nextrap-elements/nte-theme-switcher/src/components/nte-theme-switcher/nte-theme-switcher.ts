import { resetStyle } from '@nextrap/style-reset';
import { html, LitElement, nothing, unsafeCSS } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import style from './nte-theme-switcher.scss?inline';

import type { DiscoverElement, SelectionKey } from '../nte-element-styler/nte-element-styler';

// Der Package-Entry exportiert die Komponente und ihren Provider-Vertrag gemeinsam.
export * from '../nte-element-styler/nte-element-styler';

interface ThemeGroup {
  name: string;
  prefix: string;
  options: string[];
  active: string;
  initialClasses: string[] | null;
}

/** Speichert den Override und seinen unveränderten Ausgangszustand atomar. */
interface ThemeSelection {
  value: string;
  initialClasses: string[];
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

  /** Ohne Provider bleiben Profilwahl und normale Seitenklicks unverändert. */
  @property({ attribute: false }) discover?: DiscoverElement;
  @property({ attribute: 'modifier-key' }) modifierKey: SelectionKey = 'Control';

  @state()
  private _groups: ThemeGroup[] = [];

  /** Initialisiert die Controls, ohne nicht gespeicherte Target-Klassen zu verändern. */
  override connectedCallback() {
    super.connectedCallback();
    const target = document.querySelector(this.target);
    this._groups = this._readGroups().map((group) => {
      const classes = this._readGroupClasses(group, target);
      const stored = this._readSelection(group, classes);
      if (stored) {
        this._applyGroup(group, [stored.value]);
        return { ...group, active: stored.value, initialClasses: stored.initialClasses };
      }
      const active = group.options.find((option) => classes.includes(option))
        ?? classes[0] ?? '';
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
        initialClasses: null,
      }))
      .filter((group) => group.options.length > 0);
    if (groups.length > 0) return groups;
    const options = this._parseOptions(this.themes);
    return options.length > 0 ? [{ name: 'theme', prefix: '', options, active: '', initialClasses: null }] : [];
  }

  /** Akzeptiert Leerzeichen und Kommas als Trennzeichen. */
  private _parseOptions(value: string): string[] {
    return [...new Set(value.split(/[\s,]+/).filter(Boolean))];
  }

  /** Trennt Session-Werte nach Target und Gruppe, auch bei mehreren Switchern. */
  private _storageKey(group: ThemeGroup): string {
    return 'nte-theme-switcher:' + this.target + ':' + group.name;
  }

  /** Dieselbe Gruppenzuordnung gilt für Auswahl, Snapshot und Wiederherstellung. */
  private _belongsToGroup(group: ThemeGroup, name: string): boolean {
    return group.options.includes(name) || (group.prefix !== '' && name.startsWith(group.prefix));
  }

  /** Erfasst alle vorhandenen Gruppenklassen, auch unbekannte Präfixe und mehrere Klassen. */
  private _readGroupClasses(group: ThemeGroup, target: Element | null): string[] {
    return Array.from(target?.classList ?? []).filter((name) => this._belongsToGroup(group, name));
  }

  /** Stellt nur gültige Overrides wieder her; ältere Einzelwerte verwenden den aktuellen DOM-Default. */
  private _readSelection(group: ThemeGroup, classes: string[]): ThemeSelection | null {
    const key = this._storageKey(group);
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    if (group.options.includes(raw)) {
      const selection = { value: raw, initialClasses: classes };
      sessionStorage.setItem(key, JSON.stringify(selection));
      return selection;
    }
    try {
      const stored: unknown = JSON.parse(raw);
      if (stored && typeof stored === 'object'
        && 'value' in stored && typeof stored.value === 'string'
        && group.options.includes(stored.value)
        && 'initialClasses' in stored && Array.isArray(stored.initialClasses)
        && stored.initialClasses.every((name) =>
          typeof name === 'string' && name.length > 0 && !/\s/.test(name)
          && this._belongsToGroup(group, name))) {
        return { value: stored.value, initialClasses: stored.initialClasses };
      }
    } catch {
      // Ein ungültiger Session-Eintrag darf die DOM-Defaults nicht verändern.
    }
    return null;
  }

  /** Ersetzt ausschließlich die Klassen der betreffenden Gruppe. */
  private _applyGroup(group: ThemeGroup, values: string[]) {
    const target = document.querySelector(this.target);
    if (!target) return;
    target.classList.remove(...this._readGroupClasses(group, target));
    target.classList.add(...values);
  }

  /** Speichert den Ausgangszustand vor dem ersten Override; Inaktiv stellt ihn wieder her. */
  private _onGroupChange(group: ThemeGroup, event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (value !== '' && !group.options.includes(value)) return;
    const key = this._storageKey(group);
    let initialClasses = group.initialClasses;
    if (value === '') {
      if (initialClasses !== null) this._applyGroup(group, initialClasses);
      sessionStorage.removeItem(key);
      initialClasses = null;
    } else {
      initialClasses ??= this._readGroupClasses(group, document.querySelector(this.target));
      sessionStorage.setItem(key, JSON.stringify({ value, initialClasses }));
      this._applyGroup(group, [value]);
    }
    this._groups = this._groups.map((item) =>
      item.name === group.name ? { ...item, active: value, initialClasses } : item);
  }

  /** Zeigt vorhandene unbekannte Klassen an, bis eine konfigurierte Option gewählt wird. */
  override render() {
    super.render();
    const styler = this.discover ? html`
      <nte-element-styler .discover=${this.discover} .modifierKey=${this.modifierKey}
        exportparts="panel,style,modifier,variable"></nte-element-styler>
    ` : nothing;
    if (this._groups.length === 0) return styler;
    return html`
      ${styler}
      <div class="switcher" part="switcher">
        ${this._groups.map((group) => html`
          <span class="label" part="label">${group.name}:</span>
          <select part="select" aria-label="${group.name}"
            @change=${(event: Event) => this._onGroupChange(group, event)}>
            <option value="" ?selected=${group.active === ''}>- Inaktiv -</option>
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
