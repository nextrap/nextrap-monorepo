// CodeMirror stellt den Editor; Nextrap ergänzt Lifecycle, Formularwert und Theme-API.
type MergeView = import('@codemirror/merge').MergeView;
import type { MergeConfig } from '@codemirror/merge';
import type { EditorStateConfig, Extension, StateEffect } from '@codemirror/state';
type Compartment = import('@codemirror/state').Compartment;
type EditorState = import('@codemirror/state').EditorState;
import type { ViewUpdate } from '@codemirror/view';
type EditorView = import('@codemirror/view').EditorView;
import { nextrap_element } from '@nextrap/nt-core';
import type { PropertyValues } from 'lit';
import { html, unsafeCSS } from 'lit';
import type {
  CodeEditorDiffMode,
  CodeEditorDiffOrientation,
  CodeEditorHtmlElement,
  CodeEditorLanguage,
  CodeEditorInlineCompletionCallback,
  CodeEditorInlineEditCallback,
  CodeEditorRevertControls,
} from '../../lib/types';
import style from './nte-code-editor.scss?inline';

// Geteilte Bindungen werden erst nach dem dynamischen Import verwendet.
let { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap,
  defaultKeymap, history, historyField, historyKeymap, indentWithTab,
  bracketMatching, codeFolding, foldAllCode, foldGutter, foldKeymap,
  indentOnInput, syntaxHighlighting, unfoldAllCode,
  MergeView, unifiedMergeView,
  Compartment, EditorState, Transaction, drawSelection, dropCursor,
  EditorView, highlightActiveLine, highlightActiveLineGutter,
  highlightSpecialChars, keymap, lineNumbers, rectangularSelection, createLanguageSupport,
  assignedValue, tokenHighlighting, aiExtensions, triggerEdit,
} = {} as typeof import('../../lib/codemirror-runtime');
let runtimeRequest: Promise<void> | undefined;
let EditorSelection: typeof import('@codemirror/state').EditorSelection;

type EditorPosition = {
  selection: { ranges: { anchor: number; head: number }[]; main: number };
  top: number;
  left: number;
  originalLeft: number;
};

// Alle Editor-Instanzen teilen eine lazy geöffnete Datenbank pro Origin.
const positionStore = 'positions';
let positionDatabase: Promise<IDBDatabase> | undefined;

function openPositionDatabase(): Promise<IDBDatabase> {
  if (!positionDatabase) {
    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nextrap-code-editor', 1);
      let blocked = false;
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(positionStore))
          request.result.createObjectStore(positionStore);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        blocked = true;
        reject(new Error('IndexedDB nextrap-code-editor: opening blocked'));
      };
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) {
          db.close();
          return;
        }
        // Andere Tabs dürfen die Datenbank aktualisieren; danach wird neu geöffnet.
        db.onversionchange = () => {
          db.close();
          if (positionDatabase === opening) positionDatabase = undefined;
        };
        db.onclose = () => {
          if (positionDatabase === opening) positionDatabase = undefined;
        };
        resolve(db);
      };
    });
    positionDatabase = opening;
    void opening.catch(() => {
      if (positionDatabase === opening) positionDatabase = undefined;
    });
  }
  return positionDatabase;
}

// Ein Dokument-Key adressiert genau einen Datensatz; keine JSON-Serialisierung nötig.
async function readPosition(key: string): Promise<EditorPosition | undefined> {
  const db = await openPositionDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(positionStore, 'readonly');
    const request = transaction.objectStore(positionStore).get(key);
    transaction.onabort = () => reject(transaction.error);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result as EditorPosition | undefined);
  });
}

// Schreibtransaktionen aktualisieren den Datensatz atomar, auch über mehrere Instanzen hinweg.
async function writePosition(key: string, position: EditorPosition): Promise<void> {
  const db = await openPositionDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(positionStore, 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    transaction.objectStore(positionStore).put(position, key);
  });
}

// Gleichzeitige Instanzen teilen den Import; fehlgeschlagene Imports bleiben wiederholbar.
async function loadRuntime(): Promise<void> {
  runtimeRequest ??= (async () => {
    try {
      const runtime = await import('../../lib/codemirror-runtime');
      ({ EditorSelection } = await import('@codemirror/state'));
    ({ autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap,
      defaultKeymap, history, historyField, historyKeymap, indentWithTab,
      bracketMatching, codeFolding, foldAllCode, foldGutter, foldKeymap,
      indentOnInput, syntaxHighlighting, unfoldAllCode,
      MergeView, unifiedMergeView,
      Compartment, EditorState, Transaction, drawSelection, dropCursor,
      EditorView, highlightActiveLine, highlightActiveLineGutter,
      highlightSpecialChars, keymap, lineNumbers, rectangularSelection, createLanguageSupport,
      assignedValue, tokenHighlighting, aiExtensions, triggerEdit } = runtime);
    } catch (error) {
      runtimeRequest = undefined;
      throw error;
    }
  })();
  await runtimeRequest;
}

// value bleibt die Arbeitsfassung, auch wenn der Vergleich zwei Editoren anzeigt.
export class NteCodeEditor extends nextrap_element({ logging: false }) {
  // Eine Fehlermeldung ersetzt nur die Ansicht; Code und Undo-State bleiben erhalten.
  errorMessage = '';
  errorDescription = '';

