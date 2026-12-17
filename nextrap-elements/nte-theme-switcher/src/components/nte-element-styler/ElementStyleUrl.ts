// Nur die vom Styler verwalteten Werte teilen. Leere Strings entfernen Inline-Overrides.
export interface ElementOverride {
  style?: string;
  modifiers: string[];
  variables: Record<string, string>;
}

// Die nächste ID verankert den Pfad. Ohne ID zählen nur gleichnamige Geschwister.
function elementKey(element: HTMLElement): string {
  const path: string[] = [];
  let node: Element | null = element;
  while (node && !node.id && node !== document.body) {
    let index = 1;
    let sibling = node.previousElementSibling;
    while (sibling) {
      if (sibling.localName === node.localName) index++;
      sibling = sibling.previousElementSibling;
    }
    path.unshift(node.localName + ':' + index);
    node = node.parentElement;
  }
  return path.join('/') + '#' + (node?.id ?? '');
}

// Keine Selektoren aus der URL ausführen. Die ID darf selbst Trenner enthalten.
function resolveElement(key: string): HTMLElement | null {
  const separator = key.indexOf('#');
  if (separator < 0) return null;
  const id = key.slice(separator + 1);
  const path = key.slice(0, separator);
  let node: Element | null = id ? document.getElementById(id) : document.body;
  if (path) {
    for (const step of path.split('/')) {
      if (!node) return null;
      const [tag, index] = step.split(':');
      node = Array.from(node.children).filter(child => child.localName === tag)[Number(index) - 1];
    }
  }
  return node instanceof HTMLElement && elementKey(node) === key ? node : null;
}

// Eigene Query-Daten unabhängig von anderen Parametern, History-State und Fragment verwalten.
export class ElementStyleUrl {
  private readonly parameter = 'nte-styles';
  private readonly entries = new Map<string, ElementOverride>();
  private observer?: MutationObserver;

  // Nur vollständig geformte Einträge übernehmen. Die Komponente prüft die erlaubten Optionen.
  private read() {
    this.entries.clear();
    const raw = new URL(location.href).searchParams.get(this.parameter);
    if (!raw) return;
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    if (!data || typeof data !== 'object') return;
    for (const [key, entry] of Object.entries(data)) {
      if (!entry || typeof entry !== 'object') continue;
      const { style, modifiers, variables } = entry;
      if (style !== undefined && typeof style !== 'string') continue;
      if (!Array.isArray(modifiers) || !modifiers.every(name => typeof name === 'string')) continue;
      if (!variables || typeof variables !== 'object' || Array.isArray(variables)) continue;
      if (!Object.values(variables).every(value => typeof value === 'string')) continue;
      this.entries.set(key, { style, modifiers, variables });
    }
  }

  // Eltern zuerst anwenden, da ihr Style die Discovery der Kinder beeinflussen kann.
  restore(apply: (element: HTMLElement, entry: ElementOverride) => boolean) {
    this.disconnect();
    this.read();
    const pending = new Set(this.entries.keys());
    const restoreAvailable = () => {
      const targets = new Map<HTMLElement, string>();
      for (const key of pending) {
        const element = resolveElement(key);
        if (element) targets.set(element, key);
      }
      const ordered = Array.from(targets).sort(([a], [b]) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
      for (const [element, key] of ordered) {
        const entry = this.entries.get(key);
        if (entry && apply(element, entry)) pending.delete(key);
      }
      if (!pending.size) this.disconnect();
    };

    // Content Pane kann den Hero erst nach den dynamischen Imports einsetzen.
    restoreAvailable();
    if (pending.size) {
      this.observer = new MutationObserver(restoreAvailable);
      this.observer.observe(document.body, {
        subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'id'],
      });
    }
  }

  // Kein separater Zurück-Schritt pro Tastendruck. Andere Instanzen bleiben erhalten.
  save(element: HTMLElement, style: string | undefined, modifiers: string[], variable?: string) {
    const key = elementKey(element);
    const variables = this.entries.get(key)?.variables ?? {};
    if (variable) variables[variable] = element.style.getPropertyValue(variable);
    this.entries.set(key, { style, modifiers, variables });
    const url = new URL(location.href);
    url.searchParams.set(this.parameter, JSON.stringify(Object.fromEntries(this.entries)));
    history.replaceState(history.state, '', url);
  }

  // Der Reload stellt auch ursprüngliche Inline-Werte und entfernte Klassen wieder her.
  reset() {
    const url = new URL(location.href);
    if (!url.searchParams.has(this.parameter)) return;
    url.searchParams.delete(this.parameter);
    location.replace(url.href);
  }

  // Keine Beobachtung nach dem Entfernen des Stylers.
  disconnect() {
    this.observer?.disconnect();
    this.observer = undefined;
  }
}
