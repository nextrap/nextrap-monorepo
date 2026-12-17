---
name: style-flow-theming
description: Theme-SCSS mit den öffentlichen Content-, Section- und Slot-Flow-Mixins von @nextrap/style-flow erstellen.
---

# Style Shared Theming

| Mixin | Zweck |
|---|---|
| `content-flow($gap)` | Vertikaler Stack mit Text-Gap |
| `section-flow($gap)` | Rhythmus sichtbarer Abschnitte |
| `slot-flow($part, $slot: null, $gap)` | Part und direkte Slot-Kinder stylen |
| `style-flow()` | `.content-flow` und `.section-flow` registrieren |

`index.scss` erzeugt kein CSS. Nur das Theme registriert die Klassen
über `style-flow()` oder den Default-Entrypoint, nicht beides.
Komponenten verwenden ausschließlich die benötigten Einzel-Mixins.

```scss
@use '@nextrap/style-flow' as flow;

.theme { @include flow.style-flow(); }
```

Klassen: [style-flow-usage](../style-flow-usage/SKILL.md).
