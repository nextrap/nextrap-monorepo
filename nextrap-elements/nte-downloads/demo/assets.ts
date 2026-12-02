// Echte Dateien mit File Extension, auch im statischen Vite-Demo-Build.
const assets = import.meta.glob<string>('./assets/*', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});

export function resolveDemoAssets(markdown: string): string {
  for (const [path, url] of Object.entries(assets)) {
    markdown = markdown.replaceAll(path, url);
  }

  return markdown;
}
