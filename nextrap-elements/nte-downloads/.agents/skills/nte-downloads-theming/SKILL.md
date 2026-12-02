---
name: nte-downloads-theming
description: "Theme-SCSS für @nextrap/nte-downloads, nte-download und nte-downloads entwickeln; Parts, Mixins und Style-Varianten."
---

# NTE Downloads Theming

[Usage](../nte-downloads-usage/SKILL.md)

| Gruppe | Einzel-Download |
|---|---|
| `default-style()` | `download-default-style()` |
| `cards-style()` | `download-card-style()` |
| `preview-style()` | `download-preview-style()` |
| `featured-style()` | `download-featured-style()` |

```scss
@use '@nextrap/nte-downloads' as downloads;

nte-downloads.style-default {
  @include downloads.default-style();
}

nte-downloads.style-preview {
  @include downloads.preview-style();
}

nte-download.style-default {
  @include downloads.download-default-style();
}
```

Gruppen-Mixins stylen direkte `nte-download.style-parent`-Kinder.
Explizite Einzel-Styles bleiben unabhängig. Beide Elemente besitzen
`::part(wrapper)`. Innerhalb des nativen Links `.download-link`:

| Klasse | Inhalt |
|---|---|
| `.download-media` | Dateityp-Icon oder Bild |
| `.download-body` | Titel, Beschreibung, Metadaten |
| `.download-title` | Linktext |
| `.download-description` | Optionale Beschreibung |
| `.download-meta` | Typ und Größe |
| `.download-action` | Download-Icon |

`data-download-kind` am Link: pdf, document, spreadsheet, presentation,
image, archive, audio, video, text oder file. Die Icons nutzen `nte-icon`;
Farbe und Größe werden im Theme gesetzt.

| CSS-Variable | Default |
|---|---|
| `--breakpoint` | md |
| `--gap` | `var(--nt-space-3, 1rem)` (Cards, Preview, Featured) |
| `--min-card-width` | 15rem |
| `--aspect-ratio` | 210/297 |
| `--thumbnail-width` | 5rem |
| `--object-fit` | contain |
| `--object-position` | center |

Default: bündige Liste ohne Gap, einfache Trennlinien, nur äußere Rundungen.
Mobile: einspaltige Gruppe, Featured-Vorschau oberhalb des Textes.
Desktop: Cards/Preview mit automatischer Spaltenanzahl.
Keine Section-Abstände setzen; sie gehören zum umgebenden Layout.
