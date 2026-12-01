// Prüft den Collapse-State der echten Merge-Extension nach programmatischen Zuweisungen.
import { getChunks, getOriginalDoc, unifiedMergeView } from '@codemirror/merge';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { describe, expect, it, vi } from 'vitest';
import './nte-code-editor';

// Die Block-Decorations erfassen auch eingeklappte Zeilen außerhalb des Viewports.
function collapsedLines(state: EditorState): number[][] {
  const ranges: number[][] = [];
  for (const decorations of state.facet(EditorView.decorations)) {
    if (typeof decorations === 'function') continue;
    decorations.between(0, state.doc.length, (from, to, decoration) => {
      if (from < to && decoration.spec.block && decoration.spec.widget) {
        ranges.push([state.doc.lineAt(from).number, state.doc.lineAt(to).number]);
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

describe('CodeMirror Unified Diff ohne Nextrap', () => {
  // Der Vergleich trennt die Initialisierung des StateFields von späteren Compartment-Transaktionen.
  function assertCollapsedRanges(margin: number): void {
    const doc = documentWithChanges(7, 22);
    const original = documentWithChanges();
    const extension = unifiedMergeView({
      original, mergeControls: false, collapseUnchanged: { margin, minSize: 1 },
    });
    const direct = EditorState.create({ doc, extensions: extension });
    const compartment = new Compartment();
    const plain = EditorState.create({ doc, extensions: compartment.of([]) });
    const configured = plain.update({ effects: compartment.reconfigure(extension) }).state;
    const expected = [[1, 6 - margin], [8 + margin, 21 - margin], [23 + margin, 30]];
    // Die Momentaufnahmen zeigen auch, ob eine reine Transaktion Collapse-Ranges entfernt.
    expect({
      directChunks: getChunks(direct)?.chunks.length,
      configuredChunks: getChunks(configured)?.chunks.length,
      direct: collapsedLines(direct),
      directAfterTransaction: collapsedLines(direct.update({}).state),
      configured: collapsedLines(configured),
      configuredAfterTransaction: collapsedLines(configured.update({}).state),
    }).toEqual({
      directChunks: 2,
      configuredChunks: 2,
      direct: expected,
      directAfterTransaction: expected,
      configured: expected,
      configuredAfterTransaction: expected,
    });
  }

  // Bekannter Upstream-Fehler: Bei margin 0 verliert die Reconfiguration angrenzende Bereiche.
  it.fails('keeps all collapsed ranges with margin 0 (known CodeMirror bug)', () => {
    assertCollapsedRanges(0);
  });

  // Der produktive Kontext von einer Zeile muss alle Bereiche korrekt einklappen.
  it('keeps all collapsed ranges with margin 1', () => {
    assertCollapsedRanges(1);
  });
});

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
        expect(collapsedLines(view.state)).toEqual([[1, 3], [7, 30]]);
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
        expect(collapsedLines(currentView.state)).toEqual([[1, 5], [9, 20], [24, 30]]);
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


// jsdom besitzt keine IndexedDB; der Test simuliert asynchrone Requests und Commit-Events.
function mockPositionDatabase() {
  const records = new Map<string, unknown>();
  const database = {
    objectStoreNames: { contains: () => false },
    createObjectStore: vi.fn(),
    close: vi.fn(),
    transaction: () => {
      const transaction = {
        oncomplete: undefined as (() => void) | undefined,
        objectStore: () => ({
          get: (key: string) => {
            const request = { result: undefined as unknown, onsuccess: undefined as (() => void) | undefined };
            setTimeout(() => {
              request.result = records.get(key);
              request.onsuccess?.();
            }, 0);
            return request;
          },
          put: (position: unknown, key: string) => {
            setTimeout(() => {
              records.set(key, position);
              transaction.oncomplete?.();
            }, 0);
          },
        }),
      };
      return transaction;
    },
  };
  const open = vi.fn(() => {
    const request = {
      result: database,
      onupgradeneeded: undefined as (() => void) | undefined,
      onsuccess: undefined as (() => void) | undefined,
    };
    setTimeout(() => {
      request.onupgradeneeded?.();
      request.onsuccess?.();
    }, 0);
    return request;
  });
  vi.stubGlobal('indexedDB', { open });
  return { records, open };
}

describe('NteCodeEditor IndexedDB positions', () => {
  it('restores independent keys, multiple ranges, scroll and new instances', async () => {
    const { records, open } = mockPositionDatabase();
    const internals = vi.spyOn(HTMLElement.prototype, 'attachInternals').mockReturnValue({
      setFormValue: vi.fn(),
    } as unknown as ElementInternals);
    const originalExecCommand = Object.getOwnPropertyDescriptor(document, 'execCommand');
    if (typeof document.execCommand !== 'function') {
      Object.defineProperty(document, 'execCommand', { configurable: true, value: () => false });
    }
    const a = 'spec-a';
    const b = 'spec-b';
    const editor = document.createElement('nte-code-editor');
    const reopened = document.createElement('nte-code-editor');
    const settle = async () => {
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    };
    try {
      editor.stateKey = 'spec-a';
      editor.language = 'text';
      editor.value = '0123456789';
      document.body.append(editor);
      await vi.waitFor(() => expect(editor.editorView).toBeDefined(), { timeout: 5000 });
      await vi.waitFor(() => expect(open).toHaveBeenCalledWith('nextrap-code-editor', 1));
      await settle();
      await settle();
      const { EditorSelection } = await import('@codemirror/state');
      const view = editor.editorView!;
      const selection = EditorSelection.create([EditorSelection.range(1, 3), EditorSelection.cursor(7)], 1);
      view.dispatch({ selection });
      view.scrollDOM.scrollTop = 42;
      view.scrollDOM.scrollLeft = 12;
      view.scrollDOM.dispatchEvent(new Event('scroll'));
      await vi.waitFor(() => expect(records.get(a)).toMatchObject({ selection: selection.toJSON(), top: 42, left: 12 }));

      editor.value = 'another file';
      editor.stateKey = 'spec-b';
      await editor.updateComplete;
      await settle();
      expect(view.state.selection.main.head).toBe(0);
      view.dispatch({ selection: { anchor: 4 } });
      await vi.waitFor(() => expect(records.get(b)).toMatchObject({ selection: { ranges: [{ head: 4 }] } }));

      editor.stateKey = 'spec-a';
      editor.value = '0123456789';
      await editor.updateComplete;
      await settle();
      await vi.waitFor(() => expect(view.state.selection.eq(selection)).toBe(true));
      await vi.waitFor(() => expect(view.scrollDOM.scrollTop).toBe(42));
      expect(view.scrollDOM.scrollLeft).toBe(12);
      editor.remove();

      reopened.stateKey = 'spec-a';
      reopened.value = '0123456789';
      document.body.append(reopened);
      await vi.waitFor(() => expect(reopened.editorView?.state.selection.eq(selection)).toBe(true), { timeout: 5000 });
      await settle();
      reopened.value = '01';
      await reopened.updateComplete;
      await settle();
      expect(reopened.editorView!.state.selection.main.head).toBeLessThanOrEqual(2);
      reopened.stateKey = '';
      await reopened.updateComplete;
      await settle();
      const stored = records.get(a);
      reopened.editorView!.dispatch({ selection: { anchor: 0 } });
      await settle();
      expect(records.get(a)).toBe(stored);
      expect(open).toHaveBeenCalledTimes(1);
    } finally {
      editor.remove();
      reopened.remove();
      vi.unstubAllGlobals();
      internals.mockRestore();
      if (originalExecCommand) Object.defineProperty(document, 'execCommand', originalExecCommand);
      else Reflect.deleteProperty(document, 'execCommand');
    }
  }, 10000);
});
