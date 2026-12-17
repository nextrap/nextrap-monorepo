---
name: ntl-image-gallery-theming
description: Theme-SCSS für @nextrap/ntl-image-gallery entwickeln; Sass-Mixins, Parts, Bildformat- und Responsive-Variablen.
---

# NTL Image Gallery Theming

Das Theme materialisiert jeweils eine vollständige Style-Variante und
optionale Feature-Mixins. Der TypeScript-Entrypoint erzeugt keine
Light-DOM-Styles.

```scss
@use '@nextrap/ntl-image-gallery' as gallery;

ntl-image-gallery {
  &.style-default { @include gallery.default-style(); }
  &.style-masonry { @include gallery.masonry-style(); }
  &.style-bento { @include gallery.bento-style(); }
  &.style-justified { @include gallery.justified-style(); }
  &.with-zoom { @include gallery.with-zoom(); }
  &.with-motion { @include gallery.with-motion(); }
  &.with-grayscale { @include gallery.with-grayscale(); }
  &.with-lightbox { @include gallery.with-lightbox(); }
}
```

Parts: `header`, `gallery`, `lightbox`, `lightbox-image`,
`lightbox-close`, `lightbox-prev`, `lightbox-next`.

| Variable | Default |
|---|---|
| `--breakpoint` | md |
| `--gap` | `--nt-spacing-layout`, 1rem |
| `--min-image-width` | 15rem |
| `--aspect-ratio` | 4/3 (pro Bild überschreibbar) |
| `--row-height` | 12rem (Justified) |
| `--nt-border-radius` | 0 |

Mobile bleibt einspaltig. `.is-mobile` erzwingt Mobile, `.is-desktop`
Desktop; ohne Override entscheidet der reflektierte Mode. Keine eigenen
Viewport-Queries für Layout-Breakpoints. Hover-Bewegung respektiert
`prefers-reduced-motion`.

Bilder werden über direkte IMG-Kinder und IMG in direkten P-Kindern
gestylt; P bleibt im DOM und wird für das Layout per `display: contents`
aufgelöst. Die Lightbox hat eigene native Dialog-Geometrie im Shadow DOM.

Markup: [ntl-image-gallery-usage](../ntl-image-gallery-usage/SKILL.md).
