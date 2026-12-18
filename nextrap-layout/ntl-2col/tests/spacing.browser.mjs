import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';

// Prüft die tatsächliche Web Component mit kompilierten öffentlichen Mixins in einem echten Browser.
// CHROME_BIN gibt einen lokal installierten Chromium/Chrome an; es wird kein Browser heruntergeladen.
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(packageRoot, '../..');
const sass = await import(process.env.NTL_TEST_SASS || 'sass-embedded');
const compile = (text) => sass.compileString(text, { loadPaths: [root, resolve(root, 'node_modules')] }).css;
const api = `${packageRoot}/index.scss`;
assert.equal(compile(`@use '${api}';`).trim(), '', 'Der Sass-Entrypoint darf kein CSS ausgeben');
// Registrierung ist vollständig, am aktuellen Style gescoped und explizit abschaltbar.
const helperNames = [
  'is-reversed', 'is-reversed-mobile', 'is-reversed-desktop', 'is-alternating',
  'with-breakout-start', 'with-breakout-end', 'with-background-and-divider',
  'with-image-auto-objectfit', 'with-wrapper-bg-color',
  'is-aligned-top', 'is-centered', 'is-aligned-bottom', 'with-main-sticky-top',
  ...['left', 'center', 'right', 'justify', 'start', 'end'].map(x => `is-main-text-${x}`),
  'is-main-top', 'is-main-center', 'is-main-bottom',
];
// Alle Modifier lassen sich auch direkt am Profil einbinden.
for (const name of [...helperNames, "with-frame", "is-featured", "is-open", "is-primary", "is-text-first"]) {
  assert.ok(compile(`@use '${api}' as two; .profile { @include two.${name}(); }`).includes(".profile"), name);
}
const scoped = compile(`@use '${api}' as two; .theme-custom ntl-2col.style-custom { @include two.default-style(); }`);
for (const name of helperNames) assert.ok(scoped.includes(`.theme-custom ntl-2col.style-custom.${name}`), name);
for (const setting of ['false', 'none']) {
  const disabled = compile(`@use '${api}' as two; .style-custom { @include two.default-style($modifierClasses: ${setting}); }`);
  for (const name of helperNames) assert.ok(!disabled.includes(`.${name}`), name);
}
assert.equal(compile(`@use '${api}' as two; .framed { @include two.with-media-frame(true); }`).trim(), '', 'Aktivierter Medienrahmen behält die Baseline');
const css = compile(`
  @use '${api}' as two;
  ntl-2col.style-default { @include two.default-style($innerPadding: 24px, $gap: 16px, $border: 1px solid black, $objectFit: none, $justify: none); }
  ntl-2col.style-flow { @include two.default-style($innerPadding: 0px, $border: 0, $objectFit: none, $justify: none); }
  ntl-2col.style-media { @include two.default-style($innerPadding: 24px, $gap: 16px, $border: 1px solid black, $justify: none); @include two.with-media-frame(); }
  ntl-2col.style-framed { @include two.default-style($innerPadding: 24px, $gap: 16px, $border: 1px solid black, $justify: none); @include two.with-media-frame(true); }
  .profile ntl-2col.style-default {
    @include two.with-frame();
    @include two.is-centered();
    --nt-border-radius-xl: 14px;
    --nt-spacing-component: 12px;
  }
  .mobile-mixin { @include two.is-reversed-mobile(); }
  .desktop-mixin { @include two.is-reversed-desktop(); }
  .reverse-mixin { @include two.is-reversed(); }
  .alternating ntl-2col { @include two.is-alternating(); }
  .divider { @include two.with-background-and-divider($gap: 16px, $divider-color: black); }
`);

