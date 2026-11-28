// Prüft den Collapse-State der echten Merge-Extension nach programmatischen Zuweisungen.
import { getOriginalDoc } from '@codemirror/merge';
import { EditorView } from '@codemirror/view';
import { describe, expect, it, vi } from 'vitest';
import './nte-code-editor';

// Die Block-Decorations erfassen auch eingeklappte Zeilen außerhalb des Viewports.
function collapsedLines(view: EditorView): number[][] {
  const ranges: number[][] = [];
  for (const decorations of view.state.facet(EditorView.decorations)) {
    if (typeof decorations === 'function') continue;
    decorations.between(0, view.state.doc.length, (from, to, decoration) => {
      if (from < to && decoration.spec.block && decoration.spec.widget) {
        ranges.push([view.state.doc.lineAt(from).number, view.state.doc.lineAt(to).number]);
      }
    });
  }
  return ranges.sort((a, b) => a[0] - b[0]);
}

// Eindeutige Zeilen sorgen für getrennte Diff-Chunks mit langen unveränderten Bereichen.
function documentWithChanges(...changedLines: number[]): string {
  return Array.from({ length: 30 }, (_, index) => {
    const line = index + 1;
    return `line ${line}: ${changedLines.includes(line) ? 'changed' : 'original'} text`;
  }).join('\n');
}

describe('NteCodeEditor Unified Diff', () => {
  // Neue Dokumente müssen die Collapse-Ranges vor, zwischen und nach den Änderungen neu aufbauen.
  it.each(['value', 'originalValue', 'disconnectedValue'] as const)(
    'rebuilds collapsed ranges on %s assignment',
    async property => {
      // jsdom implementiert die native Formular-Assoziation und den Safari-Fallback nur teilweise.
      const internals = vi.spyOn(HTMLElement.prototype, 'attachInternals').mockReturnValue({
        setFormValue: vi.fn(),
      } as unknown as ElementInternals);
      const originalExecCommand = Object.getOwnPropertyDescriptor(document, 'execCommand');
      if (typeof document.execCommand !== 'function') {
        Object.defineProperty(document, 'execCommand', {
          configurable: true,
          value: () => false,
        });
      }
      const editor = document.createElement('nte-code-editor');
      const baseline = documentWithChanges();
      const initial = documentWithChanges(5);
      const updated = documentWithChanges(7, 22);
      editor.language = 'text';
      editor.folding = false;
      editor.originalValue = property === 'originalValue' ? initial : baseline;
      editor.value = property === 'originalValue' ? baseline : initial;
      editor.viewMode = 'unified';
      document.body.append(editor);
      try {
        await vi.waitFor(() => expect(editor.editorView).toBeDefined(), { timeout: 5000 });
        const view = editor.editorView!;
        expect(collapsedLines(view)).toEqual([[1, 4], [6, 30]]);
        const input = vi.fn();
        const change = vi.fn();
        editor.addEventListener('input', input);
        editor.addEventListener('change', change);

        if (property === 'disconnectedValue') {
          editor.remove();
          editor.value = updated;
          document.body.append(editor);
        } else {
          editor[property] = updated;
        }
        await editor.updateComplete;
        const currentView = editor.editorView!;
        if (property !== 'disconnectedValue') expect(currentView).toBe(view);
        expect(currentView.state.doc.toString()).toBe(
          property === 'originalValue' ? baseline : updated,
        );
        expect(getOriginalDoc(currentView.state).toString()).toBe(
          property === 'originalValue' ? updated : baseline,
        );
        expect(collapsedLines(currentView)).toEqual([[1, 6], [8, 21], [23, 30]]);
        expect(input).not.toHaveBeenCalled();
        expect(change).not.toHaveBeenCalled();
      } finally {
        editor.remove();
        internals.mockRestore();
        if (originalExecCommand) {
          Object.defineProperty(document, 'execCommand', originalExecCommand);
        } else {
          Reflect.deleteProperty(document, 'execCommand');
        }
      }
    },
    10000,
  );
});
