import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NteThemeSwitcherElement } from './nte-theme-switcher';

describe('nte-theme-switcher', () => {
  let target: HTMLElement;
  let switcher: NteThemeSwitcherElement;

  beforeEach(() => {
    sessionStorage.clear();
    target = document.createElement('main');
    target.id = 'theme-target';
    document.body.append(target);
    switcher = new NteThemeSwitcherElement();
    switcher.target = '#theme-target';
    switcher.setAttribute('data-variant', 'variant-a variant-b');
    switcher.setAttribute('data-color', 'color-red, color-blue');
    switcher.setAttribute('data-font', 'font-sans font-serif');
  });

  afterEach(() => {
    switcher.remove();
    target.remove();
    sessionStorage.clear();
  });

  const mount = async () => {
    document.body.append(switcher);
    await switcher.updateComplete;
    return Array.from(switcher.shadowRoot!.querySelectorAll('select'));
  };

  const select = async (control: HTMLSelectElement, value: string) => {
    control.value = value;
    control.dispatchEvent(new Event('change'));
    await switcher.updateComplete;
  };

  it('übernimmt bestehende Klassen ohne Mutation und zeigt unbekannte Präfixe an', async () => {
    target.className = 'layout variant-b color-custom font-sans';
    const controls = await mount();
    expect(controls.map((control) => control.value))
      .toEqual(['variant-b', 'color-custom', 'font-sans']);
    expect(target.className).toBe('layout variant-b color-custom font-sans');
    expect(sessionStorage.length).toBe(0);
  });

  it('tauscht nur die ausgewählte Gruppe inklusive unbekannter Präfixe aus', async () => {
    target.className = 'layout variant-b color-red color-custom font-sans';
    const controls = await mount();
    await select(controls[1], 'color-blue');
    expect(Array.from(target.classList)).toEqual(['layout', 'variant-b', 'font-sans', 'color-blue']);
    expect(JSON.parse(sessionStorage.getItem('nte-theme-switcher:#theme-target:color')!))
      .toEqual({ value: 'color-blue', initialClasses: ['color-red', 'color-custom'] });
    await select(controls[0], '');
    expect(target.classList.contains('variant-b')).toBe(true);
    expect(target.classList.contains('color-blue')).toBe(true);
    switcher.remove();
    expect(target.classList.contains('color-blue')).toBe(true);
  });

  it('stellt gespeicherte Gruppen wieder her und lässt andere Gruppen unverändert', async () => {
    target.className = 'layout variant-b color-custom font-sans font-old';
    sessionStorage.setItem('nte-theme-switcher:#theme-target:color', 'color-blue');
    sessionStorage.setItem('nte-theme-switcher:#theme-target:font', '');
    sessionStorage.setItem('nte-theme-switcher:#theme-target:variant', 'invalid');
    const controls = await mount();
    expect(controls.map((control) => control.value)).toEqual(['variant-b', 'color-blue', 'font-sans']);
    expect(Array.from(target.classList)).toEqual(['layout', 'variant-b', 'font-sans', 'font-old', 'color-blue']);
    await select(controls[1], '');
    expect(target.classList.contains('color-custom')).toBe(true);
    expect(target.classList.contains('color-blue')).toBe(false);
  });


  // Jede Gruppe behält ihren ersten Snapshot über weitere Wechsel und einen Reload hinweg.
  it('stellt alle ursprünglichen Gruppenklassen einzeln auch nach einem Reload wieder her', async () => {
    target.className = 'layout variant-b color-custom color-red font-sans font-old';
    const original = new Set(target.classList);
    const controls = await mount();
    await select(controls[0], 'variant-a');
    await select(controls[1], 'color-blue');
    await select(controls[1], 'color-red');
    await select(controls[2], 'font-serif');

    switcher.remove();
    switcher = switcher.cloneNode() as NteThemeSwitcherElement;
    // Simuliert neu gerendertes Markup mit anderen Defaults in derselben Session.
    target.className = 'layout variant-a color-new font-serif';
    const restored = await mount();
    expect(restored.map((control) => control.value)).toEqual(['variant-a', 'color-red', 'font-serif']);
    await select(restored[1], '');
    expect(new Set(target.classList)).toEqual(
      new Set(['layout', 'variant-a', 'color-custom', 'color-red', 'font-serif']),
    );
    expect(sessionStorage.getItem('nte-theme-switcher:#theme-target:color')).toBeNull();
    expect(restored[1].value).toBe('');
    await select(restored[0], '');
    await select(restored[2], '');
    expect(new Set(target.classList)).toEqual(original);
    expect(sessionStorage.length).toBe(0);
  });

  // Eine Gruppe ohne Ausgangsklasse erhält nach dem Reset wieder genau diesen Zustand.
  it('setzt eine ursprünglich klassenlose Gruppe zurück und erfasst bei Reaktivierung neu', async () => {
    target.className = 'layout variant-b';
    const controls = await mount();
    expect(controls[1].value).toBe('');
    expect(controls[1].options[0].textContent).toBe('- Inaktiv -');
    await select(controls[1], 'color-blue');
    await select(controls[1], '');
    expect(target.className).toBe('layout variant-b');
    target.classList.add('color-external');
    await select(controls[1], 'color-red');
    await select(controls[1], '');
    expect(target.classList.contains('color-external')).toBe(true);
    expect(sessionStorage.length).toBe(0);
  });

  it('unterstützt weiterhin themes als Einzelgruppe und verwendet standardmäßig body', async () => {
    for (const attr of ['data-variant', 'data-color', 'data-font']) switcher.removeAttribute(attr);
    switcher.themes = 'light dark';
    switcher.target = new NteThemeSwitcherElement().target;
    document.body.classList.add('light');
    try {
      const controls = await mount();
      expect(controls.map((control) => control.value)).toEqual(['light']);
      await select(controls[0], 'dark');
      expect(document.body.classList.contains('dark')).toBe(true);
      expect(document.body.classList.contains('light')).toBe(false);
      await select(controls[0], '');
      expect(document.body.classList.contains('light')).toBe(true);
      expect(document.body.classList.contains('dark')).toBe(false);
    } finally {
      document.body.classList.remove('light', 'dark');
    }
  });
});
