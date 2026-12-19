# Proposal: NTE Multi-Pane

| Datum | Benutzername | Kurzbeschreibung |
|---|---|---|
| 2026-12-19 | dermatthes | §§ 1–9: Proposal angelegt |

## § 1 Ziel

Mehrseitige Formularabläufe und andere schrittweise UI-Abläufe deklarativ aus
einzelnen Panes aufbauen. Navigation, Verfügbarkeit, Fortschritt, Validierung
und Reload müssen auch bei bedingten Schritten konsistent bleiben. Die
Anwendung gestaltet ihre Navigation selbst; keine fest eingebaute Tab-Leiste.

## § 2 Package und Verantwortlichkeiten

Neues Package `@nextrap/nte-multi-pane` unter
`nextrap-elements/nte-multi-pane/` mit zwei Custom Elements.

| Element | Verantwortung |
|---|---|
| `nte-multi-pane` | Pane-Auswahl, Verfügbarkeit, Navigation, History und Fortschritt |
| `nte-pane` | Inhalt eines benannten Schrittes |

| Integration | Verantwortung |
|---|---|
| `@trunkjs/bindings` | Bedingte Verfügbarkeit mittels `x-show`, `x-hide`, `x-if` |
| `@trunkjs/form` | Formwerte, Validierung einzelner Bereiche und optionale Persistierung |
| `nte-progress` / `nte-stepper` | Optionale Darstellung des Fortschritts |
| Content Pane / ThemeJS2 | Markdown-Komposition und Gestaltung |

Multi-Pane muss auch ohne Formular und ohne Bindings nutzbar sein. Keine
eingebaute Expression-Auswertung und kein eigener Validator. Vor einer
Implementierung vorhandene Panel-Verwaltung aus `nte-tabs` sowie bestehende
TrunkJS-Lifecycle-APIs auf Wiederverwendung prüfen; keine Änderung der
bestehenden Tab-API voraussetzen. Lose Integration über Properties und Events
begründet keine Pflichtabhängigkeit.

## § 3 Markup und öffentliche API

Direkte `nte-pane`-Kinder mit eindeutigen, stabilen Namen werden in DOM-Reihenfolge
verwaltet. Content kommt über die Default-Slots; eigene Navigationsbuttons
dürfen innerhalb eines Pane oder außerhalb der Panes, aber innerhalb der
Multi-Pane liegen. Verschachtelte Multi-Panes bleiben voneinander isoliert.

| Attribut | Wirkung |
|---|---|
| `value` | Name des aktiven Pane; initial erstes verfügbares Pane |
| `next-selector` | CSS-Selector für Weiter-Controls |
| `back-selector` | CSS-Selector für Zurück-Controls |
| `auto-next-selector` | Optionaler Selector für Controls, deren abgeschlossene Änderung weiterschaltet |
| `transition` | Optionaler Übergang zwischen Panes |
| `browser-history` | `yes/no`, Default `no`; optionale Browser-Navigation |
| `persist` | `yes/no`, Default `no`; Navigation in Session Storage speichern |
| `storage-key` | Stabiler, instanzspezifischer Schlüssel für Persistierung |

`nte-pane` besitzt ein eindeutiges `name`-Attribut und optional ein `label`
für externe Fortschrittsanzeigen. `hidden` bedeutet extern nicht verfügbar,
nicht bloß nicht aktiv.

Beispiel für Content Pane (Text-Block-Pre-Parser aktiviert):

```markdown
---
{: layout="1;tj-form"}

---
{: layout="1.5;nte-multi-pane[value='insurance'][next-selector='.next'][back-selector='.back']"}

## Versicherung
{: layout="nte-pane[name='insurance']"}

#[nte-input type="select" name="insurance" label="Versicherung" data-options="public;private" required]
#[button.next type="button" > Weiter]

## Tarif
{: layout="nte-pane[name='tarif']" section-x-show="field('insurance') === 'private'"}

#[nte-input name="tarif" label="Tarif" required]
#[button.back type="button" > Zurück]
#[button.next type="button" > Weiter]

## Kontaktdaten
{: layout="nte-pane[name='contact']"}

#[nte-input name="name" label="Name" required]
#[button.back type="button" > Zurück]
#[button type="submit" > Absenden]
```

| Property / Methode | Vertrag |
|---|---|
| `value` | Aktueller Pane-Name |
| `activeIndex` | Zero-based Index in den verfügbaren Panes; -1 ohne aktives Pane |
| `currentStep` | One-based Schritt; 0 ohne aktives Pane |
| `stepCount` | Anzahl aktuell verfügbarer Panes |
| `progress` | Position in Prozent; 0 ohne Panes |
| `isFirst`, `isLast` | Randzustände der verfügbaren Sequenz |
| `canGoBack`, `canGoNext` | Navigation unter Berücksichtigung der History und Verfügbarkeit |
| `next()`, `back()`, `goTo(name)` | Programmatische Navigation nach denselben Regeln wie Controls |
| `reset()` | Navigationszustand und eigene Persistierung zurücksetzen |