  static formAssociated = true;
  static override styles = unsafeCSS(style);
  static override properties = {
    value: { attribute: false, noAccessor: true },
    stateKey: { type: String, attribute: 'state-key' },
    language: { type: String },
    folding: {
      converter: {
        fromAttribute: (value: string | null) => value !== 'false',
        toAttribute: (value: boolean) => String(value),
      },
      reflect: true,
    },
    disabled: { type: Boolean, reflect: true },
    readOnly: { type: Boolean, attribute: 'readonly', reflect: true },
    label: { type: String },
    errorMessage: { type: String, attribute: 'error-message' },
    errorDescription: { type: String, attribute: 'error-description' },
    htmlElements: { attribute: false },
    classNames: { attribute: false },
    originalValue: { attribute: false },
    oldValue: { attribute: false, noAccessor: true },
    header: { type: Boolean, reflect: true },
    singleVersion: { state: true },
    viewMode: { type: String, attribute: 'view-mode' },
    diffMode: { type: String, attribute: 'diff-mode', reflect: true },
    diffOrientation: {
      type: String,
      attribute: 'diff-orientation',
      reflect: true,
    },
    revertControls: {
      type: String,
      attribute: 'revert-controls',
      reflect: true,
    },
    extensions: { attribute: false },
    inlineCompletion: { attribute: false },
    inlineEdit: { attribute: false },
    inlineCompletionAutomatic: { type: Boolean, attribute: false },
    inlineCompletionDelay: { type: Number, attribute: false },
    inlineEditKey: { attribute: false },
  };

