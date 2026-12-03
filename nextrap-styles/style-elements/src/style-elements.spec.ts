import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile, compileString } from 'sass-embedded';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('styleElements', () => {
  it('keeps the main Sass entry point free of CSS output', () => {
    const result = compile(join(packageRoot, 'index.scss'));

    expect(result.css.trim()).toBe('');
  });

  it('materializes prose through the default entry point', () => {
    const result = compile(join(packageRoot, 'default.scss'));

    expect(result.css).toContain('.prose');
    expect(result.css).toContain('.prose.prose-xl');
    expect(result.css).toContain('.close-btn');
    expect(result.css).toContain('var(--nt-icon-close)');
    expect(result.css).toContain('var(--nt-text');
    expect(result.css).not.toContain('--nt-surface-');
  });

  it('exposes the close button as an individually composable mixin', () => {
    const result = compileString(
      `
        @use 'index' as e;

        .dialog-close {
          @include e.close-btn();
        }
      `,
      { loadPaths: [packageRoot] },
    );

    expect(result.css).toContain('.dialog-close::before');
    expect(result.css).toContain('var(--nt-icon-close)');
  });

  it('materializes elements inside the caller scope', () => {
    const result = compileString(
      `
        @use 'index' as e;

        .theme-test {
          @include e.style-elements();
        }
      `,
      { loadPaths: [packageRoot] },
    );

    expect(result.css).toContain('.theme-test .prose');
    expect(result.css).not.toMatch(/^\.prose/m);
  });
  it('exposes scoped content, section and slot flow without root selectors', () => {
    const { css } = compileString(`
      @use 'index' as e;
      .content { @include e.content-flow(1rem); }
      .page { @include e.section-flow(3rem); }
      .component { @include e.slot-flow(main); @include e.slot-flow(aside, aside); }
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