| Event | Vertrag |
|---|---|
| `beforechange` | Abbrechbarer Wechsel; aktueller und gewünschter Pane-Name, Richtung und Grund |
| `change` | Erfolgreicher Wechsel; neuer Pane-Name und aktualisierter Zustand |
| `progresschange` | Verfügbarkeit oder Fortschritt geändert, auch ohne aktiven Wechsel |

Events müssen für externe Integrationen nutzbar sein. Eine programmatische
Navigation darf die vereinbarte Vorwärtsvalidierung nicht unbemerkt umgehen.

## § 4 Sichtbarkeit, Fortschritt und Navigation

- Genau ein verfügbares Pane ist aktiv; ohne verfügbare Panes bleibt kein Pane aktiv.
- Inaktive, aber verfügbare Panes bleiben gemountet; lokale Eingaben bleiben erhalten.
- Verfügbarkeit (externes `hidden`, ggf. aus Bindings) und Aktivität (interner
  Pane-Zustand) getrennt halten. Multi-Pane darf `hidden` nicht überschreiben,
  wenn Bindings oder der Anwender es gesetzt haben. Inaktive Panes über ihren
  eigenen Aktivzustand aus Darstellung und Fokusreihenfolge ausschließen.
- `x-show` und `x-hide` wechseln die Verfügbarkeit; beide erlauben spätere
  Wiederaktivierung mit erhaltenen Eingaben. `x-if` auf einem umschließenden
  Template erzeugt oder entfernt Panes tatsächlich.
- Dynamische DOM- und Verfügbarkeitsänderungen erkennen. Das aktive Pane nach
  Möglichkeit anhand seines Namens erhalten. Fällt es weg, nächstes verfügbares
  Pane wählen, sonst vorheriges; diesen automatischen Wechsel melden.
- Weiter folgt der aktuell verfügbaren DOM-Reihenfolge. Zurück folgt der
  tatsächlich besuchten History (siehe § 6). Nicht verfügbare Panes überspringen.
- Alle passenden Weiter-/Zurück-Controls an Grenzzuständen automatisch
  deaktivieren, ohne vom Anwender gesetzte Disabled-Zustände aufzuheben.
- Navigation per Klick oder optionalem Auto-Next auf abgeschlossene
  Auswahländerungen (`change`), nicht bei jedem Tastendruck. Keine doppelten
  Wechsel bei mehrfachen Events. Form-Submit nicht durch Navigation auslösen.
- Fortschritt: `currentStep / stepCount * 100`, ohne verfügbare Schritte 0.
  Prozent beschreibt die Position im derzeitigen Ablauf, nicht die erfolgreiche
  Einreichung. Eine Änderung der verfügbaren Schritte berechnet alle Werte und
  die Button-Zustände neu. Externe Progress-/Stepper-Anzeigen können die
  Properties und Events verwenden; keine fest eingebaute Anzeige.

## § 5 Formularvalidierung

`tj-form` umschließt den gesamten Ablauf. Vor jedem Vorwärtswechsel einschließlich
Auto-Next und programmatischer Navigation wird der aktuell aktive Formularbereich
validiert. Fehlende Required-Werte, ungültige Formate und Wertebereiche blockieren
den Wechsel; Fehler werden vom Formular angezeigt. Rückwärts ohne Validierung.

Die vorhandene Form-Validierungslogik muss einen DOM-Bereich akzeptieren können
(z. B. das aktive Pane). Öffentliche Form-API prüfen und falls erforderlich
in einem eigenen TrunkJS-PR erweitern. Multi-Pane verwendet einen Adapter oder
abbrechbaren Navigations-Guard statt eigenem Feldtypwissen.

Bedingt nicht verfügbare Panes und Felder bleiben von Validierung und Übermittlung
ausgeschlossen. Verfügbare, lediglich inaktive Panes behalten ihre Daten und
werden beim abschließenden Submit validiert. Der Form-Adapter muss diese
beiden Sichtbarkeitsursachen unterscheiden; bloße DOM-Sichtbarkeit genügt nicht.
Bei Abschlussfehlern in einem anderen verfügbaren Pane dorthin wechseln und
das erste ungültige Feld fokussieren. Serverseitige Validierung bleibt erforderlich.

## § 6 History und Wiederherstellung

Interne Besuchs-History anhand stabiler Pane-Namen, keine bloße Index-History.
Wird ein Schritt übersprungen (A → C), führt Back wieder zu A. Inzwischen
nicht verfügbare History-Einträge überspringen. Ein neuer Vorwärtszweig verwirft
die bisherige Forward-History.

