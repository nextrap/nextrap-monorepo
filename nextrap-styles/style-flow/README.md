# Content Flow mit @nextrap/style-flow

Der Container steuert den Abstand zwischen seinen direkten Kindern. So bleibt
der Abstand gleich, wenn auf eine Überschrift statt eines Absatzes eine Tabelle
folgt. Ein verschachtelter Container bestimmt seinen inneren Abstand selbst.

![Vier Blöcke mit drei Textabständen und zwei Abschnitte mit einem Abschnittsabstand](content-flow.svg)

## Zusammenspiel mit [Style Reset](../style-reset/README.md)

Der Dokument-Reset setzt Browserabstände zurück. Danach kann die Typografie
wieder Absatzabstände setzen. Flow neutralisiert diese nur an direkten Kindern
der gewählten Region. So bleibt der Abstand auch ohne Dokument-Reset stabil.
Im Shadow DOM lässt `resetStyle` den Slot per `display: contents` am Layout
teilnehmen. Den Abstand bestimmt der Part, die zugewiesenen Kinder bleiben
im Light DOM. Für den Default-Slot sind `null` und `''` gleichwertig.

## 1. Wie entstehen die Abstände?

Das Theme lädt die Klassen einmal. Für die Grafik setzen wir beide Tokens
explizit. Im Projekt liefert normalerweise das Theme die Werte aus Style Base.

```scss
@use '@nextrap/style-flow/default';

.sprechzeiten {
  --nt-spacing-text: 16px;
  --nt-spacing-section: 48px;
}
```

```html
<main class="sprechzeiten section-flow">
  <section class="content-flow">
    <h2>Sprechstunde</h2>
    <p>Wählen Sie einen Termin.</p>
    <table>
      <tbody>
        <tr><th scope="row">Montag</th><td>09:00 Uhr</td></tr>
        <tr><th scope="row">Dienstag</th><td>11:00 Uhr</td></tr>
      </tbody>
    </table>
    <button type="button">Termin buchen</button>
  </section>
  <section class="content-flow">
    <h2>Anfahrt</h2>
  </section>
</main>
```

| Container | Direkte Kinder | Ergebnis im Beispiel |
|---|---|---|
| Hauptbereich | Zwei Sections | 48 px vor der zweiten Section |
| Sprechstunde | Überschrift, Absatz, Tabelle, Button | 3 × 16 px = 48 px insgesamt |
| Tabelle | Tabellenkörper | Zeilenabstand bleibt Sache der Tabelle |
| Anfahrt | Eine Überschrift | Kein innerer Gap |

Der Text-Stack setzt `margin-block: 0` an direkten Kindern und nutzt
`display: flex`, `flex-direction: column` und `gap`. Dadurch addieren sich
normale Absatz-Margins und Gap nicht. Stärkere CSS-Regeln können den Reset
überschreiben. Der Button behält seine natürliche Breite. Innenabstände der
Blöcke, Zeilenhöhe und äußeres Padding sind unabhängig vom Gap.

## 2. Wie begrenze ich Flow auf einen Bereich?

Als Alternative zum Default-Import aus Beispiel 1 kann ein Theme die Mixins
direkt an eigene Selektoren binden. Hier ersetzt das SCSS die beiden
Flow-Klassen im Markup. Die Klasse `sprechzeiten` bleibt erhalten.

```scss
@use '@nextrap/style-flow' as flow;

.sprechzeiten {
  @include flow.section-flow(48px);

  > section {
    @include flow.content-flow(16px);
  }
}
```

Der reine Import erzeugt kein CSS. Wer die Klassen aus Beispiel 1 innerhalb
eines Themes benötigt, ruft dort einmal `@include flow.style-flow();` auf
und lässt den Default-Import weg.

`section-flow()` nutzt `display: flow-root` und setzt einen oberen logischen
Margin an nachfolgenden direkten Geschwistern. Das lässt gezielte Overlap-
Varianten zu. Der Default benötigt `--nt-spacing-section`. Für Text und Slots
gilt `var(--nt-spacing-text, 1rem)`.

## 3. Wie funktioniert ein Slot?

