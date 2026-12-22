# @nextrap/nte-calendar

Lit-Kalender für einzelne oder mehrere Wunschtage. Die Anwendung berechnet die Verfügbarkeit. Der Kalender kennt weder Öffnungszeiten noch Termingründe.

## Einbindung

```ts
import '@nextrap/nte-calendar';
```

```html
<nte-calendar class="style-default" start="2027-03-22" end="2027-04-04"
  max-selections="2" value='["2027-03-24"]'
  available-dates='["2027-03-22","2027-03-24","2027-03-25","2027-03-30","2027-04-01"]'>
</nte-calendar>
```

## Auswahl

```ts
const calendar = document.querySelector('nte-calendar')!;
calendar.availableDates = ['2027-03-24', '2027-03-25'];
calendar.value = ['2027-03-25'];
calendar.addEventListener('change', () => console.log(calendar.value));
```

| Attribut | Eigenschaft | Bedeutung |
| --- | --- | --- |
| `start`, `end` | `start`, `end` | Erster und letzter Tag einschließlich, jeweils YYYY-MM-DD |
| `available-dates` | `availableDates` | Freigegebene Tage, standardmäßig leer |
| `value` | `value` | Vorauswahl bzw. aktuelle Auswahl in Klickreihenfolge |
| `max-selections` | `maxSelections` | Positive ganze Zahl, Standard 3 |
| `past-days` | `pastDays` | Tage vor `start` im ersten Monat ausgegraut (`muted`) oder ausgeblendet (`hidden`) |

Listen als JSON im HTML oder als neue String-Arrays in JavaScript setzen. Nach `await calendar.updateComplete` sind Duplikate, gesperrte Tage und Werte über dem Limit entfernt. Die Eigenschaft liefert eine Kopie. Nur Benutzeraktionen senden ein aufsteigendes, komponiertes `change`-Event. Mit `calendar.value = []` lässt sich die Auswahl leeren.

Ein Klick auf einen weiteren verfügbaren Tag bei voller Auswahl löst
`nte-calendar-limit` mit `detail.limit` aus. Die Auswahl bleibt erhalten.
Gesperrte Tage bleiben deaktiviert.

Jeder Monat hat ein eigenes Raster ab Montag. Die erste Zeile bleibt bis zum passenden Wochentag leer. Die ersten zwei Monate werden vollständig angezeigt, „Später“ ergänzt einen weiteren Monat. Tage nach `end` bleiben im letzten Monat gesperrt. Die Anwendung legt über `start` fest, ab welchem Tag gewählt werden darf.

## Gestaltung und Demos

Das Shadow DOM enthält das Raster und die Bedienzustände. Das optionale Sass-Mixin `default-style()` liefert die Variablen für einen Theme-Selektor. Verfügbar sind `--nte-calendar-weekday`, `--nte-calendar-weekday-bg`, `--nte-calendar-on-available`, `--nte-calendar-available`, `--nte-calendar-unavailable`, `--nte-calendar-muted`, `--nte-calendar-past`, `--nte-calendar-outline`, `--nte-calendar-selected`, `--nte-calendar-on-selected`, `--nte-calendar-gap` und `--nte-calendar-radius`.

Shadow Parts sind `grid`, `month`, `weekday`, `past`, `day`, `available`, `unavailable`, `selected`, `status` und `more`.

Im Demo-Viewer mit `npx vite --config nextrap-elements/nte-calendar/vite.config.ts` öffnen.

- [Vorauswahl und Limit](demo/01-overview.md)
- [Auswahl lesen, setzen und löschen](demo/02-selection.demo.ts)
- [Einzelauswahl und Theme](demo/03-styling.md)