Optional `browser-history="yes"`: Browser-Back/Forward über einen
instanzspezifischen History-State integrieren, keine konkurrierende URL-/Router-
Ownership. Standardmäßig weder Browser-History noch URL ändern. Beim Browser-
Forward gelten die Vorwärts-Guards; Endzustände und das Verlassen der Seite nicht
blockieren.

Optional `persist="yes"`: nur aktiven Pane-Namen und eigene Navigations-History
mit stabiler Instanzkennung im `sessionStorage` speichern. Keine Formularwerte
in Multi-Pane oder Browser-History speichern. Storage-Fehler dürfen Navigation
nicht verhindern.

Formular-Persistierung ist separat und ausschließlich Aufgabe von `tj-form`.
Standardmäßig aus; ausdrücklich aktivieren, sensible Felder nicht automatisch
persistieren. Storage ist kein sicherer Speicher für vertrauliche Daten.

Wiederherstellungsreihenfolge nach Reload:

1. Optionale Formularwerte über TJ Form wiederherstellen.
2. TrunkJS Bindings auswerten und verfügbare Panes bestimmen.
3. Multi-Pane-History und aktiven Namen wiederherstellen, ungültige Einträge
   verwerfen; Fallback auf verfügbares Pane.
4. Fortschritt und Navigationszustände neu berechnen.

Reset und erfolgreicher Submit löschen jeweils die eigene Persistierung; die
Anwendung bzw. Form-Integration koordiniert beide. Kein automatischer Submit
oder Vorwärtswechsel durch wiederhergestellte Werte.

## § 7 Styling und Responsive

- Minimaler funktionaler Shadow DOM für Pane-Anzeige; öffentliche Parts und
  dokumentierte Mixins für Theme-Styling. Visuelle Styles nicht in die Runtime
  importieren oder injizieren.
- Standard-Style über bestehende Nextrap-Style-Konventionen. Keine feste
  Tab-Leiste oder Button-Gestaltung. Navigation kann in beliebigen Panes oder
  gemeinsamer Region platziert werden.
- Optionale CSS-Transitions (z. B. Fade/Slide), nach Möglichkeit gemeinsame
  Transition-Mechanismen aus Bindings wiederverwenden. Schnelle Wechsel und
  Reduced Motion berücksichtigen.
- Kein eigenes Breakpoint-System; Layout/Responsive über vorhandenes Theme und
  TrunkJS Responsive. Sinnvolle Fokusführung und native Button-Semantik.

## § 8 Abgrenzung und offene Punkte

Keine eigene Formular-Engine, kein eigener Router und kein eigener
Expression-Evaluator. Keine Pflichtabhängigkeit von Tabs, Stepper oder Progress.

Vor Umsetzung Schnittstellen für folgenden Cross-Package-Vertrag abstimmen:

- Verfügbarkeitszustand und Update-Lifecycle mit
  [TrunkJS Bindings Proposal #54](https://github.com/trunkjs/trunkjs-monorepo/pull/54).
- Bereichsvalidierung, effektive Formfelder und optionale Persistierung mit
  [TrunkJS Form](https://github.com/trunkjs/trunkjs-monorepo/tree/main/packages/form).
- Browser-History-Ownership bei gleichzeitig aktivem TrunkJS Router.
- Genaue öffentliche Transition- und Progress-Adapter-API; kein zweites
  Animations- oder Fortschrittssystem.

Bei Implementierung bestehende Generator-Struktur und package-lokale Usage-/
Theming-Skills verwenden. Peers gemäß Nextrap-Package-Vertrag deklarieren.
Dieser PR enthält nur das Proposal, keine Implementierung.

## § 9 Akzeptanzkriterien

- Einzeln und dynamisch verfügbare Panes funktionieren ohne Formular.
- Weiter/Zurück-Controls reflektieren erste/letzte verfügbare bzw. besuchte
  Schritte; Auto-Next wird nur bei passender Änderung ausgelöst.
- Bindings können Panes ausblenden, wieder anzeigen oder entfernen. Fortschritt
  und History passen sich an, ohne Eingaben gemounteter Panes zu löschen.
- Aktuelle Pflichtfelder werden vor Vorwärtsnavigation validiert. Ungültige
  Werte blockieren; Back bleibt möglich. Beim Submit werden alle relevanten
  Formfelder berücksichtigt.
- History A → C → Back führt zu A. Browser-Back/Forward ist opt-in.
- Reload mit aktivierter Persistierung restauriert zuerst Formwerte, dann
  Verfügbarkeit, History und aktives Pane. Ohne Persistierung kein Speichern.
- Styling bleibt optional und unabhängig; die Komponente bleibt mit ThemeJS2
  und Content Pane kompatibel.

Referenzen: [NTE Tabs](../../nextrap-elements/nte-tabs/README.md),
[NTE Stepper](../../nextrap-elements/nte-stepper/README.md),
[Nextrap-Architekturvertrag](../../ARCHITECTURE.md).
