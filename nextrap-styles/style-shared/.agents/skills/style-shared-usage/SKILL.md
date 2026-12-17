---
name: style-shared-usage
description: Verwendung der Nextrap Content- und Section-Flow-Klassen.
---

# Style Shared Usage

`.content-flow` stapelt direkte Content-Kinder mit dem Text-Gap.
`.section-flow` steuert den Abstand zwischen sichtbaren Abschnitten.
Das Theme muss die Klassen explizit registrieren. Keine eigenen
Korrektur-Margins für den normalen Content-Rhythmus ergänzen.

```html
<div class="content-flow">
  <h2>Kontakt</h2>
  <p>Wähle einen Termin.</p>
</div>
```

Sass-Komposition: [style-shared-theming](../style-shared-theming/SKILL.md).