// Vite lädt die echten TS-Quellen. Der Inline-Sass-Adapter erlaubt dieselben Prüfungen mit Dart oder JS Sass.
const server = await createServer({
  configFile: false,
  root,
  optimizeDeps: { noDiscovery: true, include: ['lit', '@trunkjs/browser-utils', '@trunkjs/content-pane'] },
  resolve: {
    alias: {
      '@nextrap/nt-core': resolve(root, 'nextrap-base/nt-core/index.ts'),
      '@nextrap/nte-image': resolve(root, 'nextrap-elements/nte-image/index.ts'),
      '@nextrap/nte-consent-blocker': resolve(root, 'nextrap-elements/nte-consent-blocker/index.ts'),
      '@nextrap/style-reset': resolve(root, 'nextrap-styles/style-reset/index.ts'),
    },
  },
  plugins: [
    {
      name: 'ntl-spacing-fixture',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id.endsWith('.scss?inline') || id.endsWith('.scss')) {
          return '\0spacing-scss:' + resolve(importer ? dirname(importer) : root, id.replace(/\?inline$/, '')) + '.js';
        }
      },
      async load(id) {
        if (id.startsWith('\0spacing-scss:')) {
          const filename = id.slice('\0spacing-scss:'.length, -3).replace(/\?inline$/, '');
          const value = sass.compile(filename, { loadPaths: [resolve(root, 'node_modules')] }).css;
          return `export default ${JSON.stringify(value)};`;
        }
      },
      configureServer(vite) {
        vite.middlewares.use('/__spacing', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end(
            `<!doctype html><html><head><style>body{margin:0;--nt-spacing-text:16px;--nt-spacing-layout:32px} ntl-2col{--container-width:100%;--breakpoint:initial} ntl-2col:not(.style-flow) > *{margin:0;min-height:20px;box-sizing:border-box} p{margin-block:0 16px} ${css}</style></head><body><script type="module">import '/nextrap-layout/ntl-2col/index.ts'; import '/nextrap-elements/nte-image/index.ts'; import '/nextrap-elements/nte-consent-blocker/index.ts'; window.ready = customElements.whenDefined('ntl-2col');</script></body></html>`,
          );
        });
      },
    },
  ],
  server: { host: '127.0.0.1', port: 0 },
});
let browser;
try {
  await server.listen();
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN,
    headless: true,
    args: process.env.NTL_CHROME_ARGS ? JSON.parse(process.env.NTL_CHROME_ARGS) : [],
  });
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error.message));
  await page.goto(server.resolvedUrls.local[0] + '__spacing');
  await page.waitForFunction(() => customElements.get('ntl-2col'));

  // Alle Slot-Belegungen werden nach dem echten SlotVisibilityMixin ausgewertet, nicht per CSS simuliert.
  const result = await page.evaluate(async () => {
    const issues = [];
    let cases = 0;
    const close = (actual, expected, message) => {
      if (Math.abs(actual - expected) > 0.75) issues.push(`${message}: ${actual} != ${expected}`);
    };
    const settle = async (el, mode) => {
      await el.updateComplete;
      el.setAttribute('mode', mode);
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    };
    const variants = [
      '',
      'is-reversed',
      'is-reversed-mobile',
      'is-reversed-desktop',
      'mobile-mixin',
      'desktop-mixin',
      'reverse-mixin',
    ];
    for (const mode of ['mobile', 'desktop']) {
      document.body.style.width = mode === 'mobile' ? '390px' : '1000px';
      for (const gap of [0, 16, 40])
        for (const variant of variants)
          for (const alternating of [false, true])
            for (const mask of Array.from({ length: 16 }, (_, i) => i)) {
              const parent = document.createElement('div');
              parent.className = alternating && mask % 2 ? 'alternating' : '';
              const odd = document.createElement('ntl-2col');
              parent.append(odd);
              const el = document.createElement('ntl-2col');
              el.className = `style-default divider ${variant} ${alternating && !(mask % 2) ? 'is-alternating' : ''}`;
              el.style.setProperty('--gap', `${gap}px`);
              el.style.setProperty('--cols', '6');
              for (const slot of ['header', 'footer']) {
                const child = document.createElement('div');
                child.slot = slot;
                child.textContent = slot;
                el.append(child);
              }
              ['top', '', 'aside', 'bottom'].forEach((slot, i) => {
                if (!(mask & (1 << i))) return;
                const child = document.createElement('div');
                if (slot) child.slot = slot;
                if (slot === 'aside') child.className = mask % 2 ? 'aside' : 'aside p-0';
                child.textContent = slot || 'main';
                el.append(child);
              });
              parent.append(el);
              document.body.append(parent);
              await settle(el, mode);
              const label = `${mode}/${gap}/${variant || 'default'}/alt=${alternating}/${mask}`;
              const sr = el.shadowRoot;
              const wrapper = sr.querySelector('#wrapper');
              if (!mask) {
                if (getComputedStyle(wrapper).display !== 'none') issues.push(`${label}: leerer Wrapper sichtbar`);
              } else {
                const wr = wrapper.getBoundingClientRect();
                const ws = getComputedStyle(wrapper);
                const regions = ['top', 'main', 'aside', 'bottom']
                  .map((id) => sr.getElementById(id))
                  .filter((node) => getComputedStyle(node).display !== 'none');
                if (regions.length !== mask.toString(2).replace(/0/g, '').length)
                  issues.push(`${label}: Slot-Sichtbarkeit falsch`);
                const rects = regions.map((node) => ({ id: node.id, rect: node.getBoundingClientRect() }));
                for (const node of regions)
                  for (const side of ['Top', 'Bottom', 'Left', 'Right'])
                    close(
                      parseFloat(getComputedStyle(node)[`padding${side}`]),
                      0,
                      `${label}/${node.id}/padding${side}`,
                    );
                close(
                  Math.min(...rects.map((x) => x.rect.left)) - wr.left - parseFloat(ws.borderLeftWidth),
                  24,
                  `${label}/Rand links`,
                );
                close(
                  wr.right - Math.max(...rects.map((x) => x.rect.right)) - parseFloat(ws.borderRightWidth),
                  24,
                  `${label}/Rand rechts`,
                );
                close(
                  Math.min(...rects.map((x) => x.rect.top)) - wr.top - parseFloat(ws.borderTopWidth),
                  24,
                  `${label}/Rand oben`,
                );
                close(
                  wr.bottom - Math.max(...rects.map((x) => x.rect.bottom)) - parseFloat(ws.borderBottomWidth),
                  24,
                  `${label}/Rand unten`,
                );
                const sorted = [...rects].sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
                const rows = [];
                for (const item of sorted) {
                  let row = rows.find((r) => Math.abs(r[0].rect.top - item.rect.top) < 0.75);
                  if (!row) rows.push((row = []));
                  row.push(item);
                }
                for (let i = 1; i < rows.length; i++)
                  close(
                    rows[i][0].rect.top - Math.max(...rows[i - 1].map((x) => x.rect.bottom)),
                    gap,
                    `${label}/Zeilen-Gap`,
                  );
                for (const row of rows)
                  for (let i = 1; i < row.length; i++)
                    close(row[i].rect.left - row[i - 1].rect.right, gap, `${label}/Spalten-Gap`);
                for (const item of rects.filter((x) => ['top', 'bottom'].includes(x.id)))
                  close(
                    item.rect.width,
                    wr.width - 48 - parseFloat(ws.borderLeftWidth) - parseFloat(ws.borderRightWidth),
                    `${label}/${item.id}/volle Breite`,
                  );
                if ((mask & 6) === 6) {
                  const main = rects.find((x) => x.id === 'main').rect,
                    aside = rects.find((x) => x.id === 'aside').rect;
                  const reversed =
                    mode === 'mobile'
                      ? ['is-reversed', 'is-reversed-mobile', 'mobile-mixin', 'reverse-mixin'].includes(
                          variant,
                        )
                      : ['is-reversed', 'is-reversed-desktop', 'desktop-mixin', 'reverse-mixin'].includes(
                          variant,
                        ) !== alternating;
                  if ((mode === 'mobile' ? aside.top < main.top : aside.left < main.left) !== reversed)
                    issues.push(`${label}/falsche Reihenfolge`);
                  if (mode === 'desktop') {
                    const after = getComputedStyle(sr.getElementById('aside'), '::after');
                    const scale = Number(after.transform.match(/matrix\(([^,]+)/)?.[1] || 1);
                    close(scale, reversed ? -1 : 1, `${label}/Divider-Seite`);
                    close(parseFloat(after.borderLeftWidth), gap === 0 ? 0 : 1, `${label}/Divider bei Null-Gap`);
                  }
                } else if (mask & 4 && mode === 'desktop') {
                  const content = getComputedStyle(sr.getElementById('aside'), '::after').content;
                  if (!['none', 'normal'].includes(content)) issues.push(`${label}/verwaister Divider`);
                }
              }
              close(
                sr.getElementById('header').getBoundingClientRect().width,
                el.getBoundingClientRect().width,
                `${label}/Header`,
              );
              close(
                sr.getElementById('footer').getBoundingClientRect().width,
                el.getBoundingClientRect().width,
                `${label}/Footer`,
              );
              parent.remove();
              cases++;
            }
    }

    // Text- und vertikale Ausrichtung bleiben kombinierbar und lassen Aside unverändert.
    for (const mode of ['mobile', 'desktop']) {
      document.body.style.width = mode === 'mobile' ? '390px' : '1000px';
      for (const align of ['left', 'center', 'right', 'justify', 'start', 'end']) {
        for (const [position, justify] of [['top', 'flex-start'], ['center', 'center'], ['bottom', 'flex-end']]) {
          const el = document.createElement('ntl-2col');
          el.className = 'style-default';
          el.innerHTML = '<div>Main</div><div slot="aside" style="height:180px">Aside</div>';
          document.body.append(el);
          await settle(el, mode);
          const asideBefore = getComputedStyle(el.shadowRoot.getElementById('aside')).justifyContent;
          el.classList.add(`is-main-text-${align}`, `is-main-${position}`);
          const main = el.shadowRoot.getElementById('main');
          main.style.minHeight = '180px';
          const cs = getComputedStyle(main);
          // Chrome kann Start und Ende mit flex- oder flow-Präfix serialisieren.
          // Die Geometrieprüfung verifiziert weiterhin die tatsächliche Inhaltsposition.
          const logicalJustify = cs.justifyContent.replace(/^(?:flex|flow)-(start|end)$/, '$1');
          if (cs.textAlign !== align || logicalJustify !== justify.replace(/^flex-/, ''))
            issues.push(`${mode}/${align}/${position}: Main-Ausrichtung falsch (${cs.textAlign}, ${cs.justifyContent})`);
          const mr = main.getBoundingClientRect();
          const cr = el.firstElementChild.getBoundingClientRect();
          const expected = position === 'top' ? mr.top : position === 'bottom' ? mr.bottom - cr.height : mr.top + (mr.height - cr.height) / 2;
          close(cr.top, expected, `${mode}/${align}/${position}: Main-Inhaltsposition`);
          if (getComputedStyle(el.shadowRoot.getElementById('aside')).justifyContent !== asideBefore)
            issues.push(`${mode}/${align}/${position}: Aside verändert`);
          el.remove();
          cases++;
        }
      }
    }

    // Real content, without the blanket margin reset of the geometry fixture.
    for (const mode of ['mobile', 'desktop']) {
      document.body.style.width = mode === 'mobile' ? '390px' : '1000px';
      const el = document.createElement('ntl-2col');
      el.className = 'style-flow';
      el.innerHTML = '<h2>Heading</h2><p>First paragraph</p><table><tbody><tr><td>Table</td></tr></tbody></table><button>Action</button><p slot="aside">Aside</p>';
      document.body.append(el);
      await settle(el, mode);
      const blocks = [...el.children].filter(child => !child.slot);
      for (let i = 1; i < blocks.length; i++) {
        close(blocks[i].getBoundingClientRect().top - blocks[i - 1].getBoundingClientRect().bottom, 16, `${mode}/content gap ${i}`);
      }
      const main = el.shadowRoot.getElementById('main');
      const aside = el.shadowRoot.getElementById('aside');
      close(parseFloat(getComputedStyle(main).rowGap), 16, `${mode}/main gap`);
      close(parseFloat(getComputedStyle(el.shadowRoot.getElementById('wrapper')).gap), mode === 'mobile' ? 16 : 32, `${mode}/layout gap`);
      const action = el.querySelector('button').getBoundingClientRect();
      if (action.width >= main.getBoundingClientRect().width) issues.push(`${mode}/action stretches`);
      close(parseFloat(getComputedStyle(el.querySelector('p[slot="aside"]')).marginBottom), 0, `${mode}/aside trailing margin`);
      el.remove();
      cases++;
    }

    // Misst reale Medienhosts und Bildflächen statt nur das Vorhandensein von CSS-Selektoren.
    const mediaSource = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="600" height="400"%3E%3Crect width="600" height="400" fill="teal"/%3E%3C/svg%3E';
    for (const mode of ['mobile', 'desktop']) {
      document.body.style.width = mode === 'mobile' ? '390px' : '1000px';
      for (const slot of ['aside', 'top'])
        for (const kind of ['img', 'paragraph', 'nte-image', 'nte-consent-blocker'])
          for (const variant of ['', 'is-reversed', 'is-reversed-mobile', 'is-reversed-desktop', 'is-alternating'])
            for (const extra of ['none', 'top', 'bottom', 'both', 'mixed', 'alone', 'framed']) {
              const parent = document.createElement('div');
              parent.append(document.createElement('ntl-2col'));
              const el = document.createElement('ntl-2col');
              el.className = `${extra === 'framed' ? 'style-framed' : 'style-media'} ${variant}`;
              const main = document.createElement('div');
              main.textContent = 'Main';
              main.style.height = '260px';
              if (extra !== 'alone') el.append(main);
              const media = document.createElement(kind === 'paragraph' ? 'p' : kind);
              media.slot = slot;
              if (kind === 'paragraph') media.className = 'auto';
              const img = kind === 'img' ? media : document.createElement('img');
              img.src = mediaSource;
              img.alt = 'Testbild';
              if (img !== media) media.append(img);
              if (kind === 'nte-consent-blocker') img.slot = 'background';
              el.append(media);
              for (const region of ['top', 'bottom']) {
                if (region !== slot && (extra === region || extra === 'both')) {
                  const child = document.createElement('div');
                  child.slot = region;
                  child.textContent = region;
                  el.append(child);
                }
              }
              if (extra === 'mixed') {
                const text = document.createElement('p');
                text.slot = slot;
                text.textContent = 'Zusätzlicher Text';
                el.append(text);
              }
              parent.append(el);
              document.body.append(parent);
              await settle(el, mode);
              await img.decode();
              await settle(el, mode);
              const sr = el.shadowRoot;
              const wr = sr.getElementById('wrapper').getBoundingClientRect();
              const mr = (extra === 'framed' || extra === 'mixed' ? sr.getElementById(slot) : media).getBoundingClientRect();
              const mainRect = sr.getElementById('main').getBoundingClientRect();
              const label = `media/${mode}/${slot}/${kind}/${variant}/${extra}`;
              const framed = extra === 'framed' || extra === 'mixed';
              const inset = framed ? 24 : 0;
              const left = wr.left + 1, right = wr.right - 1, top = wr.top + 1, bottom = wr.bottom - 1;
              if (slot === 'top' || mode === 'mobile' || extra === 'alone') {
                close(mr.left - left, inset, `${label}/links`);
                close(right - mr.right, inset, `${label}/rechts`);
              } else {
                const reversed = mr.left < mainRect.left;
                close(reversed ? mr.left - left : right - mr.right, inset, `${label}/Außenkante`);
                if (!framed) close(reversed ? mainRect.left - mr.right : mr.left - mainRect.right, 16, `${label}/Text-Gap`);
              }
              if (!framed) {
                const part = sr.getElementById(slot).getBoundingClientRect();
                close(mr.width, part.width, `${label}/Medienbreite`);
                close(mr.height, part.height, `${label}/Medienhöhe`);
                if (kind === 'paragraph') {
                  const ir = img.getBoundingClientRect();
                  close(ir.width, mr.width, `${label}/Bildbreite`);
                  close(ir.height, mr.height, `${label}/Bildhöhe`);
                }
                if (slot === 'top') {
                  close(mr.top - top, 0, `${label}/oben`);
                  if (extra !== 'alone') close(mainRect.top - mr.bottom, 16, `${label}/Text-Gap`);
                  else close(bottom - mr.bottom, 0, `${label}/unten`);
                } else {
                  const first = mode === 'desktop' || extra === 'alone' || mr.top < mainRect.top;
                  const last = mode === 'desktop' || extra === 'alone' || mr.top > mainRect.top;
                  if (first && !['top', 'both'].includes(extra)) close(mr.top - top, 0, `${label}/oben`);
                  if (last && !['bottom', 'both'].includes(extra)) close(bottom - mr.bottom, 0, `${label}/unten`);
                  if (mode === 'mobile' && extra !== 'alone') close(first ? mainRect.top - mr.bottom : mr.top - mainRect.bottom, 16, `${label}/Text-Gap`);
                }
              }
              if (el.scrollWidth > el.clientWidth + 1) issues.push(`${label}/horizontaler Overflow`);
              parent.remove();
              cases++;
            }
    }

    // Der aktive Modus hat Vorrang vor dem Container. Ohne Klasse greift wieder mode.
    const profile = document.createElement('section');
    profile.className = 'profile';
    profile.innerHTML = '<ntl-2col class="style-default"><p>Main</p><p slot="aside">Aside</p></ntl-2col>';
    document.body.append(profile);
    const example = profile.firstElementChild;
    await example.updateComplete;
    const wrapper = example.shadowRoot.getElementById('wrapper');
    for (const [automatic, explicit, direction] of [
      ['mobile', '', 'column'],
      ['desktop', 'is-tablet', 'column'],
      ['mobile', 'is-desktop', 'row'],
      ['desktop', 'is-mobile', 'column'],
      ['desktop', '', 'row'],
    ]) {
      example.className = ('style-default ' + explicit).trim();
      await settle(example, automatic);
      if (getComputedStyle(wrapper).flexDirection !== direction)
        issues.push('Falscher Modus: ' + automatic + '/' + explicit);
      cases++;
    }
    const radius = () => getComputedStyle(wrapper).borderTopLeftRadius;
    if (radius() !== '14px') issues.push('Profilrahmen fehlt');
    example.style.setProperty('--border-radius', '3px');
    if (radius() !== '3px') issues.push('Lokaler Radius unwirksam');
    example.style.removeProperty('--border-radius');
    if (radius() !== '14px') issues.push('Profilradius nicht wiederhergestellt');
    profile.remove();

    // Dynamisches Entfernen und Wiederbelegen aktualisiert den realen Slot-Leerzustand.
    const dynamic = document.createElement('ntl-2col');
    dynamic.className = 'style-default';
    document.body.append(dynamic);
    await settle(dynamic, 'mobile');
    dynamic.append(document.createTextNode('Main'));
    await settle(dynamic, 'mobile');
    if (getComputedStyle(dynamic.shadowRoot.getElementById('wrapper')).display === 'none')
      issues.push('Dynamischer Main bleibt unsichtbar');
    dynamic.replaceChildren();
    await settle(dynamic, 'mobile');
    if (getComputedStyle(dynamic.shadowRoot.getElementById('wrapper')).display !== 'none')
      issues.push('Dynamisch geleerter Wrapper bleibt sichtbar');
    dynamic.remove();
    return { cases, issues };
  });
  assert.deepEqual(result.issues, [], JSON.stringify(result.issues.slice(0, 30), null, 2));
  console.log(`OK: ${result.cases} Browser-Geometriefälle sowie dynamische Slot-Belegung`);
} finally {
  await browser?.close();
  await server.close();
}
