---
name: nte-share-btn-usage
description: Auswahl, Markup und API von nte-share-btn für den nativen Teilen-Dialog.
---

# Inhalte teilen

```ts
import '@nextrap/nte-share-btn';
```

```html
<nte-share-btn url="/jobs" title="Karriere" text="Für dich">Stelle teilen</nte-share-btn>
```

Für den nativen Dialog verwenden. Für eine fest vorgegebene App einen
passenden Link wählen. Ohne Web Share ist das Element verborgen.
HTTPS oder localhost und direkte Benutzeraktion erforderlich.

- `url` relativ zum Origin oder absolut, sonst aktuelle URL.
- `title` ersetzt den Seitentitel, `text` ersetzt „Schau mal, ist das nicht etwas für dich?“.
- Text und Icons im Default-Slot ersetzen „Teilen“. Keine interaktiven Kinder.
- Keine eigenen Events oder zusätzlichen JS-Properties.

[Theming](../nte-share-btn-theming/SKILL.md)
