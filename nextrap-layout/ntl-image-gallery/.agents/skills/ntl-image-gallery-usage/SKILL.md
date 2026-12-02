---
name: ntl-image-gallery-usage
description: "@nextrap/ntl-image-gallery in Websites und Content-Pane-Markdown verwenden; Bildformate, Layouts und Modifier auswählen."
---

# NTL Image Gallery Usage

Responsive Gallery für `trunkjs/content-pane`. Direkte Bilder und
Markdown-Bildabsätze (ein oder mehrere Bilder) werden ohne DOM-Umbau
als einzelne Gallery-Items dargestellt.

```ts
import '@nextrap/ntl-image-gallery';
```

```markdown
## Impressionen
{: layout="ntl-image-gallery.with-lightbox.with-zoom"}

![Empfang](./empfang.jpg){: .landscape}

![Behandlungsraum](./behandlung.jpg){: .portrait}

![Wartebereich](./wartebereich.jpg){: style="--aspect-ratio: 4/3"}
```

| Klasse | Funktion |
|---|---|
| `style-default` | Automatisches Grid (Default) |
| `style-masonry` | Pinterest-artige Spalten |
| `style-bento` | Zwei Spalten, `.wide` spannt beide |
| `style-justified` | Gleiche Zeilenhöhe, variable Bildbreiten |
| `with-zoom` | Hover-Zoom |
| `with-motion` | Object-Position beim Hover |
| `with-grayscale` | Graustufen bis Hover/Fokus |
| `with-lightbox` | Lazy-Loading des Dialog-Plugins |
| `landscape` / `portrait` / `square` / `original` | Am Bild: 16:9 / 3:4 / 1:1 / Originalformat |

`--aspect-ratio` am Bild überschreibt das Format; Default: 4/3.
`--breakpoint: md` schaltet vom einspaltigen Layout auf Desktop.
`--gap`, `--min-image-width` (15rem) und `--row-height` (12rem)
werden über `section-style` gesetzt. Bento nutzt zwei Spalten.

Lightbox: Klick, Enter oder Leertaste öffnen; X, Escape oder freie
Dialogfläche schließen; Pfeiltasten und Buttons wechseln das Bild.
Die Klasse muss beim Initialisieren vorhanden sein. Keine Captions.

Masonry verwendet bei fehlendem Grid-Lanes-Support Multi-Column CSS
(Spaltenreihenfolge statt Zeilenreihenfolge). Die Lightbox folgt immer
der DOM-Reihenfolge. Bilder nicht mit Links oder Listen umschließen.

Das Theme muss die passenden Sass-Mixins einbinden.

Theme-Integration: [ntl-image-gallery-theming](../ntl-image-gallery-theming/SKILL.md).
