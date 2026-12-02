import { html } from 'lit';
import { describe, expect, it, vi } from 'vitest';

import '../../../index';
import { AbstractNteInputPlugin } from '../../lib/plugin';
import { NTE_INPUT_CONTROL_ID, NTE_INPUT_VALIDATION_ID, type NteInputValue } from '../../lib/types';
import { NteInput } from './nte-input';

describe('NteInput', () => {
  // Datumsfelder behalten ISO-Werte bei und delegieren Bereichsgrenzen an das native Input.
  it('renders date controls with min/max and synchronizes edited dates', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'date';
    element.value = '2026-06-15';
    element.setAttribute('min', '2026-06-01');
    element.setAttribute('max', '2026-06-30');
    document.body.append(element);
    try {
      await element.updateComplete;
      await element.updateComplete;
      const input = element.shadowRoot!.querySelector('input')!;
      expect(input.type).toBe('date');
      expect(input.value).toBe('2026-06-15');
      expect(input.min).toBe('2026-06-01');
      expect(input.max).toBe('2026-06-30');
      input.value = '2026-05-31';
      expect(input.validity.rangeUnderflow).toBe(true);
      input.value = '2026-07-01';
      expect(input.validity.rangeOverflow).toBe(true);
      input.value = '2026-06-20';
      input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
      expect(element.value).toBe('2026-06-20');
      element.setAttribute('min', '2026-06-21');
      element.requestUpdate();
      await element.updateComplete;
      expect(input.min).toBe('2026-06-21');
      expect(input.validity.rangeUnderflow).toBe(true);
    } finally {
      element.remove();
    }
  });

  // Telefonnummern bleiben String-Werte und nutzen den nativen Telefonfeldtyp.
  it('renders a native telephone input and synchronizes its value', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'tel';
    element.value = '+49 30 1234';
    document.body.append(element);
    try {
      await element.updateComplete;
      await element.updateComplete;
      const input = element.shadowRoot!.querySelector('input')!;
      expect(input.type).toBe('tel');
      expect(input.value).toBe('+49 30 1234');
      input.value = '030 5678';
      input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
      expect(element.value).toBe('030 5678');
    } finally {
      element.remove();
    }
  });

  it('should create an element', () => {
    const element = new NteInput();

    expect(element).toBeInstanceOf(NteInput);
  });

  // Früh registrierte Verbraucher müssen bei jedem Event bereits den aktuellen Wert lesen.
  it.each(['text', 'textarea'])('syncs %s values before external input listeners', async (type) => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    const values: NteInputValue[] = [];
    element.addEventListener('input', () => values.push(element.value));
    document.body.appendChild(element);

    try {
      await element.updateComplete;
      await element.updateComplete;
      const control = element.shadowRoot!.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')!;

      for (const value of ['a', 'ab', 'abc', 'ab', '']) {
        control.value = value;
        control.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
      }

      expect(values).toEqual(['a', 'ab', 'abc', 'ab', '']);
      expect(element.value).toBe('');
    } finally {
      element.remove();
    }
  });

  // Nicht-composed native Änderungen müssen den Host und dessen Eltern genau einmal erreichen.
  it.each(['text', 'textarea'])('forwards native %s change events once with the current value', async (type) => {
    const parent = document.createElement('div');
    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    const values: NteInputValue[] = [];
    const onParentChange = vi.fn();
    element.addEventListener('change', () => values.push(element.value));
    parent.addEventListener('change', onParentChange);
    parent.appendChild(element);
    document.body.appendChild(parent);

    try {
      await element.updateComplete;
      await element.updateComplete;
      const control = element.shadowRoot!.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')!;
      control.value = 'complete';
      control.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
      expect(values).toEqual([]);

      control.dispatchEvent(new Event('change', { bubbles: true }));
      expect(values).toEqual(['complete']);
      expect(onParentChange).toHaveBeenCalledTimes(1);
      expect(onParentChange.mock.calls[0][0].target).toBe(element);

      // Bereits grenzüberschreitende Plugin-Events dürfen nicht erneut ausgesendet werden.
      control.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      expect(values).toEqual(['complete', 'complete']);
      expect(onParentChange).toHaveBeenCalledTimes(2);
    } finally {
      parent.remove();
    }
  });

  it('hides only the label area for select without a label and preserves the control', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'select';
    element.options = [{ value: 'active', label: 'Aktiv' }];
    document.body.appendChild(element);

    try {
      await element.updateComplete;
      await element.updateComplete;

      const field = element.shadowRoot!.querySelector<HTMLElement>('[part="field"]');
      const labelArea = element.shadowRoot!.querySelector<HTMLElement>('[part="label-area"]');
      const control = element.shadowRoot!.querySelector<HTMLElement>('[part="control"]');
      const select = element.shadowRoot!.querySelector('select');

      expect(field).not.toBeNull();
      expect(element.hasAttribute('label')).toBe(false);
      expect(labelArea?.hidden).toBe(true);
      expect(element.shadowRoot!.querySelector<HTMLElement>('[part="label"]')?.hidden).toBe(true);
      expect(control).not.toBeNull();
      expect(select).toBeInstanceOf(HTMLSelectElement);

      element.label = 'Status';
      await element.updateComplete;
      expect(element.shadowRoot!.querySelector<HTMLElement>('[part="label-area"]')?.hidden).toBe(false);

      element.label = '';
      await element.updateComplete;
      expect(element.hasAttribute('label')).toBe(true);
      expect(element.shadowRoot!.querySelector<HTMLElement>('[part="label-area"]')?.hidden).toBe(false);
      const emptyLabel = element.shadowRoot!.querySelector<HTMLElement>('[part="label"]');
      expect(emptyLabel?.hidden).toBe(false);
      expect(emptyLabel?.textContent?.trim()).toBe('');

      // Ein leeres Label reserviert im Standardlayout die erste Spalte;
      // mit compact wird der leere Bereich per Theme-CSS platzsparend ausgeblendet.
      element.classList.add('compact');
      expect(element.shadowRoot!.querySelector<HTMLElement>('[part="label"]')).toBe(emptyLabel);

      element.removeAttribute('label');
      await element.updateComplete;
      expect(element.hasAttribute('label')).toBe(false);
      expect(element.shadowRoot!.querySelector<HTMLElement>('[part="label-area"]')?.hidden).toBe(true);
      expect(element.shadowRoot!.querySelector<HTMLElement>('[part="label"]')?.hidden).toBe(true);
      expect(element.shadowRoot!.querySelector('select')).toBeInstanceOf(HTMLSelectElement);
    } finally {
      element.remove();
    }
  });

  it('renders label and validation message box', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.label = 'E-Mail';
    element.validationMessage = 'Pflichtfeld';
    document.body.appendChild(element);

    await element.updateComplete;

    expect(element.shadowRoot?.getElementById('label')?.textContent?.trim()).toBe('E-Mail');
    expect(element.shadowRoot?.querySelector('[part="validation"]')?.textContent?.trim()).toContain('Pflichtfeld');

    element.remove();
  });

  it('uses shared shadow-dom ids for the built-in label and validation hookup', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'text';
    element.label = 'Name';
    element.validationMessage = 'Pflichtfeld';
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    const label = element.shadowRoot?.getElementById('label');
    const input = element.shadowRoot?.getElementById(NTE_INPUT_CONTROL_ID);

    expect(label?.getAttribute('for')).toBe(NTE_INPUT_CONTROL_ID);
    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(input?.getAttribute('aria-describedby')).toBe(NTE_INPUT_VALIDATION_ID);

    element.remove();
  });

  it('renders plugin html for the matching type', async () => {
    const type = 'spec-text';

    if (!NteInput.getPlugin(type)) {
      class SpecTextPlugin extends AbstractNteInputPlugin {
        static readonly types = [type];

        override render() {
          return html`<input id="plugin-control" />`;
        }
      }

      NteInput.registerPlugin(SpecTextPlugin);
    }

    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    document.body.appendChild(element);

    await element.updateComplete;

    expect(element.shadowRoot?.getElementById('plugin-control')).toBeInstanceOf(HTMLInputElement);

    element.remove();
  });

  it('syncs the outer label with the plugin control id', async () => {
    const type = 'spec-control-id';

    if (!NteInput.getPlugin(type)) {
      class SpecControlIdPlugin extends AbstractNteInputPlugin {
        static readonly types = [type];

        protected get input() {
          return this.host.shadowRoot?.querySelector<HTMLInputElement>('#plugin-control') ?? null;
        }

        override getFormElement() {
          return this.input;
        }

        override render() {
          return html`<input id="plugin-control" />`;
        }
      }

      NteInput.registerPlugin(SpecControlIdPlugin);
    }

    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    element.label = 'Custom';
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    expect(element.shadowRoot?.getElementById('label')?.getAttribute('for')).toBe('plugin-control');

    element.remove();
  });

  it('injects plugin styles into the shared shadow root', async () => {
    const type = 'spec-styles';

    if (!NteInput.getPlugin(type)) {
      class SpecStyledPlugin extends AbstractNteInputPlugin {
        static readonly types = [type];

        override getStyleSheet() {
          return '#plugin-control { color: red; }';
        }

        override render() {
          return html`<input id="plugin-control" />`;
        }
      }

      NteInput.registerPlugin(SpecStyledPlugin);
    }

    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    document.body.appendChild(element);

    await element.updateComplete;

    const styleElement = element.shadowRoot?.querySelector('style[data-plugin-style="spec-styles"]');

    expect(styleElement?.textContent).toContain('#plugin-control { color: red; }');

    element.remove();
  });

  it('throws when a type is registered twice', () => {
    const type = 'spec-duplicate';

    if (!NteInput.getPlugin(type)) {
      class SpecDuplicatePlugin extends AbstractNteInputPlugin {
        static readonly types = [type];

        override render() {
          return html``;
        }
      }

      NteInput.registerPlugin(SpecDuplicatePlugin);
    }

    class SpecDuplicatePluginAgain extends AbstractNteInputPlugin {
      static readonly types = [type];

      override render() {
        return html``;
      }
    }

    expect(() => NteInput.registerPlugin(SpecDuplicatePluginAgain)).toThrow(
      `Plugin for input type "${type}" is already registered.`,
    );
  });

  it('calls plugin connected once per element lifecycle', async () => {
    const type = 'spec-init';
    const connected = vi.fn();

    if (!NteInput.getPlugin(type)) {
      class SpecInitPlugin extends AbstractNteInputPlugin {
        static readonly types = [type];

        override render() {
          return html`<input />`;
        }

        override connected() {
          connected();
        }
      }

      NteInput.registerPlugin(SpecInitPlugin);
    }

    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    expect(connected).toHaveBeenCalledTimes(1);

    element.remove();
  });

  it('reflects has-value when the rendered control changes', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'text';
    document.body.appendChild(element);

    await element.updateComplete;

    const input = element.shadowRoot?.querySelector('input');
    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(element.hasAttribute('has-value')).toBe(false);

    if (input instanceof HTMLInputElement) {
      input.value = 'abc';
      input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    }

    await element.updateComplete;

    expect(element.hasAttribute('has-value')).toBe(true);

    element.remove();
  });

  it('lets the plugin request an active hoverlabel state', async () => {
    const type = 'spec-hoverlabel';

    if (!NteInput.getPlugin(type)) {
      class SpecHoverlabelPlugin extends AbstractNteInputPlugin {
        static readonly types = [type];

        override render() {
          return html`<input />`;
        }

        override isHoverlabelActive() {
          return true;
        }
      }

      NteInput.registerPlugin(SpecHoverlabelPlugin);
    }

    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    expect(element.hasAttribute('hoverlabel-active')).toBe(true);

    element.remove();
  });

  it('forwards plugin value accessors and selectedOptions via the host element', async () => {
    const type = 'spec-accessors';

    if (!NteInput.getPlugin(type)) {
      class SpecAccessorsPlugin extends AbstractNteInputPlugin {
        static readonly types = [type];

        override render() {
          return html`<input />`;
        }

        override getValue() {
          return this.host.getAttribute('data-value') ?? '';
        }

        override setValue(value: NteInputValue) {
          if (value === null || value === undefined || value === '') {
            this.host.removeAttribute('data-value');
          } else {
            this.host.setAttribute('data-value', String(value));
          }
        }

        override getSelectedOptions() {
          return [{ value: 'one', label: 'One' }];
        }
      }

      NteInput.registerPlugin(SpecAccessorsPlugin);
    }

    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    document.body.appendChild(element);

    await element.updateComplete;

    element.value = 'abc';

    expect(element.value).toBe('abc');
    expect(element.selectedOptions.map((option) => option.value)).toEqual(['one']);

    element.remove();
  });

  it('does not switch the plugin instance after the first resolution', async () => {
    const firstType = 'spec-fixed-plugin-a';
    const secondType = 'spec-fixed-plugin-b';

    if (!NteInput.getPlugin(firstType)) {
      class SpecFixedPluginA extends AbstractNteInputPlugin {
        static readonly types = [firstType];

        override render() {
          return html`<input data-plugin="a" />`;
        }
      }

      NteInput.registerPlugin(SpecFixedPluginA);
    }

    if (!NteInput.getPlugin(secondType)) {
      class SpecFixedPluginB extends AbstractNteInputPlugin {
        static readonly types = [secondType];

        override render() {
          return html`<textarea data-plugin="b"></textarea>`;
        }
      }

      NteInput.registerPlugin(SpecFixedPluginB);
    }

    const element = document.createElement('nte-input') as NteInput;
    element.type = firstType;
    document.body.appendChild(element);

    await element.updateComplete;

    element.type = secondType;
    await element.updateComplete;

    expect(element.shadowRoot?.querySelector('input[data-plugin="a"]')).toBeInstanceOf(HTMLInputElement);
    expect(element.shadowRoot?.querySelector('textarea[data-plugin="b"]')).toBeNull();

    element.remove();
  });

  it('default select plugin copies wrapped options and selects the current value', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'select';
    element.setAttribute('value', 'inprogress');
    element.innerHTML = `
      <options>
        <option value="draft">Entwurf</option>
        <option value="inprogress">In Bearbeitung</option>
      </options>
    `;
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    const select = element.shadowRoot?.querySelector('select');
    expect(select).toBeInstanceOf(HTMLSelectElement);
    expect(select?.options).toHaveLength(2);
    expect(select?.value).toBe('inprogress');
    expect(element.value).toBe('inprogress');
    expect(element.selectedOptions.map((option) => option.value)).toEqual(['inprogress']);

    element.remove();
  });

  it('default select plugin prefers data-options over wrapped options', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'select';
    element.setAttribute('data-options', 'draft|Entwurf;active|Aktiv');
    element.setAttribute('value', 'active');
    element.innerHTML = `
      <options>
        <option value="ignored">Ignored</option>
      </options>
    `;
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    const select = element.shadowRoot?.querySelector('select');
    expect(select).toBeInstanceOf(HTMLSelectElement);
    expect(Array.from(select?.options ?? []).map((option) => option.value)).toEqual(['draft', 'active']);
    expect(select?.value).toBe('active');

    element.remove();
  });

  it('default textarea plugin syncs value and grows up to the configured max height', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'textarea';
    element.setAttribute('value', 'Initial text');
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    const textarea = element.shadowRoot?.querySelector('textarea');
    expect(textarea).toBeInstanceOf(HTMLTextAreaElement);
    expect((textarea as HTMLTextAreaElement).value).toBe('Initial text');

    if (textarea instanceof HTMLTextAreaElement) {
      textarea.style.minHeight = '40px';
      textarea.style.maxHeight = '100px';
      Object.defineProperty(textarea, 'scrollHeight', {
        configurable: true,
        get: () => 200,
      });

      textarea.value = 'A lot more text';
      textarea.dispatchEvent(new Event('input', { bubbles: true, composed: true }));

      expect(element.value).toBe('A lot more text');
      expect(textarea.style.height).toBe('100px');
      expect(textarea.style.overflowY).toBe('auto');
    }

    element.remove();
  });

  // Native Formularvalidität und sichtbare Längenfehler bleiben bis zur Interaktion getrennt.
  it.each(['checkValidity', 'reportValidity'] as const)(
    'defers textarea length feedback until %s and updates it on input',
    async (validate) => {
      let flags: ValidityStateFlags = {};
      const setValidity = vi.fn((next: ValidityStateFlags) => { flags = next; });
      const isValid = () => !Object.values(flags).some(Boolean);
      const internals = vi.spyOn(HTMLElement.prototype, 'attachInternals').mockReturnValue({
        setFormValue: vi.fn(),
        setValidity,
        checkValidity: isValid,
        reportValidity: isValid,
      } as unknown as ElementInternals);
      const element = document.createElement('nte-input') as NteInput;
      element.type = 'textarea';
      element.setAttribute('minlength', '3');
      element.setAttribute('maxlength', '5');
      element.setAttribute('required', '');
      document.body.appendChild(element);

      try {
        const settle = async () => {
          await element.updateComplete;
          await element.updateComplete;
        };
        await settle();
        const root = element.shadowRoot!;
        const control = root.querySelector('textarea')!;
        const disclosure = root.querySelector('#length-disclosure')!;
        const min = root.querySelector('#length-min')!;
        const max = root.querySelector('#length-max')!;

        expect(setValidity).toHaveBeenLastCalledWith({ tooShort: true }, 'Minimum length: 3 characters.');
        expect(element.hasAttribute('invalid')).toBe(false);
        expect(element.hasAttribute('valid')).toBe(false);
        expect(disclosure.hasAttribute('data-length-error')).toBe(false);
        expect(min.getAttribute('part')).not.toContain('length-min-error');
        expect(min.textContent).toContain('3 left');

        control.focus();
        expect(root.activeElement).toBe(control);
        expect(element.hasAttribute('invalid')).toBe(false);
        control.blur();

        expect(element[validate]()).toBe(false);
        await settle();
        expect(element.hasAttribute('invalid')).toBe(true);
        expect(disclosure.hasAttribute('data-length-error')).toBe(true);
        expect(min.getAttribute('part')).toContain('length-min-error');

        control.focus();
        control.value = 'hello';
        control.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
        await settle();
        control.blur();
        expect(element.hasAttribute('invalid')).toBe(false);
        expect(element.hasAttribute('valid')).toBe(true);
        expect(disclosure.hasAttribute('data-length-error')).toBe(false);
        expect(max.textContent).toContain('5/5');
        expect(max.textContent).toContain('0 left');
        expect(max.getAttribute('part')).not.toContain('length-max-error');

        element.value = 'longer';
        await settle();
        expect(setValidity).toHaveBeenLastCalledWith({ tooLong: true }, 'Maximum length: 5 characters.');
        expect(disclosure.hasAttribute('data-length-error')).toBe(true);
        expect(max.getAttribute('part')).toContain('length-max-error');
        expect(max.textContent).toContain('1 over');
      } finally {
        element.remove();
        internals.mockRestore();
      }
    },
  );

  // Auch ohne vorherigen Validierungsaufruf aktiviert die Eingabe das Längenfeedback.
  it('reveals textarea length errors on input or a native invalid event', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'textarea';
    element.setAttribute('minlength', '4');
    document.body.appendChild(element);

    try {
      await element.updateComplete;
      await element.updateComplete;
      const root = element.shadowRoot!;
      const control = root.querySelector('textarea')!;
      expect(element.hasAttribute('invalid')).toBe(false);
      control.value = 'ab';
      control.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
      await element.updateComplete;
      await element.updateComplete;
      expect(element.hasAttribute('invalid')).toBe(true);
      expect(root.querySelector('#length-disclosure')?.hasAttribute('data-length-error')).toBe(true);
      expect(root.querySelector('#length-min')?.textContent).toContain('2 left');

      element.formResetCallback();
      await element.updateComplete;
      await element.updateComplete;
      expect(element.hasAttribute('invalid')).toBe(false);
      element.dispatchEvent(new Event('invalid', { cancelable: true }));
      await element.updateComplete;
      expect(element.hasAttribute('invalid')).toBe(true);
    } finally {
      element.remove();
    }
  });

  it('default textarea plugin respects the configured minimum height', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'textarea';
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    const textarea = element.shadowRoot?.querySelector('textarea');
    expect(textarea).toBeInstanceOf(HTMLTextAreaElement);

    if (textarea instanceof HTMLTextAreaElement) {
      textarea.style.minHeight = '48px';
      textarea.style.maxHeight = '120px';
      Object.defineProperty(textarea, 'scrollHeight', {
        configurable: true,
        get: () => 20,
      });

      textarea.dispatchEvent(new Event('input', { bubbles: true, composed: true }));

      expect(textarea.style.height).toBe('48px');
      expect(textarea.style.overflowY).toBe('auto');
    }

    element.remove();
  });

  it('default select-radio plugin returns an array value and selected options', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'select-radio';
    element.value = ['inprogress'];
    element.innerHTML = `
      <options>
        <option value="draft">Entwurf</option>
        <option value="inprogress">In Bearbeitung</option>
      </options>
    `;
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    const radios = Array.from(element.shadowRoot?.querySelectorAll('input[type="radio"]') ?? []);

    expect(radios).toHaveLength(2);
    expect((radios[1] as HTMLInputElement).checked).toBe(true);
    expect(element.hasAttribute('has-value')).toBe(true);
    expect(element.value).toEqual(['inprogress']);
    expect(element.selectedOptions.map((option) => option.value)).toEqual(['inprogress']);

    element.value = ['draft'];
    await element.updateComplete;

    expect((radios[0] as HTMLInputElement).checked).toBe(true);
    expect(element.value).toEqual(['draft']);

    element.remove();
  });

  it('default select-radio plugin renders checkboxes for multiple and syncs selected values', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'select-radio';
    element.multiple = true;
    element.options = [
      { value: 'draft', label: 'Entwurf' },
      { value: 'active', label: 'Aktiv' },
    ];
    element.value = ['draft'];
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    const checkboxes = Array.from(element.shadowRoot?.querySelectorAll('input[type="checkbox"]') ?? []);

    expect(checkboxes).toHaveLength(2);
    expect((checkboxes[0] as HTMLInputElement).checked).toBe(true);
    expect((checkboxes[1] as HTMLInputElement).checked).toBe(false);
    expect(element.value).toEqual(['draft']);

    (checkboxes[1] as HTMLInputElement).checked = true;
    (checkboxes[1] as HTMLInputElement).dispatchEvent(new Event('change', { bubbles: true, composed: true }));

    expect(element.value).toEqual(['draft', 'active']);
    expect(element.selectedOptions.map((option) => option.value)).toEqual(['draft', 'active']);
    expect(element.hasAttribute('has-value')).toBe(true);

    element.remove();
  });

  it('default token-input plugin keeps an array value and supports add/remove interactions', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'token-input';
    element.options = [
      { value: 'news', label: 'News' },
      { value: 'events', label: 'Events' },
    ];
    element.value = ['news'];
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    const input = element.shadowRoot?.querySelector('input[type="text"]');
    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(element.value).toEqual(['news']);
    expect(element.selectedOptions.map((option) => option.value)).toEqual(['news']);

    if (input instanceof HTMLInputElement) {
      input.value = 'events';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }));
    }

    await element.updateComplete;

    expect(element.value).toEqual(['news', 'events']);
    expect(element.selectedOptions.map((option) => option.value)).toEqual(['news', 'events']);
    expect(element.hasAttribute('has-value')).toBe(true);

    const removeButton = element.shadowRoot?.querySelector('[part="token-remove"]');
    expect(removeButton).toBeInstanceOf(HTMLButtonElement);

    if (removeButton instanceof HTMLButtonElement) {
      removeButton.click();
    }

    await element.updateComplete;

    expect(element.value).toEqual(['events']);
    expect(element.selectedOptions.map((option) => option.value)).toEqual(['events']);

    element.remove();
  });

  it('default token-input plugin can restrict values to configured options via strict', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'token-input';
    element.setAttribute('strict', '');
    element.options = [
      { value: 'news', label: 'News' },
      { value: 'events', label: 'Events' },
    ];
    element.value = ['news', 'custom'];
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    expect(element.value).toEqual(['news']);

    const input = element.shadowRoot?.querySelector('input[type="text"]');
    expect(input).toBeInstanceOf(HTMLInputElement);

    if (input instanceof HTMLInputElement) {
      input.value = 'custom';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }));
    }

    await element.updateComplete;

    expect(element.value).toEqual(['news']);

    if (input instanceof HTMLInputElement) {
      input.value = 'events';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }));
    }

    await element.updateComplete;

    expect(element.value).toEqual(['news', 'events']);

    element.remove();
  });

  it('default token-input plugin validates required by token count', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'token-input';
    element.setAttribute('required', '');
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    expect(element.hasAttribute('invalid')).toBe(false);

    element.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    await element.updateComplete;

    expect(element.hasAttribute('invalid')).toBe(true);

    element.value = ['alpha'];
    element.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    await element.updateComplete;

    expect(element.hasAttribute('valid')).toBe(true);

    element.remove();
  });

  // Status-Texte stehen rechts am Switch; das feste Feld-Label und die Checkbox-Semantik bleiben erhalten.
  it('switch displays off-text and on-text beside the control when toggled', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'switch';
    element.label = 'Veröffentlichung';
    element.offText = 'Nicht veröffentlicht';
    element.onText = 'Veröffentlicht';
    document.body.appendChild(element);

    try {
      await element.updateComplete;
      await element.updateComplete;
      const input = element.shadowRoot!.querySelector<HTMLInputElement>('input[role="switch"]');
      expect(input).toBeInstanceOf(HTMLInputElement);
      expect(input?.checked).toBe(false);
      expect(element.shadowRoot?.querySelector('[part="label"]')?.textContent?.trim()).toBe('Veröffentlichung');
      expect(element.shadowRoot?.querySelector('[part="switch-label"]')?.textContent?.trim()).toBe('Nicht veröffentlicht');

      input!.checked = true;
      input!.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
      await element.updateComplete;

      expect(element.value).toBe(true);
      expect(element.shadowRoot?.querySelector('[part="switch-label"]')?.textContent?.trim()).toBe('Veröffentlicht');
      expect(element.shadowRoot?.querySelector('[part="label"]')?.textContent?.trim()).toBe('Veröffentlichung');

      element.setAttribute('on-text', 'Online');
      await element.updateComplete;
      expect(element.shadowRoot?.querySelector('[part="switch-label"]')?.textContent?.trim()).toBe('Online');

      element.value = false;
      await element.updateComplete;
      expect(element.shadowRoot?.querySelector('[part="switch-label"]')?.textContent?.trim()).toBe('Nicht veröffentlicht');
    } finally {
      element.remove();
    }
  });

  it('default checkbox plugin uses boolean values via the host value accessor', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'checkbox';
    element.label = 'AGB akzeptieren';
    element.setAttribute('value', 'yes');
    element.value = true;
    document.body.appendChild(element);

    await element.updateComplete;

    const checkbox = element.shadowRoot?.querySelector('input[type="checkbox"]');
    const checkboxText = element.shadowRoot?.querySelector('[part="checkbox-text"]');
    const topLabel = element.shadowRoot?.getElementById('label');

    expect(checkbox).toBeInstanceOf(HTMLInputElement);
    expect((checkbox as HTMLInputElement).checked).toBe(true);
    expect(element.value).toBe(true);
    expect(element.selectedOptions.map((option) => option.value)).toEqual(['yes']);
    expect(checkboxText?.textContent?.trim()).toBe('AGB akzeptieren');
    expect(topLabel).toBeNull();

    element.value = false;
    await element.updateComplete;

    expect((checkbox as HTMLInputElement).checked).toBe(false);
    expect(element.value).toBe(false);
    expect(element.selectedOptions).toEqual([]);

    element.remove();
  });

  it('exposes the name accessor used by form-associated integration', async () => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = 'text';
    element.setAttribute('name', 'name');
    element.value = 'Max';
    document.body.appendChild(element);

    await element.updateComplete;
    await element.updateComplete;

    expect(element.name).toBe('name');
    expect(element.value).toBe('Max');

    element.remove();
  });
});

