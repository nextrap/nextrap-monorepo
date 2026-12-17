---
name: style-shared-theming
description: Theme-SCSS mit den öffentlichen Content-, Section- und Slot-Flow-Mixins von @nextrap/style-shared erstellen.
---

# Style Shared Theming

| Mixin | Zweck |
|---|---|
| `content-flow($gap)` | Vertikaler Stack mit Text-Gap |
| `section-flow($gap)` | Rhythmus sichtbarer Abschnitte |
| `slot-flow($part, $slot: null, $gap)` | Part und direkte Slot-Kinder stylen |
| `style-shared()` | `.content-flow` und `.section-flow` registrieren |

`index.scss` erzeugt kein CSS. Nur das Theme registriert die Klassen
über `style-shared()` oder den Default-Entrypoint, nicht beides.
Komponenten verwenden ausschließlich die benötigten Einzel-Mixins.

```scss
@use '@nextrap/style-shared' as flow;

.theme { @include flow.style-shared(); }
```

Klassen: [style-shared-usage](../style-shared-usage/SKILL.md).