  // Das value-Attribut ist der Reset-Wert; die Property ist der aktuelle Formularwert.
  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'value'];
  }

  // Ohne Key bleibt die bisherige, instanzgebundene Positionsverwaltung aktiv.
  stateKey = '';
  language: CodeEditorLanguage = 'html';
  folding = true;
  disabled = false;
  readOnly = false;
  label = 'Code editor';
  htmlElements: readonly CodeEditorHtmlElement[] = [];
  classNames: readonly string[] = [];
  originalValue: string | undefined;
  header = false;
  // Neue Instanzen starten mit der vollständigen aktuellen Seite; Diffs werden manuell gewählt.
  private singleVersion: 'original' | 'current' | undefined = 'current';
  diffMode: CodeEditorDiffMode = 'unified';
  diffOrientation: CodeEditorDiffOrientation = 'original-first';
  revertControls: CodeEditorRevertControls = 'original-to-modified';
  extensions: Extension = [];

  // Ohne Callback bleibt die jeweilige KI-Funktion vollständig deaktiviert.
  inlineCompletion?: CodeEditorInlineCompletionCallback;
  inlineEdit?: CodeEditorInlineEditCallback;
  inlineCompletionAutomatic = true;
  inlineCompletionDelay = 400;
  inlineEditKey = 'Mod-k';

  // Compartments erlauben Konfigurationswechsel ohne Verlust von Cursor und Undo-History.
  #language!: Compartment;
  #folding!: Compartment;
  #editing!: Compartment;
  #extensions!: Compartment;
  #diff!: Compartment;
  #ai!: Compartment;
  #initializing = false;
  readonly #internals = this.attachInternals();
  #view?: EditorView;
  #merge?: MergeView;
  #preview?: EditorView;
  #savedState?: EditorState;
  #savedOriginalState?: EditorState;
  #savedSplit = false;
  #savedScroll = { top: 0, left: 0, originalLeft: 0 };
  #activeStateKey = '';
  #sessionPosition?: EditorPosition;
  #sessionNeedsRestore = false;
  #sessionRestoring = false;
  #sessionRestoreVersion = 0;
  #value = '';
  #dirtyValue = false;
  #committedValue = '';
  #formDisabled = false;
  #diffOriginal: string | undefined;

  // Die Property ist unmittelbar lesbar, auch vor dem ersten Rendern oder ohne Verbindung.
  get value(): string {
    return this.#value;
  }

  // Wie bei textarea erzeugt eine Zuweisung weder input noch change.
  set value(value: string) {
    this.#setValue(String(value ?? ''), true);
  }

  // oldValue ist ein Alias für die bestehende Vergleichsbasis; null deaktiviert den Vergleich.
  get oldValue(): string | null {
    return this.originalValue ?? null;
  }

  set oldValue(value: string | null | undefined) {
    this.originalValue = value ?? undefined;

  }

  // name und form werden direkt durch ElementInternals mit dem Formular verbunden.
  get name(): string {
    return this.getAttribute('name') ?? '';
  }

  // Eine Namensänderung ist sofort auch in new FormData(form) sichtbar.
  set name(value: string) {
    this.setAttribute('name', value);
  }

  // Der Browser berücksichtigt auch das form-Attribut und deaktivierte Fieldsets.
  get form(): HTMLFormElement | null {
    return this.#internals.form;
  }

  // defaultValue folgt dem value-Attribut, unabhängig von zwischenzeitlichen Eingaben.
  get defaultValue(): string {
    return this.getAttribute('value') ?? '';
  }

  // Ein unberührter Editor übernimmt neue Defaults; ein bearbeiteter erst beim Reset.
  set defaultValue(value: string) {
    this.setAttribute('value', value);
  }

  // Die aktive View gehört auch im Split-Modus immer zur bearbeitbaren Arbeitsfassung.
  get editorView(): EditorView | undefined {
    return this.#view;
  }

  // Im Split-Modus sind beide CodeMirror-Views für gezielte Erweiterungen erreichbar.
  get mergeView(): MergeView | undefined {
    return this.#merge;
  }

  // Der Parent verarbeitet seine reaktiven Attribute; value behält native Reset-Semantik.
  override attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null,
  ): void {
    super.attributeChangedCallback(name, oldValue, newValue);
    if (name === 'value' && !this.#dirtyValue) {
      this.#setValue(newValue ?? '', false);
    }
  }

  // Eine wieder eingehängte Komponente erzeugt eine neue View mit dem gesicherten State.
  override connectedCallback(): void {
    super.connectedCallback();
    this.#internals.setFormValue(this.#value);
    if (this.hasUpdated) this.requestUpdate();
  }

  // DOM-Listener und Observer der View werden entfernt; Dokument und History bleiben erhalten.
  override disconnectedCallback(): void {
    this.#destroyEditor();
    super.disconnectedCallback();
  }

  // Lit besitzt nur den Mount-Punkt; CodeMirror verwaltet dessen interne DOM-Knoten.
  protected override render() {
    const hasOriginal = this.oldValue !== null;
    const showOriginal = hasOriginal && this.singleVersion === 'original';
    return html`${super.render()}
      ${this.errorMessage ? html`<div id="error" part="editor error" role="status">
        <div><strong part="error-message">${this.errorMessage}</strong>
          <div part="error-description">${this.errorDescription}</div></div>
      </div>` : null}
      <div ?hidden=${showOriginal || !!this.errorMessage}>
        <div
          id="editor"
          part="container"
          @input=${this.#stopInnerEvent}
          @change=${this.#stopInnerEvent}
        ></div>
      </div>
      <div id="original-preview" ?hidden=${!showOriginal || !!this.errorMessage}></div>
      <slot NO-DEFAULT-SLOT></slot>`;
  }

  // Externe Steuerelemente wählen die Ansicht, ohne den Inhalt zu ersetzen.
  get viewMode(): 'page' | CodeEditorDiffMode {
    return this.singleVersion !== undefined ? 'page' : this.diffMode;
  }

  set viewMode(mode: 'page' | CodeEditorDiffMode) {
    if (mode === 'page') this.#toggleVersion();
    else if (mode === 'unified' || mode === 'side-by-side') this.#selectDiff(mode);
  }

  // Die Ansichtswechsel verändern weder das Original noch den aktuellen Formularwert.
  #selectDiff(mode: CodeEditorDiffMode): void {
    this.singleVersion = undefined;
    this.diffMode = mode;
  }

  // Der Seitenmodus zeigt die bearbeitbare aktuelle Fassung ohne Vergleich.
  #toggleVersion(): void {
    this.singleVersion = 'current';
  }

  // Wertänderungen lassen die Konfiguration unangetastet; nur geänderte Optionen werden ersetzt.
  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!this.isConnected) return;
    if (!this.#language) {
      void this.#initialize();
      return;
    }
    const split = this.singleVersion === undefined &&
      this.diffMode === 'side-by-side' && this.originalValue !== undefined;
    if (this.#view && Boolean(this.#merge) !== split) this.#destroyEditor();
    const created = !this.#view;
    if (created) this.#createEditor(split);
    this.#configure(changed, created);
    this.#configurePreview(changed);
    if (!this.stateKey) {
      this.#activeStateKey = '';
      this.#sessionPosition = undefined;
      this.#sessionNeedsRestore = false;
      this.#sessionRestoring = false;
      this.#sessionRestoreVersion++;
    } else if (created || this.#activeStateKey !== this.stateKey || this.#sessionNeedsRestore ||
        changed.has('singleVersion') || changed.has('diffMode') || changed.has('errorMessage')) {
      void this.#restoreSession();
    }
    if (changed.has('singleVersion')) this.#view?.requestMeasure();
  }

  // Während des Imports gelten die aktuellen Properties; entfernte Instanzen erzeugen keine View.
  async #initialize(): Promise<void> {
    if (this.#initializing) return;
    this.#initializing = true;
    try {
      await loadRuntime();
      if (!this.isConnected) return;
      this.#language = new Compartment();
      this.#folding = new Compartment();
      this.#editing = new Compartment();
      this.#extensions = new Compartment();
      this.#diff = new Compartment();
      this.#ai = new Compartment();
      this.requestUpdate();
    } finally {
      this.#initializing = false;
    }
  }

  // Fokus wird in das eigentliche Textfeld delegiert, nicht auf den äußeren Host.
  override focus(options?: FocusOptions): void {
    if (this.disabled || this.#formDisabled) return;
    if (this.#preview) this.#preview.contentDOM.focus(options);
    else if (this.#view) this.#view.contentDOM.focus(options);
    else super.focus(options);
  }

  // Öffentliche Folding-Aktionen respektieren die ausgeschaltete Folding-Funktion.
  foldAll(): boolean {
    return Boolean(this.folding && this.#view && foldAllCode(this.#view));
  }

  // Beim deaktivierten Folding kann kein Befehl die entfernte Erweiterung reaktivieren.
  unfoldAll(): boolean {
    return Boolean(this.folding && this.#view && unfoldAllCode(this.#view));
  }

  // Öffnet die Anweisung für die aktuelle Auswahl in der Arbeitsfassung.
  triggerInlineEdit(): boolean {
    return Boolean(this.singleVersion !== 'original' && this.#view && this.inlineEdit && !this.disabled && !this.#formDisabled &&
      !this.readOnly && triggerEdit(this.#view));
  }

  // Ein nativer form.reset() stellt den Default ohne synthetische Nutzereingabe wieder her.
  formResetCallback(): void {
    this.#dirtyValue = false;
    this.#setValue(this.defaultValue, false);
  }

  // Deaktivierte Fieldsets und das disabled-Attribut sperren auch die CodeMirror-View.
  formDisabledCallback(disabled: boolean): void {
    const previous = this.#formDisabled;
    this.#formDisabled = disabled;
    this.requestUpdate('formDisabled', previous);
  }

  // Browser-Wiederherstellung verwendet denselben stillen Wertpfad wie die öffentliche API.
  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.#setValue(state, true);
  }

  // Native Contenteditable-Ereignisse werden durch genau ein synchronisiertes Host-Event ersetzt.
  #stopInnerEvent(event: Event): void {
    event.stopPropagation();
  }

  // Neuer Inhalt beendet die Fehleransicht, auch bei identischem oder leerem Wert.
  // CodeMirror und Formularwert verwenden normalisierte Zeilenumbrüche.
  #setValue(value: string, dirty: boolean): void {
    this.errorMessage = '';
    this.errorDescription = '';
    const next = value.replace(/\r\n?/g, '\n');
    const previous = this.#value;
    this.#dirtyValue = dirty || this.#dirtyValue;
    this.#value = next;
    this.#committedValue = next;
    this.#internals.setFormValue(next);
    if (this.#view && this.#view.state.doc.toString() !== next) {
      // Den alten Dateizustand sichern, bevor die synchrone Wertzuweisung ihn verändert.
      if (this.#activeStateKey || this.stateKey) {
        if (this.stateKey === this.#activeStateKey) this.#saveSession();
        this.#sessionNeedsRestore = true;
        this.#sessionRestoreVersion++;
      }
      // Ein vollständig ersetztes Dokument benötigt neue Collapse-Ranges.
      const hadDiff = this.#diffOriginal !== undefined;
      if (hadDiff) this.#resetDiff();
      this.#view.dispatch({
        changes: { from: 0, to: this.#view.state.doc.length, insert: next },
        annotations: [
          assignedValue.of(true),
          Transaction.addToHistory.of(false),
        ],
      });
      if (hadDiff) this.#configureDiff();
    }
    this.requestUpdate('value', previous);
  }

  // MergeView verwaltet und entfernt beide Views gemeinsam.
  #destroyEditor(): void {
    this.#preview?.destroy();
    this.#preview = undefined;
    if (!this.#view) return;
    this.#saveSession();
    this.#sessionRestoreVersion++;
    this.#sessionRestoring = false;
    this.#view.scrollDOM.removeEventListener('scroll', this.#saveSession);
    this.#merge?.dom.removeEventListener('scroll', this.#saveSession);
    this.#merge?.a.scrollDOM.removeEventListener('scroll', this.#saveSession);
    // KI-Vorschau und laufende Requests gehören nicht zum gespeicherten EditorState.
    this.#view.dispatch({ effects: this.#ai.reconfigure([]) });
    this.#savedState = this.#view.state;
    this.#savedSplit = Boolean(this.#merge);
    this.#savedScroll = {
      top: (this.#merge?.dom ?? this.#view.scrollDOM).scrollTop,
      left: this.#view.scrollDOM.scrollLeft,
      originalLeft: this.#merge?.a.scrollDOM.scrollLeft ?? 0,
    };
    if (this.#merge) {
      this.#savedOriginalState = this.#merge.a.state;
      this.#merge.destroy();
      this.#merge = undefined;
    } else {
      this.#view.destroy();
    }
    this.#view = undefined;
  }

  // Zwischen Disconnect und Reconnect gesetzte Werte mappen auch Auswahl und History.
  #restoreState(
    state: EditorState | undefined,
    doc: string,
  ): EditorState | undefined {
    if (!state || state.doc.toString() === doc) return state;
    return state.update({
      changes: { from: 0, to: state.doc.length, insert: doc },
      annotations: [assignedValue.of(true), Transaction.addToHistory.of(false)],
    }).state;
  }

  // Nur öffentliche Zustände übernehmen: MergeView benötigt eigene Diff-Felder und Dispatches.
  #stateConfig(original: boolean, saved?: EditorState): EditorStateConfig {
    const doc = original
      ? (this.originalValue ?? '').replace(/\r\n?/g, '\n')
      : this.#value;
    const state = this.#restoreState(saved, doc);
    const savedHistory = state?.field(historyField, false);
    return {
      doc,
      selection: state?.selection,
      extensions: [
        this.#baseExtensions(original),
        savedHistory === undefined ? [] : historyField.init(() => savedHistory),
      ],
    };
  }

  // A bleibt das Original, B die Arbeitsfassung; die visuelle Reihenfolge ist davon unabhängig.
  #createEditor(split: boolean): void {
    const parent = this.renderRoot.querySelector<HTMLElement>('#editor')!;
    const root = this.renderRoot as ShadowRoot;
    if (split) {
      this.#diffOriginal = undefined;
      this.#merge = new MergeView({
        a: this.#stateConfig(true, this.#savedOriginalState),
        b: this.#stateConfig(false, this.#savedState),
        ...this.#mergeOptions(),
        parent,
        root,
      });
      this.#view = this.#merge.b;
      this.#merge.dom.setAttribute('part', 'editor merge-view');
      this.#merge.a.dom.setAttribute('part', 'original-editor');
      this.#view.dom.setAttribute('part', 'modified-editor');
      this.#savedOriginalState = undefined;
    } else {
      let saved = this.#savedSplit ? undefined : this.#savedState;
      // Auch Wertzuweisungen während eines Disconnects benötigen frische Collapse-Ranges.
      if (saved && this.#diffOriginal !== undefined && saved.doc.toString() !== this.#value) {
        saved = saved.update({ effects: this.#diff.reconfigure([]) }).state;
        this.#diffOriginal = undefined;
      }
      let state = this.#restoreState(saved, this.#value);
      if (!state) {
        this.#diffOriginal = undefined;
        state = EditorState.create(this.#stateConfig(false, this.#savedState));
      }
      this.#view = new EditorView({ state, parent, root });
      this.#view.dom.setAttribute('part', 'editor');
    }
    this.#savedState = undefined;
    const view = this.#view;
    const scroll = this.#savedScroll;
    view.scrollDOM.addEventListener('scroll', this.#saveSession);
    this.#merge?.dom.addEventListener('scroll', this.#saveSession);
    this.#merge?.a.scrollDOM.addEventListener('scroll', this.#saveSession);
    if (this.stateKey) return;
    view.requestMeasure({
      read: () => null,
      write: () => {
        if (this.#view !== view || this.stateKey) return;
        (this.#merge?.dom ?? view.scrollDOM).scrollTop = scroll.top;
        view.scrollDOM.scrollLeft = scroll.left;
        if (this.#merge) this.#merge.a.scrollDOM.scrollLeft = scroll.originalLeft;
      },
    });
  }

  // Nur Positionen der Arbeitsfassung speichern, niemals Dokumentinhalt oder Undo-History.
  #saveSession = (): void => {
    const view = this.#view;
    if (!view || !this.stateKey || this.stateKey !== this.#activeStateKey ||
        this.#sessionNeedsRestore || this.#sessionRestoring || this.errorMessage ||
        this.singleVersion === 'original') return;
    const position: EditorPosition = {
      selection: view.state.selection.toJSON(),
      top: (this.#merge?.dom ?? view.scrollDOM).scrollTop,
      left: view.scrollDOM.scrollLeft,
      originalLeft: this.#merge?.a.scrollDOM.scrollLeft ?? this.#sessionPosition?.originalLeft ?? 0,
    };
    const previous = this.#sessionPosition;
    // Unveränderte Auswahl/Scrollwerte erzeugen keine weitere Schreibtransaktion.
    if (previous && previous.top === position.top && previous.left === position.left &&
        previous.originalLeft === position.originalLeft &&
        view.state.selection.eq(EditorSelection.fromJSON(previous.selection))) return;
    this.#sessionPosition = position;
    const key = this.stateKey;
    void writePosition(key, position).catch(error => {
      // Gesperrte Datenbank oder überschrittene Quota dürfen die Bearbeitung nicht unterbrechen.
      console.warn('nte-code-editor: could not write IndexedDB position', key, error);
    });
  };

  // Ein neuer Key lädt seine eigene Auswahl; veraltete Offsets werden auf die Dokumentlänge begrenzt.
  async #restoreSession(): Promise<void> {
    const view = this.#view!;
    const key = this.stateKey;
    if (this.errorMessage || this.singleVersion === 'original') {
      this.#sessionRestoreVersion++;
      this.#sessionRestoring = false;
      this.#sessionNeedsRestore = true;
      return;
    }
    const version = ++this.#sessionRestoreVersion;
    this.#sessionNeedsRestore = false;
    this.#sessionRestoring = true;
    if (key !== this.#activeStateKey) {
      this.#activeStateKey = key;
      this.#sessionPosition = undefined;
      // Bis zum asynchronen Lesen darf keine Auswahl des vorherigen Dokuments sichtbar bleiben.
      view.dispatch({
        selection: EditorSelection.single(0),
        annotations: [assignedValue.of(true), Transaction.addToHistory.of(false)],
      });
    }
    if (!this.#sessionPosition) {
      let position: EditorPosition | undefined;
      try {
        const stored = await readPosition(key);
        if (stored && [stored.top, stored.left, stored.originalLeft].every(Number.isFinite) &&
            Array.isArray(stored.selection?.ranges) && stored.selection.ranges.length > 0 &&
            Number.isInteger(stored.selection.main) && stored.selection.main >= 0 &&
            stored.selection.main < stored.selection.ranges.length &&
            stored.selection.ranges.every(range =>
              Number.isSafeInteger(range.anchor) && Number.isSafeInteger(range.head))) {
          EditorSelection.fromJSON(stored.selection);
          position = stored;
        }
      } catch (error) {
        console.warn('nte-code-editor: could not read IndexedDB position', key, error);
      }
      // Ein schneller Datei-/Ansichtswechsel oder eine neuere Eingabe entwertet den Read.
      if (this.#view !== view || this.stateKey !== key || this.#sessionRestoreVersion !== version) return;
      this.#sessionPosition = position;
    }
    const position = this.#sessionPosition;
    const clamp = (offset: number) => Math.max(0, Math.min(view.state.doc.length, offset));
    let selection = EditorSelection.single(0);
    if (position) {
      const saved = EditorSelection.fromJSON(position.selection);
      selection = EditorSelection.create(saved.ranges.map(range =>
        EditorSelection.range(clamp(range.anchor), clamp(range.head))), saved.mainIndex);
    }
    view.dispatch({ selection, annotations: [assignedValue.of(true), Transaction.addToHistory.of(false)] });
    // CodeMirror muss zuerst die neue Ansicht vermessen; ein neuer Key entwertet alte Messungen.
    view.requestMeasure({
      read: () => null,
      write: () => {
        if (this.#view !== view || this.stateKey !== key || this.#sessionRestoreVersion !== version) return;
        (this.#merge?.dom ?? view.scrollDOM).scrollTop = position?.top ?? 0;
        view.scrollDOM.scrollLeft = position?.left ?? 0;
        if (this.#merge) this.#merge.a.scrollDOM.scrollLeft = position?.originalLeft ?? 0;
        this.#sessionRestoring = false;
      },
    });
  }

  // Die Standardfunktionen werden einzeln eingebunden, damit Folding vollständig abschaltbar ist.
  #baseExtensions(original: boolean): Extension {
    // Die Linux-Primärauswahl darf eine Mitteltasten-Markiergeste nicht überschreiben.
    // Der Zustand gehört zur einzelnen View und endet mit der nächsten Eingabegeste.
    let middleStart: { x: number; y: number } | null = null;
    let middleDragged = false;
    const trackMiddleDrag = (event: MouseEvent): void => {
      if (middleStart && (Math.abs(event.clientX - middleStart.x) > 4
        || Math.abs(event.clientY - middleStart.y) > 4)) middleDragged = true;
    };
    const suppressMiddlePaste = (event: Event): boolean => {
      if (!middleDragged) return false;
      event.preventDefault();
      return true;
    };
    return [
      EditorView.domEventObservers({
        mousedown: (event) => {
          middleStart = event.button === 1 ? { x: event.clientX, y: event.clientY } : null;
          middleDragged = false;
        },
        mousemove: (event) => {
          if (event.buttons & 4) trackMiddleDrag(event);
        },
        mouseup: (event) => {
          if (event.button === 1) trackMiddleDrag(event);
        },
        keydown: () => { middleStart = null; middleDragged = false; },
        blur: () => { middleStart = null; middleDragged = false; },
      }),
      EditorView.domEventHandlers({
        auxclick: (event) => {
          if (event.button !== 1) return false;
          trackMiddleDrag(event);
          return suppressMiddlePaste(event);
        },
        paste: (event) => suppressMiddlePaste(event),
        beforeinput: (event) => event.inputType === 'insertFromPaste' && suppressMiddlePaste(event),
      }),
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      drawSelection(),
      // Rechteckige Markierungen erzeugen eine Auswahl pro Zeile.
      EditorState.allowMultipleSelections.of(true),
      rectangularSelection({
        eventFilter: (event) => event.button === 1 || (event.button === 0 && event.altKey),
      }),
      dropCursor(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      autocompletion(),
      highlightActiveLine(),
      syntaxHighlighting(tokenHighlighting),
      keymap.of([
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        ...completionKeymap,
        // Tab und Shift+Tab bearbeiten die Einrückung, statt den Editor zu verlassen.
        indentWithTab,
      ]),
      this.#language.of([]),
      this.#folding.of([]),
      this.#editing.of([]),
      this.#extensions.of([]),
      this.#diff.of([]),
      this.#ai.of([]),
      EditorView.updateListener.of((update) =>
        original ? this.#onOriginalUpdate(update) : this.#onEditorUpdate(update),
      ),
      original
        ? []
        : EditorView.domEventObservers({
            focus: () => {
              this.#committedValue = this.#value;
            },
            blur: () => this.#commitChange(),
          }),
    ];
  }

  // Compartments erhalten die View; insbesondere verändert ein Sprachwechsel nicht den Text.
  #configure(changed: PropertyValues, all: boolean): void {
    this.#configureView(this.#view!, false, changed, all);
    if (!this.#merge) return;
    this.#configureView(this.#merge.a, true, changed, all);
    if (all || changed.has('originalValue')) {
      const original = (this.originalValue ?? '').replace(/\r\n?/g, '\n');
      const view = this.#merge.a;
      if (view.state.doc.toString() !== original) {
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: original },
          annotations: [assignedValue.of(true), Transaction.addToHistory.of(false)],
        });
      }
    }
    if (
      all ||
      changed.has('diffOrientation') ||
      changed.has('revertControls') ||
      changed.has('disabled') ||
      changed.has('readOnly') ||
      changed.has('formDisabled')
    ) {
      this.#merge.reconfigure(this.#mergeOptions());
    }
  }

  // Die Original-Einzelansicht ist eine separate schreibgeschützte View; die Arbeitsfassung bleibt erhalten.
  #configurePreview(changed: PropertyValues): void {
    if (this.singleVersion !== 'original' || this.originalValue === undefined) {
      this.#preview?.destroy();
      this.#preview = undefined;
      return;
    }
    const created = !this.#preview;
    if (!this.#preview) {
      this.#preview = new EditorView({
        state: EditorState.create(this.#stateConfig(true)),
        parent: this.renderRoot.querySelector<HTMLElement>('#original-preview')!,
        root: this.renderRoot as ShadowRoot,
      });
      this.#preview.dom.setAttribute('part', 'editor original-preview');
    }
    const view = this.#preview;
    this.#configureView(view, true, changed, created);
    const original = this.originalValue.replace(/\r\n?/g, '\n');
    if (view.state.doc.toString() !== original) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: original },
        annotations: [assignedValue.of(true), Transaction.addToHistory.of(false)],
      });
    }
  }

  // Sprache und Folding gelten für beide Seiten; Color Picker nur für die editierbare Arbeitsfassung.
  #configureView(
    view: EditorView,
    original: boolean,
    changed: PropertyValues,
    all: boolean,
  ): void {
    const effects: StateEffect<unknown>[] = [];
    if (
      all ||
      changed.has('language') ||
      changed.has('htmlElements') ||
      changed.has('classNames') ||
      changed.has('disabled') ||
      changed.has('readOnly') ||
      changed.has('formDisabled')
    ) {
      effects.push(
        this.#language.reconfigure(
          createLanguageSupport(
            this.language,
            this.htmlElements,
            this.classNames,
            !original && !this.disabled && !this.#formDisabled && !this.readOnly,
          ),
        ),
      );
    }
    if (all || changed.has('folding')) {
      effects.push(
        this.#folding.reconfigure(
          this.folding
            ? [codeFolding(), foldGutter(), keymap.of(foldKeymap)]
            : [],
        ),
      );
    }
    if (
      all ||
      changed.has('disabled') ||
      changed.has('readOnly') ||
      changed.has('formDisabled') ||
      changed.has('label')
    ) {
      const disabled = this.disabled || this.#formDisabled;
      const readOnly = original || disabled || this.readOnly;
      const role = original ? 'original' : 'modified';
      effects.push(
        this.#editing.reconfigure([
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!disabled && !original),
          EditorView.contentAttributes.of({
            part: this.#merge ? `content ${role}-content` : 'content',
            'aria-label': this.#merge || original
              ? `${this.label} – ${original ? 'Original' : 'Arbeitsfassung'}`
              : this.label,
            'aria-multiline': 'true',
            'aria-disabled': String(disabled),
            'aria-readonly': String(readOnly),
            tabindex: disabled ? '-1' : '0',
          }),
        ]),
      );
    }
    if (!original && (all || changed.has('extensions')))
      effects.push(this.#extensions.reconfigure(this.extensions));
    // KI-Extensions laufen nur auf der editierbaren Arbeitsfassung.
    if (!original && (all || changed.has('inlineCompletion') || changed.has('inlineEdit') ||
        changed.has('inlineCompletionAutomatic') || changed.has('inlineCompletionDelay') ||
        changed.has('inlineEditKey') || changed.has('language') ||
        changed.has('disabled') || changed.has('readOnly') || changed.has('formDisabled'))) {
      const canEdit = () => this.isConnected && !this.disabled && !this.#formDisabled && !this.readOnly;
      const completion = this.inlineCompletion;
      const edit = this.inlineEdit;
      effects.push(this.#ai.reconfigure(canEdit() && (completion || edit) ? aiExtensions({
        completion, edit,
        automatic: this.inlineCompletionAutomatic,
        delay: this.inlineCompletionDelay,
        editKey: this.inlineEditKey,
        language: () => this.language,
        canEdit: () => canEdit() && completion === this.inlineCompletion && edit === this.inlineEdit,
      }) : []));
    }
    if (effects.length) view.dispatch({ effects });
    if (!original && !this.#merge && (all || changed.has('originalValue') || changed.has('singleVersion')))
      this.#configureDiff();
    const role = original ? 'original' : 'modified';
    view.scrollDOM.setAttribute(
      'part',
      this.#merge ? `scroller ${role}-scroller` : 'scroller',
    );
    view.dom.querySelector('.cm-gutters')?.setAttribute(
      'part',
      this.#merge ? `gutters ${role}-gutters` : 'gutters',
    );
  }

  // Read-only sperrt auch explizite Übernahmen, unabhängig von deren Richtung.
  #mergeOptions(): MergeConfig {
    const locked = this.disabled || this.#formDisabled || this.readOnly;
    return {
      orientation: this.diffOrientation === 'modified-first' ? 'b-a' : 'a-b',
      revertControls:
        locked || this.revertControls === 'none'
          ? undefined
          : this.revertControls === 'modified-to-original'
            ? 'b-to-a'
            : 'a-to-b',
      renderRevertControl: () => this.#renderRevertControl(),
    };
  }

  // Die Pfeile folgen dem Ziel; CodeMirror übernimmt den zugehörigen Diff-Block.
  #renderRevertControl(): HTMLElement {
    const button = document.createElement('button');
    const toOriginal = this.revertControls === 'modified-to-original';
    const toLeft = toOriginal === (this.diffOrientation !== 'modified-first');
    const label = toOriginal
      ? 'Änderung in das Original übernehmen'
      : 'Änderung durch das Original ersetzen';
    button.type = 'button';
    button.setAttribute('part', 'revert-control');
    button.setAttribute('aria-label', label);
    button.title = label;
    button.textContent = toLeft ? '←' : '→';
    // Sperrt auch den kurzen Zeitraum vor dem nächsten reaktiven Update.
    const guard = (event: Event) => {
      if (
        this.disabled || this.#formDisabled || this.readOnly ||
        this.revertControls === 'none'
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    button.addEventListener('mousedown', guard, { capture: true });
    button.addEventListener('click', guard, { capture: true });
    // CodeMirror hört auf mousedown; Tastatur und Assistenztechnik lösen dagegen click aus.
    button.addEventListener('click', (event) => {
      if (event.detail !== 0) return;
      event.preventDefault();
      button.dispatchEvent(new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
      }));
    });
    return button;
  }

  // Eine separate Transaktion entfernt die alten Merge-StateFields einschließlich Collapse-Ranges.
  #resetDiff(): void {
    if (this.#diffOriginal === undefined) return;
    this.#view!.dispatch({ effects: this.#diff.reconfigure([]) });
    this.#diffOriginal = undefined;
  }

  // Nach einer neuen Baseline oder Wertzuweisung werden alle unveränderten Bereiche neu berechnet.
  #configureDiff(): void {
    const next = this.singleVersion === undefined && this.diffMode === 'unified'
      ? this.originalValue?.replace(/\r\n?/g, '\n')
      : undefined;
    if (next === this.#diffOriginal) return;
    this.#resetDiff();
    if (next === undefined) return;
    this.#view!.dispatch({
      effects: this.#diff.reconfigure(unifiedMergeView({
        original: next,
        mergeControls: false,
        // Eine Kontextzeile verhindert den Verlust angrenzender Collapse-Ranges bei der Reconfiguration.
        collapseUnchanged: { margin: 1, minSize: 1 },
      })),
    });
    this.#diffOriginal = next;
  }

  // Formularwert und Property sind bereits aktuell, wenn ein input-Handler aufgerufen wird.
  #onEditorUpdate(update: ViewUpdate): void {
    // Benutzereingaben haben Vorrang vor noch ausstehenden IndexedDB-Reads und Messungen.
    if (this.#sessionRestoring && !this.#sessionNeedsRestore && this.stateKey === this.#activeStateKey &&
        update.transactions.some(transaction =>
          (transaction.selection !== undefined || transaction.docChanged) && !transaction.annotation(assignedValue))) {
      this.#sessionRestoreVersion++;
      this.#sessionRestoring = false;
    }
    if (update.selectionSet || update.docChanged) this.#saveSession();
    if (!update.docChanged) return;
    const previous = this.#value;
    this.#value = update.state.doc.toString();
    this.#internals.setFormValue(this.#value);
    this.requestUpdate('value', previous);
    if (
      update.transactions.some(
        (transaction) =>
          transaction.docChanged && !transaction.annotation(assignedValue),
      )
    ) {
      this.#dirtyValue = true;
      this.dispatchEvent(
        new InputEvent('input', { bubbles: true, composed: true }),
      );
      if (update.transactions.some((transaction) => transaction.isUserEvent('revert')))
        this.#commitChange();
    }
  }

  // Eine bewusste Übernahme ins Original verändert niemals den Formularwert.
  #onOriginalUpdate(update: ViewUpdate): void {
    if (
      !update.docChanged ||
      !update.transactions.some(
        (transaction) =>
          transaction.docChanged && !transaction.annotation(assignedValue),
      )
    ) return;
    this.originalValue = update.state.doc.toString();
    this.dispatchEvent(new CustomEvent<{ value: string }>('original-change', {
      detail: { value: this.originalValue },
      bubbles: true,
      composed: true,
    }));
  }

  // change schließt eine Bearbeitung beim Blur oder eine blockweise Übernahme ab.
  #commitChange(): void {
    if (this.#committedValue === this.#value) return;
    this.#committedValue = this.#value;
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }
}

// Der öffentliche Import registriert genau dieses Custom Element.
if (!customElements.get('nte-code-editor'))
  customElements.define('nte-code-editor', NteCodeEditor);

// DOM-Abfragen und createElement erhalten den konkreten Property-Vertrag.
declare global {
  interface HTMLElementTagNameMap {
    'nte-code-editor': NteCodeEditor;
  }
}
