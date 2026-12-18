import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';

// Prüft reale Slots, Link-Wrapper und Regionen-Geometrie mit dem öffentlichen Sass-Vertrag.
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(packageRoot, '../..');
const sass = await import(process.env.NTL_TEST_SASS || 'sass-embedded');
const compile = text => sass.compileString(text, {loadPaths: [root, resolve(root, 'node_modules')]}).css;
const api = `${packageRoot}/index.scss`;
assert.equal(compile(`@use '${api}';`).trim(), '');
for (const value of ['false', 'none']) {
  assert.doesNotMatch(compile(`@use '${api}' as card; .scope { @include card.default-style($modifierClasses: ${value}); }`), /\.(with-|img-)/);
}
assert.throws(() => compile(`@use '${api}' as card; .scope { @include card.with-region-bleed(unknown); }`));
assert.throws(() => compile(`@use '${api}' as card; .scope { @include card.with-region-bleed(image, unknown); }`));
const css = compile(`
  @use '${api}' as card;
  @use '${root}/nextrap-layout/ntl-card-row/index.scss' as row;
  .theme-test { --nt-spacing-text: 16px; }
  .theme-test nte-card.style-token-gap { @include card.default-style($innerPadding: 24px, $border: 2px solid black, $border-radius: 0); }
  .theme-test ntl-card-row { @include row.default-style($container-width: 100%); }
  .theme-test ntl-card-row.aligned { @include row.with-aligned-headers(); }
  .theme-test nte-card.alignment-card::part(header) {
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr);
    gap: 8px;
    align-items: start;
  }
  .theme-test nte-card.alignment-card > [slot='header'] { min-height: 0; font: 16px/20px sans-serif; }
  .theme-test nte-card.alignment-card > h3[slot='header'],
  .theme-test nte-card.alignment-card > p[slot='header'] { grid-column: 2; }
  .theme-test nte-card.alignment-card > .marker[slot='header'] { grid-column: 1; grid-row: 1 / span 2; width: 40px; height: 40px; }
  .theme-test nte-card.style-default { @include card.default-style($innerPadding: 24px, $gap: 16px, $border: 2px solid black, $border-radius: 0); }
  .theme-test nte-card.all-bleed { @each $region in (image, header, content, footer) { @include card.with-region-bleed($region); } }
  .theme-test nte-card.header-inline { @include card.with-region-bleed(header, inline); }
  .theme-test nte-card.overlay-mixin { @include card.with-image-overlay(); }
`);
for (const name of ['with-image-overlay','with-image-fullsize','with-image-bleed','with-header-bleed','with-content-bleed','with-footer-bleed']) {
  assert.ok(css.includes(`.theme-test nte-card.style-default.${name}`), name);
}
// Vite lädt die echten TS-Quellen. Der Inline-Sass-Adapter erlaubt dieselben Prüfungen mit Dart oder JS Sass.
const server = await createServer({
  configFile: false,
  root,
  optimizeDeps: { noDiscovery: true, include: ['lit', '@trunkjs/browser-utils', '@trunkjs/content-pane'] },
  resolve: {
    alias: {
      '@nextrap/nte-card': resolve(root, 'nextrap-elements/nte-card/index.ts'),
      '@nextrap/nt-core': resolve(root, 'nextrap-base/nt-core/index.ts'),
      '@nextrap/style-reset': resolve(root, 'nextrap-styles/style-reset/index.ts'),
    },
  },
  plugins: [
    {
      name: 'ntl-spacing-fixture',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id.endsWith('.scss?inline') || id.endsWith('.scss')) {
          return '\0card-spacing-scss:' + resolve(importer ? dirname(importer) : root, id.replace(/\?inline$/, '')) + '.js';
        }
      },
      async load(id) {
        if (id.startsWith('\0card-spacing-scss:')) {
          const filename = id.slice('\0card-spacing-scss:'.length, -3).replace(/\?inline$/, '');
          const value = sass.compile(filename, { loadPaths: [resolve(root, 'node_modules')] }).css;
          return `export default ${JSON.stringify(value)};`;
        }
      },
      configureServer(vite) {
        vite.middlewares.use('/__spacing', (_request, response) => {
          response.setHeader('Content-Type', 'text/html');
          response.end(
            `<!doctype html><html><head><style>body{margin:0} nte-card{--breakpoint:initial} nte-card > *{margin:0;min-height:20px;box-sizing:border-box} ${css}</style></head><body><script type="module">import '/nextrap-elements/nte-card/index.ts'; import '/nextrap-layout/ntl-card-row/index.ts'; window.ready = customElements.whenDefined('nte-card');</script></body></html>`,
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
  await page.waitForFunction(() => customElements.get('nte-card') && customElements.get('ntl-card-row'));

  // Alle Slot-Belegungen werden nach dem echten SlotVisibilityMixin ausgewertet, nicht per CSS simuliert.
  const result = await page.evaluate(async () => {
    const issues = [];
    let cases = 0;
    const parts = ['image', 'header', 'content', 'footer'];
    document.body.className = 'theme-test';
    const near = (actual, expected, label) => { if (!Number.isFinite(actual) || Math.abs(actual - expected) > 0.8) issues.push(`${label}: ${actual} != ${expected}`); };
    const settle = async el => {
      await el.updateComplete;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    };
    const make = (mask, variant, gap, linked) => {
      const el = document.createElement('nte-card');
      el.className = `style-default ${variant}`;
      el.style.setProperty('--gap', `${gap}px`);
      for (let i=0; i<4; i++) {
        if (!(mask & (1<<i))) continue;
        const child = document.createElement(i === 0 ? 'img' : 'div');
        if (i === 0) { child.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="240"/>'; child.alt = ''; }
        else child.textContent = parts[i];
        if (i !== 2) child.slot = parts[i];
        el.append(child);
      }
      if (linked) { const a = document.createElement('a'); a.slot = 'link'; a.href = '#target'; el.append(a); }
      document.body.append(el);
      return el;
    };
    for (const width of [360, 1000]) {
      document.body.style.width = `${width}px`;
      for (const gap of [0,16,40]) for (const linked of [false,true]) {
        for (const variant of ['', ...parts.map(p => `with-${p}-bleed`), 'all-bleed', 'header-inline', 'with-image-fullsize', 'with-image-fullsize with-image-bleed']) {
          for (let mask=0; mask<16; mask++) {
            const el = make(mask, variant, gap, linked);
            await settle(el);
            const sr = el.shadowRoot, wrapper = sr.getElementById('wrapper');
            const visible = parts.filter(p => getComputedStyle(sr.getElementById(p)).display !== 'none');
            const expectedParts = parts.filter((_,i) => mask & (1<<i));
            const label = `${width}/${gap}/${linked}/${variant}/${mask}`;
            if (visible.join() !== expectedParts.join()) issues.push(`${label}: Slot-Sichtbarkeit`);
            if (el.getAttribute('data-card-regions') !== expectedParts.join(' ')) issues.push(`${label}: Belegungszustand`);
            if (!mask) {
              if (getComputedStyle(wrapper).display !== 'none') issues.push(`${label}: leerer Rahmen`);
              near(el.getBoundingClientRect().height, 0, `${label}/leere Klickfläche`);
            } else {
              const wr = wrapper.getBoundingClientRect();
              const bleed = p => variant === 'all-bleed' || variant.split(' ').includes(`with-${p}-bleed`);
              for (const p of visible) {
                const rect = sr.getElementById(p).getBoundingClientRect();
                const inline = bleed(p) || (variant === 'header-inline' && p === 'header');
                near(rect.left-wr.left-2, inline ? 0 : 24, `${label}/${p}/links`);
                near(wr.right-2-rect.right, inline ? 0 : 24, `${label}/${p}/rechts`);
              }
              if ((mask & 1) && variant.includes('with-image-fullsize')) { const ir = sr.getElementById('image').getBoundingClientRect(); near(ir.height, ir.width * 1.5, `${label}/natürliche Bildhöhe`); }
              const first = visible[0], last = visible.at(-1);
              near(sr.getElementById(first).getBoundingClientRect().top-wr.top-2, bleed(first) ? 0 : 24, `${label}/oben`);
              near(wr.bottom-2-sr.getElementById(last).getBoundingClientRect().bottom, bleed(last) ? 0 : 24, `${label}/unten`);
              for (let i=1;i<visible.length;i++) near(sr.getElementById(visible[i]).getBoundingClientRect().top-sr.getElementById(visible[i-1]).getBoundingClientRect().bottom,gap,`${label}/Gap`);
            }
            el.remove(); cases++;
          }
        }
        for (const variant of ['with-image-overlay', 'overlay-mixin']) for (let mask=0;mask<16;mask++) {
          const el=make(mask,variant,gap,linked); await settle(el);
          const sr=el.shadowRoot, wr=sr.getElementById('wrapper').getBoundingClientRect();
          if (mask&1) {
            const im=sr.getElementById('image').getBoundingClientRect();
            near(im.left,wr.left+2,'Overlay Bild links'); near(im.right,wr.right-2,'Overlay Bild rechts'); near(im.top,wr.top+2,'Overlay Bild oben');
            if(mask&4){const cr=sr.getElementById('content').getBoundingClientRect(); near(cr.left,im.left,'Overlay Content links');near(cr.top,im.top,'Overlay Content oben');near(cr.right,im.right,'Overlay Content rechts');near(cr.bottom,im.bottom,'Overlay Content unten');}
            const tails=['header','footer'].filter((p,i)=>mask&(i===0?2:8)); let end=im.bottom;
            for(const p of tails){const r=sr.getElementById(p).getBoundingClientRect();near(r.top-end,gap,'Overlay Gap');end=r.bottom;}
            near(wr.bottom-2-end,tails.length?24:0,'Overlay unten');
          } else if(mask && getComputedStyle(sr.getElementById('wrapper')).display !== 'flex') issues.push('Overlay ohne Bild bleibt Grid');
          el.remove();cases++;
        }
      }
    }
    // Realer Layout-Elternknoten: Card-Default ohne --nt-text-gap und ohne lokalen --gap.
    for (const mode of ['mobile', 'desktop']) for (const gutter of [0,16,40]) {
      document.body.style.width = mode === 'mobile' ? '360px' : '1000px';
      for (const mask of [1,5]) for (const linked of [false,true]) {
        const row = document.createElement('ntl-card-row');
        row.style.cssText = `--breakpoint:initial;--cols:6;--gutter-x:${gutter}px;--gutter-y:${gutter}px;--gap:99px`;
        document.body.append(row);
        const cards = [0,1].map(() => {
          const card = make(mask,'with-image-bleed',16,linked);
          card.classList.replace('style-default','style-token-gap');
          card.style.removeProperty('--gap');
          row.append(card);
          return card;
        });
        await settle(row);
        row.setAttribute('mode',mode);
        for (const card of cards) await settle(card);
        const label = `Row/${mode}/${gutter}/${mask}/${linked}`;
        const [a,b] = cards.map(card => card.getBoundingClientRect());
        near(mode === 'mobile' ? b.top-a.bottom : b.left-a.right,gutter,`${label}/Card-Gap`);
        for (const card of cards) {
          const sr = card.shadowRoot;
          const wr = sr.getElementById('wrapper').getBoundingClientRect();
          const im = sr.getElementById('image').getBoundingClientRect();
          near(im.top,wr.top+2,`${label}/Bild oben`);
          near(im.left,wr.left+2,`${label}/Bild links`);
          near(im.right,wr.right-2,`${label}/Bild rechts`);
          near(parseFloat(getComputedStyle(sr.getElementById('wrapper')).rowGap),16,`${label}/Token-Gap`);
          if (mask&4) near(sr.getElementById('content').getBoundingClientRect().top-im.bottom,16,`${label}/Bild-Content-Gap`);
          if (im.bottom > wr.bottom-2+0.8) issues.push(`${label}/Bild überschreitet Rahmen`);
        }
        row.remove(); cases++;
      }
    }
    // Header werden innerhalb realer Flex-Reihen ausgerichtet, einschließlich Grid-Inhalten und Link-Wrappern.
    document.body.style.width = '1000px';
    const alignmentErrors = [];
    const onAlignmentError = event => {
      if (/ResizeObserver loop/.test(event.message)) alignmentErrors.push(event.message);
    };
    window.addEventListener('error', onAlignmentError);
    const alignmentRow = document.createElement('ntl-card-row');
    alignmentRow.style.cssText = '--breakpoint:initial;--cols:6;--gutter-x:24px;--gutter-y:24px';
    const makeHeaderCard = (title, intro, linked = false) => {
      const card = document.createElement('nte-card');
      card.className = 'style-default alignment-card';
      if (title) {
        const marker = document.createElement('span');
        marker.className = 'marker';
        marker.slot = 'header';
        marker.setAttribute('aria-hidden', 'true');
        const heading = document.createElement('h3');
        heading.slot = 'header';
        heading.textContent = title;
        card.append(marker, heading);
        if (intro !== undefined) {
          const paragraph = document.createElement('p');
          paragraph.slot = 'header';
          paragraph.textContent = intro;
          card.append(paragraph);
        }
      }
      const content = document.createElement('div');
      content.textContent = 'Inhalt';
      card.append(content);
      if (linked) {
        const link = document.createElement('a');
        link.slot = 'link';
        link.href = '#alignment-target';
        card.append(link);
      }
      return card;
    };
    const alignmentCards = [
      makeHeaderCard('Vorsorge', 'Kurz'),
      makeHeaderCard('Diagnostik', 'Eine längere Einführung zu den möglichen Untersuchungen. '.repeat(6), true),
      makeHeaderCard('Labor', 'Kurz'),
      makeHeaderCard('Beratung', 'Zusätzliche Informationen zur Untersuchung. '.repeat(2)),
      makeHeaderCard('Einzelne Card'),
      makeHeaderCard(),
    ];
    alignmentCards[2].style.cssText = '--cols:4;--min-width:280px;--max-width:300px';
    alignmentCards[3].style.setProperty('--cols', '8');
    alignmentRow.append(...alignmentCards);
    document.body.append(alignmentRow);
    const settleAlignment = async row => {
      await row.updateComplete;
      await Promise.all(Array.from(row.querySelectorAll('nte-card'), card => card.updateComplete));
      for (let frame = 0; frame < 4; frame++) await new Promise(resolve => requestAnimationFrame(resolve));
    };
    await settleAlignment(alignmentRow);
    alignmentRow.setAttribute('mode', 'desktop');
    const headerPart = card => card.shadowRoot.getElementById('header');
    const headerHeight = card => headerPart(card).getBoundingClientRect().height;
    // Gemischte Boxmodelle decken insbesondere Headerbänder mit Padding und Rahmen ab.
    headerPart(alignmentCards[0]).style.cssText = 'box-sizing:content-box;padding-block:4px;border-block:1px solid';
    headerPart(alignmentCards[1]).style.cssText = 'box-sizing:border-box;padding-block:10px;border-block:2px solid';
    await settleAlignment(alignmentRow);
    const naturalHeaders = alignmentCards.map(headerHeight);
    const naturalWidths = alignmentCards.map(card => card.offsetWidth);
    const naturalTops = alignmentCards.map(card => card.offsetTop);
    if (naturalHeaders[1] <= naturalHeaders[0] || naturalHeaders[1] <= Math.max(naturalHeaders[2], naturalHeaders[3])) {
      issues.push('Header-Test benötigt unterschiedlich hohe natürliche Reihen');
    }
    alignmentRow.classList.add('aligned');
    await settleAlignment(alignmentRow);
    for (const [left, right] of [[0, 1], [2, 3]]) {
      const maximum = Math.max(naturalHeaders[left], naturalHeaders[right]);
      near(headerHeight(alignmentCards[left]), maximum, 'Header-Reihe/linke Card');
      near(headerHeight(alignmentCards[right]), maximum, 'Header-Reihe/rechte Card');
    }
    near(headerHeight(alignmentCards[4]), naturalHeaders[4], 'Einzelner Header behält natürliche Höhe');
    if (getComputedStyle(headerPart(alignmentCards[5])).display !== 'none') issues.push('Leerer Header wird sichtbar');
    alignmentCards.forEach((card, index) => {
      near(card.offsetWidth, naturalWidths[index], 'Ausrichtung erhält Card-Breite');
      near(card.offsetTop, naturalTops[index], 'Ausrichtung erhält Flex-Reihen');
    });
    if (!alignmentCards[1].shadowRoot.querySelector('a[part="link"][href="#alignment-target"]')) {
      issues.push('Headerausrichtung verändert den Link-Wrapper');
    }
    cases++;

    // Layoutkoordinaten dürfen nicht mit optischen Transforms verwechselt werden.
    alignmentCards[1].style.transform = 'translateY(17px)';
    await settleAlignment(alignmentRow);
    near(headerHeight(alignmentCards[0]), headerHeight(alignmentCards[1]), 'Transform-unabhängige Reihenzuordnung');
    alignmentCards[1].style.removeProperty('transform');
    const paragraph = alignmentCards[1].querySelector('p[slot="header"]');
    paragraph.textContent = 'Kurz';
    await settleAlignment(alignmentRow);
    const shrunken = headerHeight(alignmentCards[0]);
    near(shrunken, headerHeight(alignmentCards[1]), 'Kürzerer Untertitel bleibt ausgerichtet');
    if (shrunken >= naturalHeaders[1] - 1) issues.push('Kürzerer Untertitel behält alte Mindesthöhe');
    const marker = alignmentCards[0].querySelector('.marker');
    marker.style.height = '180px';
    await settleAlignment(alignmentRow);
    near(headerHeight(alignmentCards[0]), headerHeight(alignmentCards[1]), 'Gewachsenes Icon');
    if (headerHeight(alignmentCards[1]) < 180) issues.push('Iconhöhe wird nicht berücksichtigt');
    marker.style.removeProperty('height');
    await settleAlignment(alignmentRow);
    near(headerHeight(alignmentCards[0]), shrunken, 'Geschrumpftes Icon gibt Mindesthöhe frei');
    paragraph.textContent = 'Eine neue lange Einführung verändert die natürliche Headerhöhe. '.repeat(7);
    await settleAlignment(alignmentRow);
    near(headerHeight(alignmentCards[0]), headerHeight(alignmentCards[1]), 'Gewachsener Untertitel');
    if (headerHeight(alignmentCards[0]) <= shrunken + 1) issues.push('Gewachsener Untertitel wird nicht berücksichtigt');
    cases++;

    // Bei schmalerer Breite erzwingen vorhandene Min-/Max-Breiten andere Umbrüche; einzelne Reihen lösen sich.
    document.body.style.width = '720px';
    await settleAlignment(alignmentRow);
    if (alignmentCards[2].offsetTop === alignmentCards[3].offsetTop) issues.push('Min-Breite erzwingt im Test keinen Umbruch');
    for (const index of [2, 3]) {
      if (headerPart(alignmentCards[index]).style.minBlockSize) issues.push('Umgebrochene einzelne Card behält Mindesthöhe');
    }
    near(alignmentCards[2].offsetWidth, 280, 'Card-Min-Breite bleibt aktiv');
    document.body.style.width = '1000px';
    await settleAlignment(alignmentRow);
    near(headerHeight(alignmentCards[2]), headerHeight(alignmentCards[3]), 'Wieder gemeinsame Reihe');
    near(alignmentCards[2].offsetWidth, 300, 'Card-Max-Breite bleibt aktiv');
    cases++;

    // Unsichtbare Cards, mobile Stapel und deaktivierte Styles geben nur eigene Mindesthöhen frei.
    alignmentCards[1].style.visibility = 'hidden';
    await settleAlignment(alignmentRow);
    if (headerPart(alignmentCards[0]).style.minBlockSize) issues.push('Einziger sichtbarer Header behält Mindesthöhe');
    alignmentCards[1].style.removeProperty('visibility');
    await settleAlignment(alignmentRow);
    alignmentRow.style.display = 'none';
    await settleAlignment(alignmentRow);
    if (alignmentCards.some(card => headerPart(card).style.minBlockSize)) issues.push('Verborgene Row behält Mindesthöhen');
    alignmentRow.style.removeProperty('display');
    await settleAlignment(alignmentRow);
    alignmentRow.setAttribute('mode', 'mobile');
    await settleAlignment(alignmentRow);
    if (alignmentCards.some(card => headerPart(card).style.minBlockSize)) issues.push('Mobiler Stapel behält Mindesthöhen');
    alignmentRow.setAttribute('mode', 'desktop');
    await settleAlignment(alignmentRow);
    alignmentRow.classList.remove('aligned');
    await settleAlignment(alignmentRow);
    if (alignmentCards.some(card => headerPart(card).style.minBlockSize)) issues.push('Deaktivierter Style behält Mindesthöhen');
    alignmentRow.classList.add('aligned');
    await settleAlignment(alignmentRow);
    cases++;

    // Verschachtelte Rows erben den Schalter nicht und werden vom äußeren Controller nicht mitgemessen.
    const nestedRow = document.createElement('ntl-card-row');
    nestedRow.style.cssText = '--breakpoint:initial;--cols:6;--gutter-x:16px;--gutter-y:16px';
    const nestedCards = [makeHeaderCard('Innen', 'Kurz'), makeHeaderCard('Innen', 'Längere innere Einführung. '.repeat(4))];
    nestedRow.append(...nestedCards);
    alignmentCards[0].append(nestedRow);
    await settleAlignment(nestedRow);
    nestedRow.setAttribute('mode', 'desktop');
    await settleAlignment(alignmentRow);
    if (getComputedStyle(nestedRow).getPropertyValue('--card-header-alignment').trim() !== 'none') {
      issues.push('Verschachtelte Row erbt die Aktivierung');
    }
    if (nestedCards.some(card => headerPart(card).style.minBlockSize)) issues.push('Äußere Row richtet verschachtelte Cards aus');
    near(headerHeight(alignmentCards[0]), headerHeight(alignmentCards[1]), 'Äußerer Header bleibt unabhängig');
    nestedRow.remove();
    cases++;

    // Entfernen, Reconnect und fremde Inline-Werte dürfen keine veralteten Mindesthöhen hinterlassen.
    const removedHeader = headerPart(alignmentCards[0]);
    alignmentCards[0].remove();
    await settleAlignment(alignmentRow);
    if (removedHeader.style.minBlockSize) issues.push('Entfernte Card behält eigene Mindesthöhe');
    alignmentRow.prepend(alignmentCards[0]);
    await settleAlignment(alignmentRow);
    alignmentRow.remove();
    if (alignmentCards.some(card => headerPart(card).style.minBlockSize)) issues.push('Disconnect behält Mindesthöhen');
    document.body.append(alignmentRow);
    await settleAlignment(alignmentRow);
    near(headerHeight(alignmentCards[0]), headerHeight(alignmentCards[1]), 'Reconnect richtet wieder aus');
    alignmentRow.classList.remove('aligned');
    await settleAlignment(alignmentRow);
    const ownedHeader = headerPart(alignmentCards[0]);
    ownedHeader.style.setProperty('min-block-size', '31px', 'important');
    alignmentRow.classList.add('aligned');
    await settleAlignment(alignmentRow);
    alignmentRow.classList.remove('aligned');
    await settleAlignment(alignmentRow);
    if (ownedHeader.style.minBlockSize !== '31px' || ownedHeader.style.getPropertyPriority('min-block-size') !== 'important') {
      issues.push('Ursprünglicher Inline-Wert wird nicht wiederhergestellt');
    }
    alignmentRow.classList.add('aligned');
    await settleAlignment(alignmentRow);
    ownedHeader.style.minBlockSize = '43px';
    alignmentRow.classList.remove('aligned');
    await settleAlignment(alignmentRow);
    if (ownedHeader.style.minBlockSize !== '43px') issues.push('Fremde Inline-Änderung wird überschrieben');
    alignmentRow.remove();
    window.removeEventListener('error', onAlignmentError);
    issues.push(...alignmentErrors);
    cases++;

    // Dynamische Textknoten sowie verschachtelte leere Slots dürfen äußeren Content nicht ausblenden.
    const el=make(0,'with-content-bleed',16,false); await settle(el);
    el.append(document.createTextNode('Text')); await settle(el);
    if(el.getAttribute('data-card-regions')!=='content') issues.push('Textknoten nicht erkannt');
    const inner=document.createElement('nte-card');el.append(inner);await settle(el);
    if(getComputedStyle(el.shadowRoot.getElementById('content')).display==='none') issues.push('Verschachtelte leere Card blendet äußeren Content aus');
    el.replaceChildren();await settle(el);
    if(getComputedStyle(el.shadowRoot.getElementById('wrapper')).display!=='none') issues.push('Dynamisch geleerter Rahmen');
    el.remove();
    return {cases,issues};
  });
  assert.deepEqual(result.issues, [], JSON.stringify(result.issues.slice(0,40),null,2));
  console.log(`OK: ${result.cases} Card-Geometriefälle einschließlich Bleed/Overlay sowie dynamische Slots und ausgerichtete Card-Header`);
} finally {
  await browser?.close();
  await server.close();
}
