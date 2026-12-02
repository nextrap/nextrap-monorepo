# nte-theme-switcher

Lit Web Component zum Kombinieren von CSS-Klassengruppen auf einem Target.

## Installation

```bash
npm install @nextrap/nte-theme-switcher
```

## Usage

```ts
import '@nextrap/nte-theme-switcher';
```

```html
<nte-theme-switcher
  data-variant="variant-default variant-modern"
  data-color="color-blue color-green"
  data-font="font-sans font-serif"
></nte-theme-switcher>
```

- Jedes nicht leere `data-<gruppe>` erzeugt ein Dropdown. Werte sind
  vollständige, durch Leerzeichen oder Kommas getrennte CSS-Klassen.
- `target` ist ein CSS-Selector, standardmäßig `body`.
- Ohne gültigen Session-Wert bleibt das Target unverändert. Eine vorhandene
  Klassenoption bzw. unbekannte Klasse mit Gruppenpräfix wird angezeigt.
- Auswahl bzw. Session-Restore entfernt alle konfigurierten Klassen und
  alle Klassen mit `<gruppe>-`-Präfix dieser Gruppe. Andere Gruppen bleiben
  unverändert. Default entfernt die Gruppe, ohne eine Klasse zu setzen.
- `sessionStorage` speichert pro Target und Gruppe; kein URL-Parameter.
- Legacy: `themes="light dark"` erzeugt ohne data-Gruppen ein einzelnes
  Dropdown; entfernt nur die explizit konfigurierten Klassen.
- Die CSS-Klassen müssen vom konsumierenden Theme definiert sein.

Das Entfernen des Switchers aus dem DOM ändert die Target-Klassen nicht.
Öffentliche Shadow Parts: `switcher`, `label`, `select`.
