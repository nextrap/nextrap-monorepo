import '@nextrap/style-base/default';
import '@trunkjs/content-pane';
import '@trunkjs/responsive';
import { defineDemo } from '@trunkjs/demo-viewer';
import '../index';
import markdown from './02-styles.md?raw';
import { resolveDemoAssets } from './assets';
import './demo.scss';

export default defineDemo({
  title: 'Downloads: Cards, Preview und Featured',
  description: 'Vorschaubilder, Aspect Ratio und responsive Darstellung.',
  markdown: resolveDemoAssets(markdown),
  wrapper_html: '<tj-responsive><tj-content-pane>{{content}}</tj-content-pane></tj-responsive>',
});