Dieses unabhängige Beispiel setzt eine Web Component mit den öffentlichen
Parts `main` und `aside` voraus. Der erste enthält den Default-Slot, der zweite
den benannten Slot `aside`. Der Slot muss die zugewiesenen Kinder am
Flex-Layout des Parts teilnehmen lassen.

```scss
@use '@nextrap/style-flow' as flow;

my-layout.style-default {
  @include flow.slot-flow(main, null, 16px);
  @include flow.slot-flow(aside, aside, 8px);
}
```

```html
<my-layout class="style-default">
  <h2>Sprechstunde</h2>
  <p>Montag bis Freitag</p>
  <h3 slot="aside">Telefon</h3>
  <p slot="aside">Rückruf vereinbaren</p>
</my-layout>
```

Der Hauptinhalt erhält einen Gap von 16 px, die Seitenspalte einen von 8 px.
Den Abstand **zwischen** den Spalten bestimmt das Layout. Der erste Parameter
bezeichnet den Part, der zweite den Slot. Die Namen dürfen abweichen.
`::part()` gestaltet den Container im Shadow DOM. Separate Selektoren am Host
setzen die Margins der passenden direkten Light-DOM-Kinder zurück. Das Layout
muss leere Part-Wrapper selbst ausblenden.

## 4. Wo ist Flow sinnvoll?

| Bereich | Empfehlung |
|---|---|
| Artikel, Card-Text, Formulargruppe | Text-Stack für eigenständige Blöcke |
| Unabhängige Seitenabschnitte | Section-Flow am gemeinsamen Parent |
| Spalten und Kartenraster | Layout-Gap, normalerweise `--nt-spacing-layout` |
| Navigation, Button-Gruppe, Toolbar | Eigenes horizontales Layout als ein Kind im Stack |
| Gemischter Inline-Text, Tabellenzeilen, Overlays | Bestehendes Layout beibehalten |

Die Klassen dürfen global verfügbar sein. Wende den Stack gezielt an.
Ein pauschaler Selector wie `section` würde auch Grid-Container in Flex-Spalten
verwandeln. Ein Wrapper mit zwei Buttons zählt als ein Block und kann intern
weiterhin eine horizontale Reihe bilden. Roher Text zwischen Elementen kann
in Flexbox ein eigenes anonymes Flex-Item erzeugen.

**Sichtbarkeit:** Beim Text-Stack nehmen Kinder mit `display: none` keinen Platz
ein. Beim Section-Flow ignoriert der Geschwisterselektor ausdrücklich
`[hidden]`, `.d-none`, `template`, `script`, `style`, `link` und `meta`. Er erkennt weder beliebige CSS-Ausblendungen noch
leere Wrapper. Ein per anderer Klasse ausgeblendetes erstes Kind kann deshalb
vor dem ersten sichtbaren Abschnitt einen unerwünschten Abstand verursachen.

## 5. Wie unterscheidet sich das von Tailwind und Bootstrap?

| System | Vertikaler Stack | Umgang mit Text-Margins |
|---|---|---|
| Tailwind CSS | `flex flex-col gap-4` | Preflight entfernt die Standard-Margins global. |
| Bootstrap 5.3 | `vstack gap-3` | Reboot lässt Überschriften und Absätzen einen unteren Margin. Dieser kann zum Gap hinzukommen. |
| Nextrap | `content-flow` | Nur direkte Kinder im Stack erhalten den Margin-Reset. Einzelne Buttons bleiben standardmäßig schmal. |

Die Beispiele zeigen dasselbe Layoutprinzip. Die Skalen und konkreten
Abstandswerte hängen vom Theme ab. Bei Bootstrap oder Tailwind mit bereits
eigenem Stack genügt eine Abstandsregel je Ebene. Vermeide zusätzliche
Margin-Utilities für denselben Abstand. Section-Flow behält den normalen
Blockfluss, damit Abschnitts-Overlaps weiterhin per Margin möglich sind.

Quellen: [Tailwind Preflight](https://tailwindcss.com/docs/preflight),
[Tailwind Gap](https://tailwindcss.com/docs/gap),
[Bootstrap Stacks](https://getbootstrap.com/docs/5.3/helpers/stacks/),
[Bootstrap Reboot](https://getbootstrap.com/docs/5.3/content/reboot/).
