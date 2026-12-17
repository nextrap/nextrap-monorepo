# ntl-2col component

Diese Demo zeigt typische Varianten von `ntl-2col`: automatische Aside-Erkennung, manuelle Aside-Slots, Bildverhalten, vertikale Spaltenausrichtung, Sticky-Content, alternierende Ausrichtung und Breakout-Layouts.

## Nur Hauptspalte ohne Aside
{: layout="ntl-2col.style-testimonial" section-style="--cols: 8;"}

Dieses Beispiel enthält kein Bild und keinen `aside`-Slot. `ntl-2col` rendert dadurch nur die Hauptspalte; die Aside-Spalte bleibt leer und wird ausgeblendet.

Lorem ipsum dolor sit, amet consectetur adipisicing elit. Voluptates distinctio saepe temporibus eius doloribus, mollitia quae nisi excepturi. Error similique perferendis voluptatem ipsa dicta quidem, nesciunt voluptates fugit ut quisquam!


## Automatisch erkannte Bild-Aside
{: layout="ntl-2col.style-testimonial" section-style="--cols: 8;"}

Dieses Beispiel zeigt die automatische Aside-Erkennung: Das Bild wird anhand der Layout-Regel in die Aside-Spalte verschoben. Über `--cols: 8` bekommt die Hauptspalte acht von zwölf Spalten.

Lorem ipsum dolor sit, amet consectetur adipisicing elit. Voluptates distinctio saepe temporibus eius doloribus, mollitia quae nisi excepturi. Error similique perferendis voluptatem ipsa dicta quidem, nesciunt voluptates fugit ut quisquam!

