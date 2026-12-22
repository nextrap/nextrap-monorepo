# Inline Edit für `nte-input`

| Datum | Benutzername | Kurzbeschreibung |
|---|---|---|
| 2026-12-22 | dermatthes | §§ 1–6: Proposal angelegt |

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

```html
<nte-input inline-edit type="text" name="altText" label="Alt-Text"
           value="Segelboot im Hafen" maxlength="255" placeholder="Kein Alt-Text"
           class="style-default is-compact"></nte-input>
```

```rnc
# Ausschnitt für den optionalen Modus
inlineEditField = element nte-input {
  attribute inline-edit { "" | "inline-edit" },  # Boolean, Default aus
  attribute type { "text" | "textarea" }?,
  attribute label { text },
  attribute name { text }?,
  attribute value { text }?,
  attribute placeholder { text }?,
  attribute edit-label { text }?,    # Ändern
  attribute save-label { text }?,    # Speichern
  attribute cancel-label { text }?,  # Abbrechen
  empty
}
```

`inlineEdit` reflektiert das Boolean-Attribut. Andere Typen ignorieren den Modus.
Bestehende Attribute und Slots wie `description` bleiben erhalten. Keine neuen Slots,
Packages oder Abhängigkeiten vom Backend. `value` enthält immer den bestätigten Wert.

## § 4 Bedienung und Darstellung

| Aktion | Ergebnis |
|---|---|
| Lesen | Label, vollständiger Wert als Text und sichtbarer Button „Ändern“. Bei leerem Wert erscheint der Placeholder oder „—“. |
| Ändern | Vollständigen Wert in den Entwurf kopieren, natives Feld fokussieren, „Speichern“ und „Abbrechen“ anzeigen. |
| Speichern oder Enter im Textfeld | Dieselbe lokale Bestätigung ausführen. Enter während IME-Komposition ignorieren. In der Textarea fügt Enter einen Zeilenumbruch ein. |
| Tab oder Blur | Editor offen lassen. Kein Speichern. |
| Escape oder Abbrechen | Entwurf verwerfen. Nach Abbruch oder Erfolg Fokus zurück auf „Ändern“. |
| `readonly` oder `disabled` | Nur Text. Ein deaktiviertes Feld bleibt aus den Formulardaten ausgeschlossen. |

Alle Aktionen verwenden native Buttons mit `type="button"` und feldbezogenem
zugänglichem Namen, z. B. „Alt-Text ändern“. Enter für die lokale Bestätigung
abfangen, damit ein äußeres Formular nicht absendet. Kein verschachteltes Formular.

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

- Langer Alt-Text bleibt trotz Ellipse vollständig editierbar. Leeren speichert
  den leeren String. Escape, Blur und ungültige Eingaben erzeugen keinen Request.
- Während des Tippens liefern `FormData` und `tj-form.value` den alten Wert.
  Enter und Klick zusammen starten maximal einen Request. Bei Fehler bleibt
  der Text korrigierbar. Ein erfolgreicher Retry aktualisiert das Formular einmal.
- Ohne `inline-edit` bleiben die bisherigen Events erhalten. Beide Styles
  (`style-default`, `style-carbon`) mit und ohne `with-hoverlabel` in Hell und
  Dunkel prüfen. Kein Wechsel der Feldhöhe durch Theme-Overrides.
- Offen für das Review bleibt, ob die drei Buttontexte über die vorgeschlagenen
  Attribute oder eine gemeinsame Übersetzungsfunktion geliefert werden sollen.
