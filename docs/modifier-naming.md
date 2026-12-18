# Klassen und Sass-Mixins

Entwickler sollen im Markup die Funktion und im Inspektor die Herkunft
eines Werts sofort erkennen. Selektoren flach halten, Defaults einmal
definieren und pro Ebene nur die tatsächlichen Abweichungen setzen.

| Klasse | Aufgabe | Beispiel |
| --- | --- | --- |
| `variant-*` | Layoutprofil auf dem Body | `variant-raven` |
| `style-*` | Ein Grundstil je Element | `style-default` |
| `is-*` | Zustand oder Darstellung | `is-inverted`, `is-compact` |
| `with-*` | Optionales Feature | `with-frame`, `with-image-overlay` |
| Utility | Elementunabhängige CSS-Regel | `text-center`, `d-flex` |

Die Bedeutung entscheidet. Auch ein fest gesetzter Zustand bleibt ein
Zustand. Strukturklassen wie `hero-box`, Slots und globale Utilities
behalten ihre Namen. Der Styler bietet nur implementierte Optionen an.
Laufzeitzustände wie `is-scrolled` bleiben der Komponente vorbehalten.

## Mobile First

Die Basis funktioniert ohne Modusklasse. Bei expliziter Steuerung schaltet
TrunkJS Responsive innerhalb von `tj-responsive` die wirksame Klasse.
Ein leerer Start in der Chain steht für die mobile Basis.

```html
<tj-responsive>
  <div class="footer-groups xl:is-desktop">…</div>
  <ntl-2col class="style-default :md:is-tablet:xl:is-desktop" style="--breakpoint: md, xl">
    <p>Hauptinhalt</p>
    <div slot="aside">Zusatzinformationen</div>
  </ntl-2col>
</tj-responsive>
```

Der erste Fall braucht nur einen Desktop-Override. Im zweiten gilt unter
768 px die Basis, ab 768 px Tablet und ab 1200 px Desktop. SCSS reagiert
auf die aktive Klasse. Bei automatischen Layouts liefert das Attribut
`mode` den Modus aus `--breakpoint`. Für eine eigene Schwelle auf einem
automatischen Layout auch `--breakpoint` passend konfigurieren oder den
mobilen Bereich explizit mit `is-mobile` abdecken. Keine parallelen
Resize-Listener. Responsive Klassen nie zusätzlich statisch setzen.

## Wiederverwendung und Kaskade

1. Nextrap liefert die Baseline und öffentliche Mixins ohne CSS beim Import.
2. Der Elementstil bindet die Baseline einmal ein.
3. Das Layoutprofil setzt gemeinsame Abweichungen für alle passenden Elemente.
4. Eine einzelne Instanz wählt einen Modifier oder überschreibt eine Variable.

Das folgende Profil ergänzt eine bereits eingebundene Baseline. Zehn
Zweispalter brauchen dafür keine zehn identischen Klassenlisten.

```scss
@use "@nextrap/ntl-2col" as twoCol;

:where(.variant-raven) ntl-2col.style-default {
  @include twoCol.is-centered();
  @include twoCol.with-frame();
}
```

```html
<ntl-2col class="style-default" style="--border-radius: 0">
  <p>Nur diese Instanz hat eckige Kanten.</p>
  <div slot="aside">Kontakt</div>
</ntl-2col>
```

Ein öffentliches Modifier-Mixin wirkt am aufrufenden Selektor. Es enthält
nur das Delta. Klassenselektor und Profil benutzen dasselbe Mixin.
Variablen über den öffentlichen Sass-Entry am Zielselektor setzen.
Profilvorgaben mit niedriger Spezifität definieren und explizite Modifier
im Profil berücksichtigen. Keine konkurrierenden Defaults, Aliasregeln
oder pauschalen Resets. Im Inspektor die berechnete Property bis zur
wirksamen Custom Property verfolgen. Entfernen eines lokalen Overrides
muss den Profilwert wiederherstellen.

## Migration ohne Alias-Klassen

| Bisher | Jetzt |
| --- | --- |
| `reverse`, `with-reverse` | `is-reversed` |
| `reverse-mobile`, `mobile-reverse` | `is-reversed-mobile` |
| `reverse-desktop`, `desktop-reverse` | `is-reversed-desktop` |
| `with-justify-center` | `is-centered` |
| `default-framed` | `with-frame` |
| `default-compact` | `is-compact` |
| `xl:desktop` | `xl:is-desktop` |

Die Tabelle beschreibt die Umstellung. Die alten Namen werden nicht registriert. Externes Sass nach dem Elementstil im vorgesehenen Profil-Layer einbinden. Für reine Werte genügt beispielsweise `:where(.variant-raven) ntl-2col.style-default { --border-radius: 1rem; }`. Lokale Klassen müssen in der Kaskade Vorrang behalten. Bei gleicher Spezifität entscheidet innerhalb desselben Layers die Quellreihenfolge.