![alt](https://placehold.co/600x400?text=Hello+World){: .p-3 }


## Text und Bild im Standardlayout
{: layout="ntl-2col" section-style="--cols: 6;"}

Dieses Beispiel verwendet die Standardaufteilung mit `--cols: 6`. Haupt- und Aside-Bereich erhalten dadurch ungefähr gleich viel Platz.

![img](https://placehold.co/600x400?text=Hello+World)

Dieser Text bleibt in der Hauptspalte, während das Bild automatisch in der Aside-Spalte angezeigt wird.

## Manueller Aside-Slot
{: layout="2.1" section-slot="aside"}

Dieses Beispiel setzt den Inhalt explizit in den `aside`-Slot. Dadurch wird der Text manuell in der Aside-Spalte platziert; die automatische Bild-Erkennung ist hier nicht beteiligt.

Dieser Text steht auf der Aside-Seite.


## Blauer Hintergrund mit Divider
{: layout="ntl-2col.with-feature1" section-style="--cols: 6;"}

Dieses Beispiel verwendet `.with-background-and-divider`. Der Abschnitt bekommt einen blauen Hintergrund; in der Desktopansicht sitzt eine vertikale Linie mittig im konfigurierbaren Gap zwischen Haupt- und Aside-Spalte.

---
{: layout=".aside"}

Der Hauptinhalt steht links und teilt sich den verfügbaren Platz mit der Aside-Spalte.


## Default: Spalteninhalte vertikal zentriert
{: layout="ntl-2col.bg-primary-subtle" section-style="--cols: 7;"}

`default-style()` zentriert die Inhalte von `main` und `aside` auf Desktop. Bei ungleichen Spaltenhöhen sitzt damit der kürzere Inhalt mittig. Bei ähnlich hohen Spalten ist das der Normalfall und es bleibt ohne Modifier.

![alt](https://placehold.co/600x400?text=Default+Centered)


## Spalteninhalte oben ausrichten
{: layout="ntl-2col.is-aligned-top" section-style="--cols: 7;"}

`.is-aligned-top` setzt die Inhalte beider Spalten an den oberen Rand. Das eignet sich besonders, wenn eine Spalte deutlich länger ist und beide Inhalte gemeinsam beginnen sollen.

![alt](https://placehold.co/600x400?text=Main+Top)


## Spalteninhalte unten ausrichten
{: layout="ntl-2col.is-aligned-bottom" section-style="--cols: 7;"}

`.is-aligned-bottom` setzt die Inhalte beider Spalten an den unteren Rand. Nutze diese Variante bewusst für eine Komposition mit gemeinsamer Unterkante.

![alt](https://placehold.co/600x400?text=Main+Bottom)


## Sticky Main bei langer Aside-Spalte
{: layout="ntl-2col.with-main-sticky-top.bg-light" section-style="--cols: 5; --main-sticky-top: var(--nt-spacing-layout);"}

Dieser kurze Main-Content bleibt auf Desktop am oberen Viewport-Rand sichtbar, solange die längere Aside-Spalte durchlaufen wird. Das ist bei einer langen Aside-Spalte die bewegte Alternative zu `.is-aligned-top`; mobil verhält sich das Layout normal.

---
{: layout=".aside" style="min-height: 140vh;"}

### Langer Aside-Content

Dieser Bereich ist absichtlich höher als der Viewport und macht das Sticky-Verhalten beim Scrollen sichtbar.

Weitere Inhalte können hier als normale Absätze, Listen oder andere Kramdown-Elemente folgen.


## Primary Background + Reverse Desktop
{: layout="ntl-2col.bg-primary.is-reversed-desktop" section-style="--cols: 7;"}

Dieses Beispiel kombiniert `.bg-primary` mit `.is-reversed-desktop`. Auf Desktop werden Haupt- und Aside-Spalte umgedreht; mobil bleibt die normale Reihenfolge erhalten.

![alt](https://placehold.co/600x400?text=Reverse+Desktop)


## Reverse auf allen Breakpoints
{: layout="ntl-2col.bg-light.is-reversed" section-style="--cols: 7;"}

Dieses Beispiel verwendet `.is-reversed`. Die Reihenfolge wird sowohl mobil als auch auf Desktop umgedreht.

![alt](https://placehold.co/600x400?text=Reverse)


## Automatisches Object-Fit für Bilder
{: layout="ntl-2col"}

Dieses Beispiel zeigt das Bildverhalten bei ungleichen Höhen. Der Textblock ist künstlich hoch gesetzt, damit sichtbar wird, wie das Bild in der Aside-Spalte automatisch passend skaliert wird.

Lorem ipsum dolor sit, amet consectetur adipisicing elit. Voluptates distinctio saepe temporibus eius doloribus, mollitia quae nisi excepturi. Error similique perferendis voluptatem ipsa dicta quidem, nesciunt voluptates fugit ut quisquam!
{: style="height: 500px" }


![alt](https://placehold.co/600x400?text=Hello+World)

---
{: layout="1;.alternating"}

## Alternating 1
{: layout="ntl-2col"}

Dieses Beispiel ist Teil einer `.alternating`-Gruppe. Das erste `ntl-2col` wird in der normalen Reihenfolge dargestellt.

![alt](https://placehold.co/600x400?text=Hello+World)


## Alternating 2
{: layout="ntl-2col"}

Dieses zweite Beispiel innerhalb derselben `.alternating`-Gruppe wechselt die Spaltenrichtung. So entsteht bei mehreren aufeinanderfolgenden 2-Spalten-Abschnitten ein alternierendes Layout.

![alt](https://placehold.co/600x400?text=Hello+World)

---
{: layout="1;"}

## Breakout rechts
{: layout="ntl-2col.with-breakout-end"}

Dieses Beispiel verwendet `.with-breakout-end`. Die rechte Spalte kann dadurch optisch bis zum rechten Viewport-Rand ausbrechen, während die restliche Struktur im Container bleibt.

![alt](https://placehold.co/600x400?text=Hello+World)


## Breakout links
{: layout="ntl-2col.with-breakout-start"}

Dieses Beispiel verwendet `.with-breakout-start`. Die linke Spalte kann dadurch optisch bis zum linken Viewport-Rand ausbrechen.

![alt](https://placehold.co/600x400?text=Hello+World)

---
{: layout="1;"}

## Volle Breite
{: layout="ntl-2col" section-style="--container-width: 100%; --cols: 7;"}

Dieses Beispiel setzt die Container-Breite direkt auf `100%`. Der Abschnitt nutzt dadurch die volle verfügbare Breite; Border und Border-Radius kommen aus dem Demo-Style.

![alt](https://placehold.co/900x500?text=Full+Width)


## Top/Bottom im Wrapper-Rahmen
{: layout="ntl-2col.with-top-bottom" section-style="--cols: 7;"}

Dieses Beispiel nutzt `top` und `bottom` innerhalb des Wrapper-Rahmens. Das Bild im `top`-Slot sitzt dadurch im gerahmten Bereich oberhalb von Haupt- und Aside-Spalte; der `bottom`-Slot bleibt ebenfalls innerhalb des Rahmens.

<div class="top"><img src="https://placehold.co/1200x300?text=Top+im+Wrapper" alt="Top im Wrapper" /></div>

Der Hauptinhalt steht unterhalb des Top-Bereichs und bleibt neben der Aside-Spalte.

![alt](https://placehold.co/600x400?text=Aside)

<div class="bottom">Bottom: liegt innerhalb des Wrapper-Rahmens unter Main und Aside.</div>


## Header/Footer + Breakout rechts
{: layout="ntl-2col.breakout-end.with-header-footer" section-style="--cols: 7;"}

Dieses Beispiel kombiniert Header, Footer und einen rechten Breakout. Header und Footer bleiben außerhalb des Wrapper-Rahmens auf der definierten Container-Breite, während die Aside-Spalte rechts bis zum Viewport-Rand erweitert wird.

<div class="header">Header: bleibt auf der angegebenen Container-Breite.</div>

Der Text bleibt im normalen Container. Nur das Bild erweitert die rechte Spalte bis zum rechten Viewport-Rand.

![alt](https://placehold.co/900x500?text=Breakout+Right)

<div class="footer">Footer: bleibt ebenfalls auf der angegebenen Container-Breite.</div>


## Header/Footer + Breakout links
{: layout="ntl-2col.breakout-start.with-header-footer" section-style="--cols: 7;"}

Dieses Beispiel kombiniert Header, Footer und einen linken Breakout. Header und Footer bleiben außerhalb des Wrapper-Rahmens im Container, während die linke Spalte bis zum linken Viewport-Rand erweitert wird.

<div class="header">Header: bleibt auf der angegebenen Container-Breite.</div>

Der Text bleibt im normalen Container. Nur das Bild erweitert die linke Spalte bis zum linken Viewport-Rand.

![alt](https://placehold.co/900x500?text=Breakout+Left)

<div class="footer">Footer: bleibt ebenfalls auf der angegebenen Container-Breite.</div>


## Nur mobil umkehren
{: layout="ntl-2col.is-reversed-mobile" section-style="--inner-padding: 24px; --gap: 16px;"}

Main bleibt auf Desktop links. Mobil steht Aside zuerst; außen bleiben 24px und dazwischen 16px.

### Aside
{: layout=".aside"}

Diese zweite Region wird ausschließlich im Mobile-Modus vor Main angezeigt.

## Nur auf Desktop umkehren
{: layout="ntl-2col.is-reversed-desktop" section-style="--inner-padding: 24px; --gap: 16px;"}

Mobil bleibt Main zuerst. Auf Desktop steht Aside links; der Randabstand bleibt unabhängig von der Reihenfolge.

### Aside
{: layout=".aside"}

Diese zweite Region wird ausschließlich im Desktop-Modus vor Main angezeigt.


### Automatische Helper: Main-Ausrichtung

<ntl-2col class="style-default is-alternating is-main-text-center is-main-bottom" style="--inner-padding:24px; --gap:16px">
  <p>Mittiger Text, vertikal unten. Alle Helper kommen aus default-style().</p>
  <div slot="aside" style="min-height:220px">Aside bleibt unabhängig ausgerichtet.</div>
</ntl-2col>
