# Wunschtage auswählen

Der 24. März ist vorausgewählt. Wählen Sie einen zweiten Tag aus. Sobald beide Plätze belegt sind, können Sie eine Auswahl durch erneutes Anklicken lösen.

<div class="calendar-example">
<nte-calendar class="style-default" start="2027-03-22" end="2027-04-04"
  max-selections="2" value='["2027-03-24"]'
  available-dates='["2027-03-22","2027-03-24","2027-03-25","2027-03-30","2027-04-01"]'>
</nte-calendar>
</div>

## Beispiel zum Einbinden

```html
<nte-calendar class="style-default" start="2027-03-22" end="2027-04-04"
  max-selections="2" value='["2027-03-24"]'
  available-dates='["2027-03-22","2027-03-24","2027-03-25","2027-03-30","2027-04-01"]'>
</nte-calendar>
```

Der Zeitraum umfasst beide Grenzen. Nur Tage aus `available-dates` lassen sich wählen. Das Attribut `value` setzt die Vorauswahl. Die aktuelle Auswahl steht als Array in der JavaScript-Eigenschaft `value`.
