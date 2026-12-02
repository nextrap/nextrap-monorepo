import '@trunkjs/content-pane';
import '@trunkjs/responsive';
import { defineDemo } from '@trunkjs/demo-viewer';
import '../index';
import markdown from './base.md?raw';
import './demo.scss';

export default defineDemo({
  title: 'Image Gallery: Grid, Masonry, Bento, Justified und Lightbox',
  description: 'Markdown-Bildabsätze, direkte Bilder, responsive Layouts und Hover-Modifier.',
  markdown,
  wrapper_html: `<tj-responsive>
    <tj-content-pane>{{content}}</tj-content-pane>
    <h2>Direkte IMG-Kinder (ohne Markdown-Wrapper)</h2>
    <ntl-image-gallery class="with-lightbox">
      <img src="https://picsum.photos/id/1018/800/600" alt="Berglandschaft" class="landscape">
      <img src="https://picsum.photos/id/1015/800/1000" alt="Fluss zwischen Bergen" class="portrait">
      <img src="https://picsum.photos/id/10/800/600" alt="Waldlandschaft" class="square">
    </ntl-image-gallery>
  </tj-responsive>`,
});
