# Content Flow in Nextrap

[Funktionsweise, Grafik und Beispiele für Content, Sections und Slots](../nextrap-styles/style-flow/README.md)

## Responsibilities

| Level | Owner | Default |
| --- | --- | --- |
| Native text outside a flow | style-typography | Text margin; last child has no trailing margin |
| Content blocks inside a flow | Parent content region | `--nt-spacing-text` |
| Independent page sections | Page composition | `--nt-spacing-section` |
| Desktop columns / card grid | Layout component | `--nt-spacing-layout` |
| Stacked mobile columns | Layout component | `--nt-spacing-text` |
| Controls, grids, card internals, special designs | Component or explicit variant | Functional gap or intentional override |

## Components

NTL 2col, columns, card-row, card-grid, hero and image-gallery use the content flow inside their content regions, not inside functional grids. NTL form uses a vertical content flow, including grouped input shortcuts. NTE card, accordion, consent-blocker, dialog and offcanvas use the same flow in their text-bearing slots. NTE slider provides `slide-content-flow()` for the consumer's slide variant. Individual fields, navigation, icon controls, tables, grids and overlays retain their functional layout. Generic application panels (tabs, SPA content, footer) can opt into `.content-flow` on their content wrapper without forcing their entire layout into a vertical stack.

2col and card-row: `$gap-mobile` overrides the stacked gap independently; an explicitly chosen `$gap` is retained unless a mobile override is supplied. `$content-gap` controls the text rhythm independently. Card-row also has `$region-gap` for header / grid / footer. Card-grid has a new public `default-style()`. An explicitly chosen component variant may override its gap, including zero.

## Review checklist

- Compare desktop and mobile stacks with real headings, paragraphs, tables, forms and buttons.
- Confirm empty slots and hidden children add no gap; verify reverse and bleed variants.
- Check that buttons remain naturally sized, and that intentional overlaps and overlays still work.
- Do not use manual margin fixes to compensate for component defaults.
