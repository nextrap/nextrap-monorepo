import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';

import { AbstractNteInputPlugin } from '../lib/plugin';
import { NTE_INPUT_CONTROL_ID, NTE_INPUT_VALIDATION_ID, type NteInputRenderContext } from '../lib/types';

import style from './default-textarea.scss?inline';

export class DefaultTextareaPlugin extends AbstractNteInputPlugin {
  static readonly types = ['textarea'];

  override getStyleSheet() {
    return style;
  }

  protected get textarea() {
    return this.query<HTMLTextAreaElement>('textarea');
  }

  override getFormElement() {
    return this.textarea;
  }

  override render(context: NteInputRenderContext) {
    const { element } = context;

    return html`
      <textarea
        id=${NTE_INPUT_CONTROL_ID}
        part="textarea"
        rows=${element.getAttribute('rows') ?? '3'}
        name=${element.getAttribute('name') ?? ''}
        .value=${this.normalizeStringValue(this.host.value)}
        placeholder=${element.getAttribute('placeholder') ?? ''}
        aria-describedby=${NTE_INPUT_VALIDATION_ID}
        minlength=${ifDefined(element.getAttribute('minlength') ?? undefined)}
        maxlength=${ifDefined(element.getAttribute('maxlength') ?? undefined)}
        ?disabled=${element.hasAttribute('disabled')}
        ?readonly=${element.hasAttribute('readonly')}
        ?required=${element.hasAttribute('required')}
      ></textarea>
    `;
  }

  override updated() {
    this.clampHeight();
  }

  override onInput() {
    this.host.value = this.textarea?.value ?? '';
    this.clampHeight();
  }

  override getValue() {
    return this.host.value;
  }

  override isValid(): boolean | null {
    return this.textarea?.checkValidity() ?? null;
  }

  // Nur Browser ohne native intrinsische Größenberechnung benötigen eine bevorzugte Höhe aus JavaScript.
  protected clampHeight() {
    const textarea = this.textarea;
    if (!textarea) {
      return;
    }

    const supportsFieldSizing = globalThis.CSS?.supports?.('field-sizing', 'content');
    if (supportsFieldSizing && globalThis.CSS.supports('flex-basis', 'calc-size(auto, size)')) {
      return;
    }

    const styles = getComputedStyle(textarea);
    // Ein explizit deaktiviertes Auto-Grow bleibt auch ohne calc-size() respektiert.
    if (supportsFieldSizing && styles.getPropertyValue('field-sizing') === 'fixed') {
      textarea.style.removeProperty('height');
      return;
    }

    // Die Theme-Werte nur während der Messung als echte Größenlimits auswerten.
    // Danach bleibt die Textarea im Flex-Layout frei, kleiner oder größer zu werden.
    const { flex, minHeight, maxHeight } = textarea.style;
    if (!minHeight && (!styles.minHeight || styles.minHeight === '0px')) {
      textarea.style.minHeight = 'var(--_nte-input-textarea-min-height, 3lh)';
    }
    if (!maxHeight && (!styles.maxHeight || styles.maxHeight === 'none')) {
      textarea.style.maxHeight = 'var(--_nte-input-textarea-max-height, none)';
    }

    // Ohne Flex-Stretch messen, damit eine feste Host-Höhe nicht zur natürlichen Inhaltshöhe wird.
    textarea.style.flex = '0 0 auto';
    textarea.style.height = '0px';
    textarea.style.overflowY = 'hidden';

    const measuredStyles = getComputedStyle(textarea);
    const preferredMin = this.parsePixelValue(measuredStyles.minHeight || minHeight) ?? 0;
    const preferredMax = this.parsePixelValue(measuredStyles.maxHeight || maxHeight) ?? Number.POSITIVE_INFINITY;
    const targetHeight = Math.max(preferredMin, Math.min(textarea.scrollHeight, preferredMax));

    textarea.style.minHeight = minHeight;
    textarea.style.maxHeight = maxHeight;
    textarea.style.flex = flex;
    textarea.style.height = `${targetHeight}px`;
    // Auch nach einer späteren Änderung der Host-Höhe soll der Inhalt scrollbar bleiben.
    textarea.style.overflowY = 'auto';
  }

  protected parsePixelValue(value: string) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
}

export const defaultTextareaPlugin = DefaultTextareaPlugin;
