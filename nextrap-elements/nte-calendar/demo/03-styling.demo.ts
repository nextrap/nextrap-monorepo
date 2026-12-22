import { defineDemo } from '@trunkjs/demo-viewer';
import './main';
import markdown from './03-styling.md?raw';

export default defineDemo({
  title: 'Einzelauswahl und Styling',
  description: 'Eigene Farben, runde Tagesfelder und ein gestalteter Shadow Part.',
  markdown,
  wrapper_html: '<tj-content-pane>{{content}}</tj-content-pane>',
});
