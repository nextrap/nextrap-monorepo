import '@nextrap/style-base/default';
import '@trunkjs/content-pane';
import { defineDemo } from '@trunkjs/demo-viewer';
import '../index';
import markdown from './01-share.md?raw';
import './main.scss';

export default defineDemo({
  title: 'Seite oder Stellenanzeige teilen',
  description: 'Nativer Teilen-Dialog mit Text, Button-Klassen und Icon.',
  markdown,
  wrapper_html: '<tj-content-pane>{{content}}</tj-content-pane>',
});
