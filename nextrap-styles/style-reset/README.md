# @nextrap/style-reset

Der Reset vereinheitlicht Browser-Vorgaben. Das Theme legt die Typografie
fest. [Style Flow](../style-flow/README.md) bestimmt die Abstände zwischen
Geschwistern in ausgewählten Inhaltsbereichen.

## Dokument und Light DOM

Das Theme lädt den Reset einmal vor Typografie und Flow, zum Beispiel so:

```scss
@use '@nextrap/style-reset' as reset;

@layer reset {
  @include reset.reset();
}
```

Alternativ erzeugt `@use '@nextrap/style-reset/default';` das CSS direkt.
Der reine Paketimport per Sass erzeugt kein CSS. Im Dokument setzt der Reset
`box-sizing: border-box`, Außen- und Innenabstände auf null und lässt
Formularfelder Schrift und Farbe erben. Zusätzlich regelt er die Größe und
Schriftglättung von html/body, Medienbreiten, Links, Icons und Tabellen.
Das Theme gestaltet Flächen und Rahmen von Formularfeldern und Dialogen.
Der Reset entfernt keine Fokusumrisse.

## Komponenten und Shadow DOM

```ts
import { resetStyle } from '@nextrap/style-reset';
import { LitElement, unsafeCSS } from 'lit';
import style from './card.scss?inline';

class Card extends LitElement {
  static override styles = [unsafeCSS(resetStyle), unsafeCSS(style)];
}
```

Nur das Reset-Paket kompiliert `shadow.scss?inline` zum CSS-String.
Alle Komponenten importieren denselben Export als externen Peer.
So kann ein App-Bundle mit einer aufgelösten Paketversion den String teilen.
Jeder Shadow Root wendet ihn separat an. Der Import injiziert kein Dokument-CSS.

| Bereich | Wirkung im Shadow Root |
| --- | --- |
| Interne Elemente und Pseudoelemente | Border-Box, Margin und Padding null. Dialoge und Popovers behalten ihre nativen Abstände. |
| Input, Button, Textarea, Select | Schrift und Farbe erben. Rahmen, Hintergrund und Fokus bleiben erhalten. |
| Slot | `display: contents` lässt zugewiesene Kinder am Layout des Wrappers teilnehmen. |
| Host und zugewiesene Inhalte | Der Shadow-Reset selektiert sie nicht. Die äußere Gestaltung bleibt beim Theme. |

Der Layer `nt-reset` lässt Komponentenregeln außerhalb von Layern Vorrang.
Ein Part mit zwei Absätzen und 16 px Gap erzeugt genau einen Abstand,
wenn `slot-flow()` die Absatz-Margins am Host neutralisiert. Das konkrete
[Slot-Beispiel](../style-flow/README.md#3-wie-funktioniert-ein-slot) zeigt beide Ebenen.
