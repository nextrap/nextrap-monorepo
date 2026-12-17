# nte-theme-switcher

Unabhängige CSS-Klassengruppen umschalten; Dropdowns unten links.

```bash
npm install @nextrap/nte-theme-switcher
```

## API

```rnc
start = element nte-theme-switcher {
  # CSS-Selector des ersten passenden Elements; Default: body
  attribute target { text }?,

  # Legacy: Einzelgruppe ohne Präfixbereinigung; nur ohne data-Gruppen
  attribute themes { class-list }?,

  # data-<gruppe>: je nicht leerer Klassenliste ein Dropdown
  attribute data-variant { class-list }?,
  attribute data-color { class-list }?,
  attribute data-font { class-list }?,

  # Weitere data-Gruppen und globale HTML-Attribute
  # RNC kann Attributnamen nicht nach Präfix filtern.
  attribute * - (target | themes | data-variant | data-color | data-font) { text }*,
  empty
}

# Vollständige CSS-Klassennamen, getrennt durch Leerzeichen oder Kommas
class-list = text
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

Das Theme definiert die Klassen; das Target muss beim Verbinden existieren.
Gruppen dürfen sich nicht überschneiden.

| Aktion | Target-Klassen der Gruppe |
|---|---|
| Start ohne gültigen Session-Override | Unverändert; vorhandene Klasse anzeigen, auch unbekannte Präfixklasse. |
| Auswahl / Session-Restore | Konfigurierte Klassen und alle `<gruppe>-`-Klassen durch die Auswahl ersetzen. |
| `- Inaktiv -` | Klassen vor dem ersten Override wiederherstellen; Session-Eintrag löschen. |
| Switcher entfernen | Unverändert. |

Andere Gruppen bleiben unverändert. `sessionStorage` speichert Auswahl und
Ausgangsklassen je Target-Selector und Gruppe über Reloads hinweg, nicht in der
URL. Ohne Override verändert `- Inaktiv -` keine Klassen.

Beispiel: `variant-default color-blue font-sans` → Auswahl `color-green` →
`variant-default color-green font-sans` → `- Inaktiv -` für Color →
`variant-default color-blue font-sans`.

## Styling

| Shadow Part | Element |
|---|---|
| `switcher` | Container |
| `label` | Gruppenlabel |
| `select` | Dropdown |

## Element-Styler

Ein `DiscoverElement` kann die aktive Auswahl um Vorschläge und gegenseitig
ausschließende Modifier ergänzen. Die Variablen und Klassen müssen zusätzlich
in `variables` bzw. `modifiers` der Auswahl stehen.

```ts
import type { DiscoverElement } from '@nextrap/nte-theme-switcher';

const row: DiscoverElement = element => element.matches('ntl-card-row') ? {
  label: 'Kartenreihe',
  variables: ['--card-image-aspect-ratio'],
  suggestions: { '--card-image-aspect-ratio': ['1 / 1', '4 / 3', '3 / 2', '16 / 9'] },
} : undefined;

export default row;
```

Freie CSS-Werte bleiben möglich. Eine leere Eingabe entfernt den Override.
`exclusiveModifiers: [['reverse', 'reverse-desktop', 'reverse-mobile']]`
beschränkt die Richtung auf maximal eine aktive Klasse. Abwählen übernimmt
die Vorgabe des Themes. Dieselbe Regel gilt beim Laden der Vorschau-URL.