// Prüft den gesamten Attribut-Lebenszyklus über alle eingebauten Control-Typen.
describe('NteInput disabled and readonly', () => {
  const types = ['text', 'email', 'password', 'textarea', 'checkbox', 'select', 'select-radio', 'token-input'];

  it.each(types)('reacts to initial and dynamic lock attributes for %s', async (type) => {
    const element = document.createElement('nte-input') as NteInput;
    element.type = type;
    element.options = [{ value: 'one', label: 'One' }, { value: 'two', label: 'Two', disabled: true }];
    element.value = type === 'checkbox' ? true : ['select-radio', 'token-input'].includes(type) ? ['one'] : 'one';
    element.setAttribute('disabled', '');
    element.setAttribute('readonly', '');
    document.body.appendChild(element);

    try {
      // Zwei Update-Zyklen berücksichtigen die vom Plugin reflektierten Host-Zustände.
      const settle = async () => {
        await element.updateComplete;
        await element.updateComplete;
      };
      await settle();
      const control = element.shadowRoot!.getElementById(NTE_INPUT_CONTROL_ID) as HTMLInputElement;
      expect(control.disabled).toBe(true);

      element.removeAttribute('disabled');
      await settle();
      const nativeReadonly = ['text', 'email', 'password', 'textarea', 'token-input'].includes(type);
      expect(control.disabled).toBe(!nativeReadonly);
      if (nativeReadonly) expect(control.readOnly).toBe(true);
      if (type === 'token-input') {
        expect(element.shadowRoot!.querySelector<HTMLButtonElement>('button[part="token-remove"]')!.disabled).toBe(true);
      }

      element.removeAttribute('readonly');
      await settle();
      expect(control.disabled).toBe(false);
      if (nativeReadonly) expect(control.readOnly).toBe(false);

      element.setAttribute('disabled', '');
      await settle();
      expect(control.disabled).toBe(true);
      element.disabled = false;
      element.readOnly = true;
      await settle();
      expect(element.hasAttribute('disabled')).toBe(false);
      expect(element.hasAttribute('readonly')).toBe(true);
      expect(control.disabled).toBe(!nativeReadonly);
      if (nativeReadonly) expect(control.readOnly).toBe(true);

      element.readOnly = false;
      await settle();
      expect(control.disabled).toBe(false);
      if (type === 'select-radio') {
        expect(element.shadowRoot!.querySelectorAll<HTMLInputElement>('input')[1].disabled).toBe(true);
      }
      if (type === 'select') {
        expect(element.shadowRoot!.querySelectorAll<HTMLOptionElement>('option')[1].disabled).toBe(true);
      }
    } finally {
      element.remove();
    }
  });

  // Simuliert ausschließlich die in jsdom fehlende native Formular-Assoziation.
  it('keeps readonly form values and restores disabled values and required validation', async () => {
    const setFormValue = vi.fn();
    const setValidity = vi.fn();
    const internals = vi.spyOn(HTMLElement.prototype, 'attachInternals').mockReturnValue({
      setFormValue,
      setValidity,
      checkValidity: () => true,
      reportValidity: () => true,
    } as unknown as ElementInternals);
    const element = document.createElement('nte-input') as NteInput;
    element.setAttribute('name', 'title');
    element.setAttribute('required', '');
    element.value = 'saved';
    document.body.appendChild(element);
    try {
      await element.updateComplete;
      await element.updateComplete;
      element.readOnly = true;
      await element.updateComplete;
      expect(setFormValue).toHaveBeenLastCalledWith('saved');
      expect(setValidity).toHaveBeenLastCalledWith({});
      expect(element.checkValidity()).toBe(true);

      element.disabled = true;
      await element.updateComplete;
      expect(setFormValue).toHaveBeenLastCalledWith(null);
      element.disabled = false;
      await element.updateComplete;
      expect(setFormValue).toHaveBeenLastCalledWith('saved');

      element.value = '';
      await element.updateComplete;
      element.readOnly = false;
      await element.updateComplete;
      expect(setValidity).toHaveBeenLastCalledWith({ customError: true, badInput: true }, 'Invalid value');
      expect(element.invalid).toBe(true);
    } finally {
      element.remove();
      internals.mockRestore();
    }
  });
});
