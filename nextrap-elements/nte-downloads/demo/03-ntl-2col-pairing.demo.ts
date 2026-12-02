import '@nextrap/style-base/default';
import '@trunkjs/content-pane';
import '@trunkjs/responsive';
import '@nextrap/ntl-2col';
import { defineDemo } from '@trunkjs/demo-viewer';
import '../index';
import markdown from './03-ntl-2col-pairing.md?raw';
import { resolveDemoAssets } from './assets';
import './demo.scss';
import './pairing.scss';

export default defineDemo({
  title: 'Downloads innerhalb von NTL 2col',
  description: 'Einzelne Downloads und Downloadlisten in einem vorhandenen Layout.',
  markdown: resolveDemoAssets(markdown),
  wrapper_html: '<tj-responsive><tj-content-pane>{{content}}</tj-content-pane></tj-responsive>',
});
