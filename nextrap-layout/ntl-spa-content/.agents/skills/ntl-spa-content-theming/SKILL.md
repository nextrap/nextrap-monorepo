---
name: ntl-spa-content-theming
description: "Theme-SCSS für @nextrap/ntl-spa-content erstellen oder ändern: default-style(), öffentliche Parts und Sidebar-Breiten. Nicht für allgemeine Markup- oder API-Fragen."
---

# SPA Content gestalten

Nutze diese API für das Theme des Workspaces. Für Import, Slots und direkte
HTML-Einbindung lies den [Usage-Skill](../ntl-spa-content-usage/SKILL.md).

## Einbindung

```scss
@use '@nextrap/ntl-spa-content' as spa;

// Die Anwendung stellt die --nt-* Tokens einmal auf Theme-Ebene bereit.
ntl-spa-content.style-default {
  @include spa.default-style();
  --sidebar-left-width: 15rem;
  --sidebar-right-width: 18rem;

  // Optional entfällt der vertikale Inhaltsabstand; X-Abstände liefert ausschließlich der Container.
  &::part(content) {
    padding-block: 0;
  }
}
```

`index.scss` exportiert ausschließlich `default-style()` und erzeugt beim
Import kein CSS. Das Mixin materialisiert Farben, Flächen, Trennlinien,
Innenabstände und Fokusmarkierungen am aufrufenden Selektor. Es verwendet
`--nt-text`, `--nt-surface`, `--nt-surface-raised`, `--nt-border`, `--nt-primary`,
`--nt-font-family` sowie `--nt-space-2/3/4` aus dem Anwendungstheme. Beide Sidebars
nutzen `--nt-surface-raised`: im hellen Theme weiß, einschließlich ihrer festen
Header. Die Fläche passt sich weiterhin dem gewählten Farbschema an.

## Horizontale Abstände

Die Parts `header`, `content` und `footer` haben ausdrücklich kein X-Padding.
Ihre eingesetzten Elemente oder Inhaltswrapper müssen immer `container` oder
`container-fluid` verwenden. Diese Klassen steuern Breite und horizontale
Abstände; Themes dürfen dort kein zusätzliches horizontales Padding setzen.
Vertikale Layoutabstände und das vorhandene Sidebar-Padding bleiben erhalten.

## Öffentliche Oberfläche

| Part | Verantwortung |
|---|---|
| `main` | Gesamte mittlere Spalte einschließlich Header und Footer. |
| `header`, `footer` | Sticky Header und normal mitfließender Footer in der Mitte. |
| `content` | Default-Slot im Dokumentfluss, ohne eigenen Scrollport. |
| `sidebar-left`, `sidebar-right` | Ganze Sidebar über die verfügbare sichtbare Höhe. |
| `sidebar-left-header`, `sidebar-right-header` | Mit ihrer Sidebar scrollende Leisten. |
| `sidebar-left-content`, `sidebar-right-content` | Sidebar-Inhalte ohne zusätzliche Scrollports. |

| CSS-Variable | Default | Bedeutung |
|---|---|---|
| `--sidebar-left-width` | `16rem` | Gewünschte Breite links. |
| `--sidebar-right-width` | `18rem` | Gewünschte Breite rechts. |
| `--sidebar-left-min-width`, `--sidebar-right-min-width` | `8rem` | Untere Ziehgrenze. |
| `--sidebar-left-max-width`, `--sidebar-right-max-width` | `35%` | Maximale Breite je Seite. |
| `--content-min-width` | `30%` | Reservierte Mitte bei aktivem Trenner. |

Die Mitte hat bei Platzmangel Vorrang vor den Ziehgrenzen. Die Parts
`sidebar-left-resizer` und `sidebar-right-resizer` sind nur bei `resizable`
am jeweiligen Slot-Inhalt sichtbar. Gestalte ihre Linie per Hintergrund,
damit die Grifffläche erhalten bleibt. Bei gestapelten Spalten den Trenner
per `display: none` ausblenden und die Sidebar auf `flex: none` setzen.

## Inspector

Bei `inspector` definiert das Default-Mixin für beide Seiten je eine Startbreite von
24rem, eine Untergrenze von 18rem und eine Obergrenze von 45%. Die Mitte
reserviert 20rem. `--breakpoint: lg` steuert über den TrunkJS BreakPointMixin
den Wechsel zur gestapelten Ansicht. Die Leiste bleibt über alle Spalten
sticky. Der Trenner endet an ihrer Unterkante.

## Layout-Vertrag

Der Host wächst mit dem Hauptinhalt im Dokumentfluss. Ausschließlich dessen
Header und beide Sidebars sind sticky am oberen Viewport-Rand. Die Sidebars
haben volle Fensterhöhe (`100dvh`, Fallback `100vh`); überlanger Inhalt scrollt
innerhalb der ganzen Sidebar. Der mittlere Inhalt hat keinen eigenen Scrollport,
der Footer folgt ihm im Dokumentfluss. View-Timelines sind nicht mehr nötig.

Erhalte die Flex-Verteilung, Mindestgrößen, Sticky-Zuordnung und Behandlung leerer
Slots. Vermeide Overflow an Vorfahren, der den Dokument-Viewport als Sticky-Bezug
ersetzt. Lass natives Scroll-Chaining in den Sidebars zu. Die Header-Fläche des
Default-Mixins muss deckend bleiben, damit vorbeiscrollender Inhalt nicht
hindurchscheint. Vertikale Abstände gehören an die Parts; horizontale Abstände
von Header, Hauptinhalt und Footer ausschließlich an deren Container.

Gestalte Farben, Rahmen und Abstände ausschließlich über Parts und die äußere
Sass-Schicht. Erfinde für einzelne Breiten keine neue `style-*` Variante und
setze pro Instanz genau eine solche Klasse. Das Package definiert keine
zusätzlichen Modifier-Klassen.
