# Ein einzelner Wunschtag

Mit `past-days="hidden"` beginnt der März erst am Mittwoch, dem 24. Ein Klick wählt den Tag aus, ein zweiter gibt ihn wieder frei. Die Klasse `style-ocean` legt die Farben und den Radius für diese Instanz fest.

<div class="calendar-example">
<nte-calendar class="style-ocean" past-days="hidden" start="2027-03-24" end="2027-04-04"
  max-selections="1"
  available-dates='["2027-03-24","2027-03-25","2027-03-30","2027-04-01"]'>
</nte-calendar>
</div>

```scss
@use '@nextrap/nte-calendar' as calendar;

nte-calendar.style-ocean {
  @include calendar.default-style();
  --nte-calendar-available: #dff4ff;
  --nte-calendar-selected: #164779;
  --nte-calendar-radius: 1.4rem;
  --nte-calendar-gap: .4rem;

  &::part(month) { color: #164779; }
}
```
