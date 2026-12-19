# @nextrap/nte-share-btn

Öffnet per Klick, Eingabe- oder Leertaste den Web-Share-Dialog des Geräts.
Die Anwendung bestimmt das Aussehen über Klassen am Host.

```ts
import '@nextrap/nte-share-btn';
```

```html
<nte-share-btn></nte-share-btn>
<nte-share-btn class="btn btn-primary"
  url="/karriere.html#stellen"
  title="MFA (w/m/d) in Musterstadt"
  text="Wäre das etwas für dich?">Stelle teilen</nte-share-btn>
```

| Eingabe | Standard |
| --- | --- |
| Default-Slot für Text oder Icon | Teilen |
| `url` | Aktuelle URL inklusive Query und Fragment |
| `title` | Aktueller Seitentitel |
| `text` | Schau mal, ist das nicht etwas für dich? |

Relative Ziele beginnen am aktuellen Origin inklusive Port. Absolute URLs
bleiben extern. Ein eigener Slot-Inhalt ändert nur die Beschriftung.
Bei einem reinen Icon einen zugänglichen Namen per `aria-label` setzen.

Web Share benötigt einen sicheren Kontext und eine Benutzeraktion.
Das Gerät bietet die verfügbaren Apps an. Ohne API bleibt der Button sichtbar.
Beim Klick öffnet `mailto:` einen E-Mail-Entwurf mit dem Titel als Betreff.
Der Nachrichtentext enthält den Teilen-Text, gefolgt von einer Leerzeile und
dem Link. Ein Mail-Handler muss eingerichtet sein.
Abbrechen beendet den nativen Dialog ohne Fehlermeldung. Für vertrauliche
Seiten eine öffentliche Ziel-URL ohne persönliche Parameter angeben.

[Beispiele](demo/01-share.md) · [Web Share API](https://developer.mozilla.org/docs/Web/API/Navigator/share)
