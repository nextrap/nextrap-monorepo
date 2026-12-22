# Inline Edit für `nte-input`

| Datum | Benutzername | Kurzbeschreibung |
|---|---|---|
| 2026-12-22 | dermatthes | §§ 1–6: Proposal angelegt |
| 2026-12-22 | dermatthes | §§ 3–4, § 6: Slots für Leerwert und Aktion sowie Info-Icon ergänzt |

## § 1 Ziel

Wer einen Alt-Text ändern will, soll zunächst den gespeicherten Text lesen und erst
nach „Ändern“ ein Eingabefeld sehen. Heute muss die Anwendung dafür Ansicht, Entwurf,
Formular und Schutz vor doppeltem Speichern selbst koordinieren. Mit `inline-edit`
übernimmt `nte-input` diesen Ablauf. Die Anwendung behält Berechtigungen und API-Aufruf.

## § 2 Vorbilder und Entscheidung

| Vorbild | Übernahme |
|---|---|
| [Atlassian Inline Edit](https://atlassian.design/patterns/inline-edit/) | Lese- und Bearbeitungsansicht wechseln am selben Ort. |
| [Chakra UI Editable](https://chakra-ui.com/docs/components/editable) | Aktivierung und Bestätigung getrennt behandeln. Enter kann unabhängig von Blur bestätigen. |

Ein Wrapper wie bei Atlassian könnte beliebige Controls aufnehmen. Für Text und
Textarea müsste er aber die Formularwerte des inneren Felds abschirmen.
Der Host von `nte-input` verwaltet bereits Validierung und `ElementInternals`.
Dort lässt sich der bestätigte Wert auch bei ausgeblendetem Editor bereitstellen.
Die vorhandenen Plugins bleiben für die nativen Controls zuständig.

## § 3 Öffentliche API

Beispiel für einen fehlenden Alt-Text mit eigenen Slot-Inhalten. [geändert]

```html
<nte-input inline-edit type="text" name="altText" label="Alt-Text"
           maxlength="255" placeholder="Bildinhalt beschreiben"
           class="style-default is-compact">
  <span slot="empty">Kein Alt-Text</span>
  <span slot="edit">Hinzufügen</span>
  <span slot="description">Beschreibe kurz, was auf dem Bild zu sehen ist.</span>
</nte-input>
```

API-Ausschnitt mit `span` als Beispiel für Slot-Inhalte. [geändert]

```rnc
# Ausschnitt für den optionalen Modus
inlineEditField = element nte-input {
  attribute inline-edit { "" | "inline-edit" },  # Boolean, Default aus
  attribute type { "text" | "textarea" }?,
  attribute label { text },
  attribute name { text }?,
  attribute value { text }?,
  attribute placeholder { text }?,
  attribute save-label { text }?,    # Speichern
  attribute cancel-label { text }?,  # Abbrechen
  (element span { attribute slot { "empty" }, text }? &
   element span { attribute slot { "edit" }, text }? &
   element span { attribute slot { "description" }, text }?)
}
```

`inlineEdit` reflektiert das Boolean-Attribut. Andere Typen ignorieren den Modus.
Bestehende Slots bleiben erhalten. Keine neuen Packages oder Backend-Abhängigkeiten.
`value` enthält immer den bestätigten Wert. [geändert]

| Slot | Default | Verhalten |
|---|---|---|
| `empty` | Nicht gesetzt | Ersetzt bei `null`, `undefined` oder `""` den Text in der Vorschau. [neu] |
| `edit` | Ändern | Liefert den Inhalt des nativen Edit-Buttons, auch bei leerem Wert. [neu] |
| `description` | Kein Info-Icon | Zeigt in beiden Ansichten den vorhandenen Info-Button am Label. Hover oder Klick öffnet das native Popover. [neu] |

Der Slot `edit` nimmt Text oder nicht interaktives Markup auf. Der Button bleibt
Teil der Komponente. Für „Hinzufügen“ bei leerem Wert und „Ändern“ nach dem
Speichern kann die Anwendung den Slot abhängig vom bestätigten Wert setzen. [neu]

`empty` und `edit` sind unabhängig. Beim Bearbeiten eines fehlenden Werts startet
das Feld mit `""`. Nur im Editor greift `placeholder`. Weder Hilfstext noch
Slot-Inhalt gelangen in `value` oder Formulardaten. Abbrechen oder unverändertes
Bestätigen erhält ein ursprüngliches `null`. [neu]

## § 4 Bedienung und Darstellung

| Aktion | Ergebnis |
|---|---|
| Lesen | Label, Wert oder `empty` und daneben der Button mit `edit`. [geändert] |
| Edit-Button | Vollständigen Wert in den Entwurf kopieren, natives Feld fokussieren, „Speichern“ und „Abbrechen“ anzeigen. [geändert] |
| Speichern oder Enter im Textfeld | Dieselbe lokale Bestätigung ausführen. Enter während IME-Komposition ignorieren. In der Textarea fügt Enter einen Zeilenumbruch ein. |
| Tab oder Blur | Editor offen lassen. Kein Speichern. |
| Escape oder Abbrechen | Entwurf verwerfen. Nach Abbruch oder Erfolg Fokus zurück auf den Edit-Button. [geändert] |
| `readonly` oder `disabled` | Vorschau ohne Edit-Button. Die Beschreibung bleibt zugänglich. Deaktivierte Felder fehlen in den Formulardaten. [geändert] |

Alle Aktionen verwenden native Buttons mit `type="button"` und feldbezogenem
zugänglichem Namen, der den sichtbaren Buttontext enthält, z. B. „Hinzufügen – Alt-Text“. Enter für die lokale Bestätigung
abfangen, damit ein äußeres Formular nicht absendet. Kein verschachteltes Formular. [geändert]

Der Info-Button öffnet ausschließlich die Beschreibung. Seine Bedienung startet
keinen Edit und lässt einen offenen Entwurf unverändert. [neu]

Standardmäßig bricht Text um. Die Anwendung kann nur die Vorschau kürzen.
Im flexiblen Layout darf der Text schrumpfen, die Aktionen bleiben erreichbar
und können in schmalen Sidebars umbrechen. Keine eigenen Breakpoints.

```css
.sidebar nte-input[inline-edit]::part(preview) {
  min-inline-size: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
```

Weitere Parts sind `edit`, `save` und `cancel`. Das Theme bestimmt Farben,
Abstände und Geometrie. Der Modus ergänzt nur das funktionale Layout.

## § 5 Bestätigung, Events und Persistenz

1. Im Inline-Modus schreiben die Text-Plugins in einen privaten Entwurf.
   Den Capture-Handler `onInput` und die Weiterleitung in `onShadowChange`
   entsprechend verzweigen. Interne Eingaben dürfen keine bubble-basierten
   Formular-Updates auslösen. `#syncFormValue()` liest den bestätigten Host-Wert,
   auch wenn `DefaultTextPlugin.getValue()` gerade das native Feld ausliest.
2. Beim Bestätigen den Entwurf mit den bestehenden Constraints prüfen.
   Bei Fehler bleibt der Fokus im Feld. Ein unveränderter Wert schließt ohne Event.
3. Bei Änderung genau ein lokales `CustomEvent("update")` am Feld auslösen
   (`bubbles: false`, `composed: false`). `detail` enthält `value` als Vorschlag,
   `previousValue` und `waitUntil(promise)`. Ohne registriertes Promise sofort
   übernehmen. Ein Listener kann während des Dispatch den Speichervorgang anmelden.
4. Bis zum Abschluss weitere Bestätigungen und Änderungen sperren. Bei Ablehnung
   bleiben Entwurf und Editor erhalten, der alte Formularwert gilt weiter.
   Die Anwendung meldet den Fehler. Bei Erfolg zuerst `value` und Formularwert
   synchronisieren, dann genau ein `change` mit `bubbles: true, composed: true`
   auslösen. Kein zusätzliches `input`. Beim Wechsel des Datensatzes die Instanz
   per ID neu erzeugen, damit späte Antworten kein anderes Feld verändern.

Beispiel für einen direkten Listener im Lit-Template einer Anwendung mit
`saveAltText(value): Promise<void>`. Die Anwendung meldet Fehler und reicht
die Ablehnung an das Feld weiter.

```ts
@update=${(event: CustomEvent) => {
  const { value, waitUntil } = event.detail;
  waitUntil(saveAltText(value));
}}
```

Für lokale Übernahme reicht ein `change`-Listener oder ein umgebendes
[`tj-form`](https://github.com/trunkjs/trunkjs-monorepo/tree/main/packages/form).
Das Formular verarbeitet das eine `change` und sendet sein eigenes `update`
mit dem aktualisierten Objekt. Den API-Aufruf nur an einer Stelle registrieren.
Das Feld-Event ist eine Nextrap-Erweiterung. Ein natives
[`change`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/change_event)
kann bei Textfeldern schon beim Fokusverlust eintreten.

## § 6 Abnahme und offene Frage

- Bei `null` ohne Slots erscheinen „Nicht gesetzt“ und „Ändern“. Das Beispiel aus
  § 3 zeigt „Kein Alt-Text“ und „Hinzufügen“. Nach erfolgreicher Eingabe ersetzt
  der neue Wert nur die leere Vorschau. [neu]
- Mit `description` ist in beiden Ansichten genau ein Info-Icon per Maus und
  Tastatur bedienbar. Ohne Inhalt entfällt es. [neu]
- Langer Alt-Text bleibt trotz Ellipse vollständig editierbar. Leeren speichert
  den leeren String. Escape, Blur und ungültige Eingaben erzeugen keinen Request.
- Während des Tippens liefern `FormData` und `tj-form.value` den alten Wert.
  Enter und Klick zusammen starten maximal einen Request. Bei Fehler bleibt
  der Text korrigierbar. Ein erfolgreicher Retry aktualisiert das Formular einmal.
- Ohne `inline-edit` bleiben die bisherigen Events erhalten. Beide Styles
  (`style-default`, `style-carbon`) mit und ohne `with-hoverlabel` in Hell und
  Dunkel prüfen. Kein Wechsel der Feldhöhe durch Theme-Overrides.
- Offen bleibt, ob auch „Speichern“ und „Abbrechen“ über Slots statt über
  `save-label` und `cancel-label` anpassbar sein sollen. [geändert]
