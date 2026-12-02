import '@nextrap/style-base/default';
import '@trunkjs/content-pane';
import '@trunkjs/responsive';
import { defineDemo } from '@trunkjs/demo-viewer';
import '../index';
import markdown from './01-basic.md?raw';
import { resolveDemoAssets } from './assets';
import './demo.scss';

export default defineDemo({
  title: 'Downloads: Einzel-Link und Linkliste',
  description: 'Markdown-Absätze, Dateityp-Icons, optionale Metadaten und native Links.',
  markdown: resolveDemoAssets(markdown),
  wrapper_html: '<tj-responsive><tj-content-pane>{{content}}</tj-content-pane></tj-responsive>',
});
