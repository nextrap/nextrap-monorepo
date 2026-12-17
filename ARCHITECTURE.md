# Nextrap-Architekturvertrag

Dieser interne Vertrag gilt repo-weit für die Entwicklung von Nextrap-Komponenten und deren Generator-Templates.

## § 0 Feste Layoutwerte in der Style-Basis

`@nextrap/style-base` verwendet feste Vorgabewerte für Breiten und Abstände.
Kleine Abstände lassen auch mobil Platz für den Inhalt; der gemeinsame
Standard-Gutter beträgt 16 px. Die Maximalbreite bleibt fest, Container dürfen
sich aber auf den verfügbaren Platz beschränken. Beispiele beginnen mit festen
Werten; optionale responsive Designwerte ergänzt das Theme.

## § 1 Light-DOM-Styling und Entrypoints

Komponenten (`nte-*` und `ntl-*`) dürfen niemals Light-DOM-SCSS/-CSS über ihre `index.ts` importieren, exportieren oder re-exportieren; das gilt auch für Side-Effect-Imports, dynamische Imports und indirekte Einbindung über Runtime-Module. Der Import oder die Registrierung einer Komponente darf keine Light-DOM-Styles ausgeben oder injizieren. Light-DOM-Styling wird ausschließlich über die öffentlichen Sass-Mixins bereitgestellt und vom Theme beziehungsweise der Anwendung explizit per `@include` eingebunden. Der Sass-Entrypoint `index.scss` exportiert nur die Mixin-API und erzeugt beim Laden keine CSS-Ausgabe. Internes Shadow-DOM-SCSS bleibt auf den bestehenden Shadow-DOM-Vertrag beschränkt; es ist kein Weg zur Ausgabe von Light-DOM-Styles.

## § 2 Generatoren

Komponenten-Generatoren müssen diesen Vertrag bereits in ihren Templates erfüllen: `index.ts` enthält keine Light-DOM-Style-Imports oder -Exports, und `index.scss` stellt ausschließlich die öffentliche Sass-Mixin-API ohne CSS-Ausgabe bereit. Neue Light-DOM-Regeln gehören in Mixins; ihre Materialisierung und der Zielselektor werden ausschließlich vom Theme beziehungsweise der Anwendung bestimmt.

## § 3 Style-/Komponenten-Abhängigkeiten

Produktive Abhängigkeiten zwischen Style- und Komponenten-Packages (`nte-*`,
`ntl-*`) sind grundsätzlich zu vermeiden. Gemeinsame Mixins für Content-,
Section- und Slot-Abstände gehören nach `@nextrap/style-flow`. Begründete Ausnahmen sind zulässig,
z. B. einzelne Mixins für interne Shadow-DOM-Controls; reine Dev-, Demo- und
Test-Abhängigkeiten sind zulässig und werden als `devDependencies` deklariert.
Globale Styles und Aggregate materialisiert ausschließlich das Theme bzw. die App
explizit einmal je Scope; sie werden nicht transitiv durch Komponenten oder andere
Style-Packages eingebunden.

Der Shadow-DOM-Reset ist eine gezielte Ausnahme. Komponenten beziehen ihn
einmal über den TypeScript-Export `resetStyle` aus `@nextrap/style-reset`
als externen Peer. Kein Reset-Mixin oder Inline-Import der Reset-Datei in
Komponenten. So kann der App-Bundler dieselbe Modulinstanz wiederverwenden.
Der Dokument-Reset bleibt beim Theme. Flow regelt ausschließlich Abstände
in explizit gewählten Regionen und importiert keinen Reset.
