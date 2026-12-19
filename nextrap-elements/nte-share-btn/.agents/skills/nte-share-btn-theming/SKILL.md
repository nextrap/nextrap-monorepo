---
name: nte-share-btn-theming
description: Gestaltung von nte-share-btn im Theme über Host-Klassen und Fokus.
---

# Darstellung

```html
<nte-share-btn class="btn btn-primary">Stelle teilen</nte-share-btn>
```

Der Host ist die Aktion. Button-Klassen aus dem Theme direkt dort setzen.
Keine eigenen Styles, Parts, Breakpoints oder CSS-Variablen. Sichtbaren
Tastaturfokus erhalten, `hidden` respektieren. Dekorative Icons im
Default-Slot mit `aria-hidden="true"` ausblenden. Bei reinem Icon
`aria-label` am Host angeben.

[Verwendung](../nte-share-btn-usage/SKILL.md)
