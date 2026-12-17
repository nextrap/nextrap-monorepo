# Content Flow: Spacing Contract

## Responsibilities

| Level | Owner | Default |
| --- | --- | --- |
| Native text outside a flow | style-typography | Text margin; last child has no trailing margin |
| Content blocks inside a flow | Parent content region | `--nt-spacing-text` |
| Independent page sections | Page composition | `--nt-spacing-section` |
| Desktop columns / card grid | Layout component | `--nt-spacing-layout` |
| Stacked mobile columns | Layout component | `--nt-spacing-text` |
| Controls, grids, card internals, special designs | Component or explicit variant | Functional gap or intentional override |

A block never adds an extra margin to the next block just because of its element type. Layout and typography are separate. No top/bottom correction classes are needed in normal content. Explicit utilities remain available for intentional exceptions, not routine composition.

## Public Sass API

```scss
@use '@nextrap/style-shared' as flow;

.page { @include flow.section-flow(); }
.article-content { @include flow.content-flow(); }

my-layout.style-default {
  @include flow.slot-flow(main); // default slot
  @include flow.slot-flow(aside, aside); // named slot
}
```

- `content-flow($gap: var(--nt-spacing-text, 1rem))` creates a vertical flex stack. Direct child block margins are zero; buttons retain natural width. Nested containers own their own rhythm. Do not apply it to a navigation row or a grid.
- `section-flow($gap: var(--nt-spacing-section))` uses normal block flow and gives subsequent visible direct children a leading section margin. This permits explicit overlap designs. The first section has no leading margin. Hidden children do not participate in spacing.
- `slot-flow($part, $slot: null, $gap: var(--nt-spacing-text, 1rem))` styles the public Shadow DOM part and matching direct Light DOM slot children separately. Never use a descendant selector after `::part()` to target the assigned content. The slot name may differ from the part name. Pass null for the default slot.
- `.content-flow` and `.section-flow` are registered by `style-shared()` or `@nextrap/style-shared/default`. The theme materializes them once. No CSS is emitted by the Sass API entry point itself; components use only individual mixins.

## Components

NTL 2col, columns, card-row, card-grid, hero and image-gallery use the content flow inside their content regions, not inside functional grids. NTL form uses a vertical content flow, including grouped input shortcuts. NTE card, accordion, consent-blocker, dialog and offcanvas use the same flow in their text-bearing slots. NTE slider provides `slide-content-flow()` for the consumer's slide variant. Individual fields, navigation, icon controls, tables, grids and overlays retain their functional layout. Generic application panels (tabs, SPA content, footer) can opt into `.content-flow` on their content wrapper without forcing their entire layout into a vertical stack.

2col and card-row: `$gap-mobile` overrides the stacked gap independently; an explicitly chosen `$gap` is retained unless a mobile override is supplied. `$content-gap` controls the text rhythm independently. Card-row also has `$region-gap` for header / grid / footer. Card-grid has a new public `default-style()`. An explicitly chosen component variant may override its gap, including zero. 

## Content example

```html
<section class="content-flow">
  <h2>Contact</h2>
  <p>Choose an appointment.</p>
  <table class="table"><tbody><tr><td>Monday</td><td>09:00</td></tr></tbody></table>
  <button class="btn btn-primary">Book</button>
</section>
````

The parent creates three equal gaps, with no trailing margin after the button. A heading and a paragraph are spaced by the same gap as a table or action in this flow. For a nested stack, put the class on the nested wrapper. For inline, horizontal or grid arrangements use an explicit functional layout instead.

## Review checklist

- Compare desktop and mobile stacks with real headings, paragraphs, tables, forms and buttons.
- Confirm empty slots and hidden children add no gap; verify reverse and bleed variants.
- Check that buttons remain naturally sized, and that intentional overlaps and overlays still work.
- Do not use manual margin fixes to compensate for component defaults.
