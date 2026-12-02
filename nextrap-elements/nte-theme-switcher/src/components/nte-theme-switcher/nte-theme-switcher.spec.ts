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
    expect(sessionStorage.getItem('nte-theme-switcher:#theme-target:color')).toBe('color-blue');
    await select(controls[0], '');
    expect(target.classList.contains('variant-b')).toBe(false);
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
    expect(controls.map((control) => control.value)).toEqual(['variant-b', 'color-blue', '']);
    expect(Array.from(target.classList)).toEqual(['layout', 'variant-b', 'color-blue']);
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
    } finally {
      document.body.classList.remove('light', 'dark');
    }
  });
});
