import { defineDemo } from '@trunkjs/demo-viewer';
import { renderDocumentDemo } from './main';
import markup from './02-selection.html?raw';

export default defineDemo({
  title: 'Auswahl lesen und setzen',
  description: '90 Tage ab heute, feste Wochentage, change-Event und Zurücksetzen.',
  render(root) {
    renderDocumentDemo(root, markup, setupSelection);
  },
});

function setupSelection(root: HTMLElement) {
  const calendar = root.querySelector('nte-calendar')!;
  const output = root.querySelector('output')!;
  const now = new Date();
  const first = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dates = Array.from({ length: 90 }, (_, i) => new Date(first + i * 86400000));
  const iso = (day: Date) => day.toISOString().slice(0, 10);
  calendar.start = iso(dates[0]);
  calendar.end = iso(dates[dates.length - 1]);
  calendar.availableDates = dates.filter(day => [1, 2, 3, 4, 5].includes(day.getUTCDay())).map(iso);

  const show = () => { output.value = 'value = ' + JSON.stringify(calendar.value); };
  calendar.addEventListener('change', show);
  root.querySelector('[data-preset]')!.addEventListener('click', () => {
    calendar.value = calendar.availableDates.slice(0, 2);
    show();
  });
  root.querySelector('[data-clear]')!.addEventListener('click', () => {
    calendar.value = [];
    show();
  });
  show();
}
