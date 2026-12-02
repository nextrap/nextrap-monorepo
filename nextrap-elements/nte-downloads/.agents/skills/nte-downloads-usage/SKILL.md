---
name: nte-downloads-usage
description: "@nextrap/nte-downloads, nte-download und nte-downloads in HTML und Content-Pane-Markdown für Downloadlinks, Listen und Vorschauen verwenden."
---

# NTE Downloads Usage

Importiere das Package für beide Elemente:

```ts
import '@nextrap/nte-downloads';
```

## Einzelner Download

```markdown
[Anamnesebogen](./anamnesebogen.pdf){: data-size="240 KB"}
{: layout="nte-download"}
```

## Mehrere Downloads

```markdown
[Anamnesebogen](./anamnesebogen.pdf)
[Patientenaufnahme](./aufnahme.pdf)
{: layout="nte-downloads"}
```

Die Layout-Angabe steht am Absatz, nicht am Heading. Es entsteht keine
eigene Section; beide Elemente sind auch in bestehenden Layouts nutzbar.
`nte-downloads` erzeugt pro Link ein `nte-download` mit `style-parent`.
Bereits vorhandene `nte-download`-Elemente bleiben unverändert.

## Vorschau

```markdown
[![Titelseite der Praxisbroschüre](./broschuere.webp) Unsere Praxis](./broschuere.pdf){: data-size="1,2 MB"}
{: layout="nte-download.style-preview"}
```

| Link-Attribut | Wirkung |
|---|---|
| `href` | Dateiziel; Extension bestimmt Typ und Icon |
| `data-size` | Fertig formatierte Größe, optional |
| `data-type` | Typ-Override, z. B. PDF, optional |
| `data-description` | Kurzbeschreibung, optional |
| `download`, `target` | Native Link-Semantik; bleiben erhalten |

Dateityp-Erkennung ignoriert Query, Fragment und Groß-/Kleinschreibung.
Unbekannte Extensions erhalten das generische Datei-Icon. Ein vorhandenes
Bild ersetzt das Icon; ohne Linktext dient Alt-Text oder Dateiname als Titel.
Die Komponente rendert keine PDF-Seiten und lädt keine Dateimetadaten nach.

| Gruppe | Einzel-Download |
|---|---|
| Default | Default |
| `style-cards` | `style-card` |
| `style-preview` | `style-preview` |
| `style-featured` | `style-featured` |

`--aspect-ratio` (Default 210/297) ist pro Gruppe, Link oder Bild
konfigurierbar. `--object-fit` (contain) und `--object-position` (center)
steuern die Einpassung.

HTML: `nte-download` enthält genau einen `a[href]`, `nte-downloads`
mehrere `a[href]` oder `nte-download`-Kinder. Reine Link-Absätze und
Downloadlisten werden beim ersten Update verarbeitet. Bei dynamischem
Austausch der Links die Komponente neu erstellen.

[Theming](../nte-downloads-theming/SKILL.md) · [Demos](../../../demo/01-basic.md)
