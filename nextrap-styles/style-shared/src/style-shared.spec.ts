import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile, compileString } from 'sass-embedded';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('styleShared', () => {
  // Der reine Mixin-Import darf keine globalen Styles erzeugen.
  it('keeps the Sass API free of CSS output', () => {
    expect(compile(join(packageRoot, 'index.scss')).css.trim()).toBe('');
  });

  // Der explizite Default-Einstieg registriert nur die öffentlichen Flow-Klassen.
  it('materializes content and section classes', () => {
    const { css } = compile(join(packageRoot, 'default.scss'));
    expect(css).toMatch(/\.content-flow\s*\{/);
    expect(css).toMatch(/\.section-flow\s*\{/);
    expect(css).not.toContain('.prose');
    expect(css).not.toContain('::part(');
  });

  it('exposes scoped content, section and slot flow without root selectors', () => {
    const { css } = compileString(`
      @use 'index' as flow;
      .content { @include flow.content-flow(1rem); }
      .page { @include flow.section-flow(3rem); }
      .component { @include flow.slot-flow(main); @include flow.slot-flow(aside, aside); }
    `, { loadPaths: [packageRoot] });
    expect(css).toContain('.content');
    expect(css).toContain('gap: 1rem');
    expect(css).toContain('margin-block: 0');
    expect(css).toContain('margin-block-start: 3rem');
    expect(css).toContain('.component::part(main)');
    expect(css).toContain('.component::part(aside)');
    expect(css).toContain('[slot=');
    expect(css).not.toContain('::part(main) >');
  });
});
