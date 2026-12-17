import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile, compileString } from 'sass-embedded';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const loadPaths = [packageRoot, join(packageRoot, '../../node_modules')];

describe('styleElements', () => {
  it('keeps the main Sass entry point free of CSS output', () => {
    const result = compile(join(packageRoot, 'index.scss'), { loadPaths });

    expect(result.css.trim()).toBe('');
  });

  it('materializes prose through the default entry point', () => {
    const result = compile(join(packageRoot, 'default.scss'), { loadPaths });

    expect(result.css).toContain('.prose');
    expect(result.css).toContain('.prose.prose-xl');
    expect(result.css).toContain('.close-btn');
    expect(result.css).toContain('var(--nt-icon-close)');
    expect(result.css).toContain('var(--nt-text');
    expect(result.css).not.toContain('--nt-surface-');
    expect(result.css).not.toContain('.content-flow');
    expect(result.css).not.toContain('.section-flow');
  });

  it('exposes the close button as an individually composable mixin', () => {
    const result = compileString(
      `
        @use 'index' as e;

        .dialog-close {
          @include e.close-btn();
        }
      `,
      { loadPaths },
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
      { loadPaths },
    );

    expect(result.css).toContain('.theme-test .prose');
    expect(result.css).not.toMatch(/^\.prose/m);
  });

  // Gemeinsame Flow-Klassen werden ausschließlich vom Theme registriert.
  it('materializes shared flow classes exactly once in a composed theme', () => {
    const { css } = compileString(`
      @use 'index' as e;
      @use '@nextrap/style-shared' as flow;
      .theme {
        @include flow.style-shared();
        @include e.style-elements();
      }
    `, { loadPaths });
    expect(css.match(/\.theme \.content-flow\s*\{/g)).toHaveLength(1);
    expect(css.match(/\.theme \.section-flow\s*\{/g)).toHaveLength(1);
    expect(css).toContain('.theme .prose');
  });
});
