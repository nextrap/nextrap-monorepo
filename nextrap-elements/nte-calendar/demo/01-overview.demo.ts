import { defineDemo } from '@trunkjs/demo-viewer';
import './main';
import markdown from './01-overview.md?raw';

export default defineDemo({
  title: 'Wunschtage auswählen',
  description: 'Verfügbare Tage, Vorauswahl und ein Limit von zwei Tagen.',
  markdown,
  wrapper_html: '<tj-content-pane>{{content}}</tj-content-pane>',
});
