import '@nextrap/style-base/default';
import '@trunkjs/content-pane';
import '../index';
import './main.scss';

// Vollständige Beispielseiten im Viewer ohne zweites Dokument einbetten.
export function renderDocumentDemo(root: HTMLElement, documentHtml: string, onReady: (main: HTMLElement) => void) {
  const page = new DOMParser().parseFromString(documentHtml, 'text/html');
  const main = page.querySelector('main');
  if (!main) throw new Error('Das Kalenderbeispiel benötigt ein main-Element.');
  const content = document.importNode(main, true);
  root.replaceChildren(content);
  onReady(content);
}
