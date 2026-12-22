# nte-input

Minimal input wrapper for Nextrap.

`nte-input` itself only renders the frame around a control:

- a label beside the control by default (above it with `is-compact`)
- a bordered control box
- a validation area below the control
- an optional input aid area below the control

The actual control markup is provided through statically registered plugins.

Built-in plugins currently cover:
- text / email / password
- textarea
- select
- select-radio
- checkbox
- switch (base style from `@nextrap/style-switch`)
- token-input

## Installation

```bash
npm install @nextrap/nte-input
```

## Plugin interface

Plugins are classes.
The package exposes:

- `NteInputPluginInterface`
- `AbstractNteInputPlugin`

Typical plugin shape:

```ts
class MyPlugin extends AbstractNteInputPlugin {
  static readonly types = ['text'];

  render(context: NteInputRenderContext) {
    return html`...`;
  }
}
```

`NteInputRenderContext` now only contains the host element and the normalized type.
Inside the shared Shadow DOM, plugins should usually use the fixed ids `main-control` and `validation-content`.
For special cases, `getControlId()` can be overridden. By default it returns the id of `getFormElement()`.

The host element forwards these plugin APIs via:

```ts
element.value;
element.value = ...;
element.selectedOptions;
```

`nte-input` is also form-associated, so `new FormData(form)` can read named `nte-input` elements directly.

For object-based read/write access across several controls, use the shared Browser Utils accessor:

```ts
import { FormDataAccessor } from '@trunkjs/browser-utils';

const accessor = new FormDataAccessor(container);
accessor.data = { email: 'mail@example.com' };
console.log(accessor.data);
```

`@nextrap/nte-input` does not maintain or re-export a separate accessor implementation.

Built-in value behavior:

- text / email / password / textarea → `string`
- select → `string`
- checkbox / switch → `boolean`
- select-radio → `string[]`
- token-input → `string[]`

A plugin may register multiple input types, but each type may only be registered once.

## Usage

```ts
import { html } from 'lit';
import { AbstractNteInputPlugin, NteInput, type NteInputRenderContext } from '@nextrap/nte-input';

class TextPlugin extends AbstractNteInputPlugin {
  static readonly types = ['text', 'email', 'password'];

  render(context: NteInputRenderContext) {
    const { type } = context;

    return html`
      <input
        id="main-control"
        type=${type}
        placeholder=${this.host.getAttribute('placeholder') ?? ''}
        aria-describedby="validation-content"
      />
    `;
  }
}

NteInput.registerPlugin(TextPlugin);
```

```html
<nte-input label="E-Mail" type="email" placeholder="name@example.com"></nte-input>
<nte-input label="Kommentar" type="textarea" value="Erster Text"></nte-input>
<nte-input label="Status" type="select" validation-message="Bitte auswählen.">
  <options>
    <option value="draft">Entwurf</option>
    <option value="active">Aktiv</option>
  </options>
</nte-input>
<nte-input label="Status" type="select" data-options="draft|Entwurf;active|Aktiv"></nte-input>
<nte-input label="Status" type="select-radio" value="active" data-options="draft|Entwurf;active|Aktiv"></nte-input>
<nte-input label="Tags" type="select-radio" multiple value='["news"]' data-options='[{"value":"news","label":"News"},{"value":"events","label":"Events"}]'></nte-input>
<nte-input label="Schlagworte" type="token-input" value='["news"]' data-options='[{"value":"news","label":"News"},{"value":"events","label":"Events"}]'></nte-input>
<nte-input label="AGB akzeptieren" type="checkbox" checked></nte-input>
<nte-input label="Benachrichtigungen" type="switch" checked></nte-input>
<nte-input
  type="switch"
  label="Veröffentlichung"
  off-text="Nicht veröffentlicht"
  on-text="Veröffentlicht"
></nte-input>
<nte-input label="Benutzername" type="text">
  <span slot="input-aid">Nur Kleinbuchstaben, Zahlen, Punkt und Bindestrich verwenden.</span>
</nte-input>
```

The optional `off-text` and `on-text` attributes display a changing status
label immediately to the right of the switch. The outer `label` stays fixed
in the left form column. If only one state text is supplied, the status
text is omitted for the other state.

## Inline editing

```html
<nte-input inline-edit name="altText" label="Alt-Text" maxlength="255">
  <span slot="empty">Kein Alt-Text</span>
  <span slot="edit">Bearbeiten</span>
  <span slot="description">Beschreibe kurz das Bildmotiv.</span>
</nte-input>
```

For `text` and `textarea`, `inline-edit` (`inlineEdit`) shows the confirmed
value first. The `empty` slot defaults to “Nicht gesetzt” for null, undefined
or an empty string. The `edit` slot defaults to “Ändern”. Supply text or
non-interactive markup inside the button. Use `save-label` and `cancel-label`
to replace “Speichern” and “Abbrechen”. The description stays available in
both views. Read-only and disabled fields omit the edit action.

Save or Enter confirms a valid change. Enter inserts a newline in a textarea.
Blur keeps the editor open. Escape or Cancel discards the draft. Typing leaves
`value` and FormData unchanged. An unchanged draft emits no event.

For local edits listen to `change` or the surrounding `tj-form`'s `update`.
For remote persistence register the request synchronously on the field's
non-bubbling `update` event. Use one save path per field.

```ts
import type { NteInput, NteInputUpdateDetail } from '@nextrap/nte-input';

function bindSave(field: NteInput, save: (value: string) => Promise<void>) {
  field.addEventListener('update', event => {
    const { value, waitUntil } = (event as CustomEvent<NteInputUpdateDetail>).detail;
    waitUntil(save(value));
  });
}
```

The event also carries `detail.previousValue`. Report errors in the application
and let the promise reject to keep the draft open. While pending, repeated
confirmation is blocked. With no promise or after success, the host updates its
value and emits one bubbling, composed `change`. Key fields by record ID when
switching records during a request.

Use parts `edit`, `save` and `cancel` for actions. Only truncate the preview:

```css
.sidebar nte-input::part(preview) {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
```

## Label layout and description

By default the label is placed on the left. Without a `label` attribute the label area disappears and the control takes the full row. Explicit `label=""` or whitespace-only labels retain the empty label element and reserve the left column; in `.is-compact` an empty string reserves no vertical space. Use `aria-label` when the visible label is empty. Textareas, select-radio groups and token inputs align labels at the top. Set `--nte-input-label-columns`
(default: `4`) on a theme, container or input to choose its width in a
12-column grid. The `is-compact` class stacks the label above the control;
both layouts can be used with the existing size classes `sm`, `md`, `lg`,
`xl` and `xxl`.

```html
<nte-input label="Benutzername" type="text"></nte-input>
<nte-input class="is-compact is-sm" label="Benutzername" type="text"></nte-input>
<nte-input class="is-inline" type="select" data-options='[{"value":"draft","label":"Entwurf"},{"value":"published","label":"Veröffentlicht"}]'></nte-input>
<nte-input label="Benutzername" type="text">
  <span slot="description">Dieser Name wird öffentlich angezeigt.</span>
</nte-input>
```

The optional `is-inline` class makes the host `inline-block` so it takes its content width instead of the full line. Native `select` controls contribute the width required by their options, including in inline layouts, without setting an explicit width. Standard block layouts and `.is-compact` remain unchanged.

The description slot appears in a native popover next to the label, opened
by the information button on hover or click. It is independent of the
existing `input-aid` slot underneath the field.

The public `is-compact()` Sass mixin implements the compact layout.
`tj-responsive` can toggle the compact class externally, without
breakpoint logic inside `nte-input`:

```html
<tj-responsive>
  <nte-input class="-xl:is-compact" label="Benutzername" type="text"></nte-input>
</tj-responsive>
```

The website/theme provides `tj-responsive`; the input does not register it.

## Textarea auto grow

The built-in `textarea` plugin grows with its content and uses the theme's
minimum and maximum heights as its natural sizing range. It also syncs the
host `value` property with the internal `<textarea>`.

Set `height`, `min-height` or `max-height` directly on `nte-input` to control
the available height. By default these are `auto`, `0` and `none`. The internal
wrapper inherits all three values, and overflowing text scrolls inside the
textarea. Use non-percentage lengths such as `px`, `rem` or `vh`; percentage
heights are resolved again against the host and should not be used.

The natural sizing range is configured through the theme map passed to `theme()`:

```scss
@use 'sass:map';
@use '@nextrap/nte-input/src/styles/theme';

$myTheme: map.merge(
  theme.$themeBootstrap,
  (
    textarea-min-height: 6rem,
    textarea-max-height: 16rem,
  )
);

nte-input.style-default {
  @include theme.theme($myTheme);
}
```

## Select options

The built-in `select` and `select-radio` plugins support two option sources:

1. `data-options` attribute
2. an `<options>` wrapper inside `<nte-input>`

If parsed `data-options` exist, they have priority and `<options>` content is ignored.

Supported `data-options` formats:

```html
<nte-input type="select" data-options="draft|Entwurf;active|Aktiv"></nte-input>
<nte-input type="select" data-options='[{"value":"draft","label":"Entwurf"},{"value":"active","label":"Aktiv"}]'></nte-input>
```

For `type="select"`, the plugin renders either `data-options` or the `<options>` content into the internal `<select>`.
The option matching the current host `value` is selected.

For `type="select-radio"`, the same options are rendered as a radio group.
If `multiple` is set, it renders checkboxes instead.
The current host `value` is synced into the checked state, and user changes are written back to `value`.
For `select-radio`, `value` is handled as a `string[]`.

For `type="token-input"`, the same option sources are used as suggestions for a token field.
The plugin renders selected values as removable tokens and keeps `value` as a `string[]`.
Users can add tokens with `Enter`, `,` or `;` and remove tokens via the built-in remove button.
Values are deduplicated automatically.
If the boolean `strict` attribute is set, only option values from `data-options` or `<options>` may be added.
Free custom values are ignored in that mode.

## Validation and input aid

`nte-input` supports two helper areas below the control:

- `validation-message` or `slot="validation"`
- `slot="input-aid"`

Behavior:
- validation is rendered as a red bubble below the control
- input aid is rendered as a neutral bubble below the validation bubble
- input aid expands on `:focus-within`
- if both exist, validation is shown first and input aid below it
- empty named slots are detected through the `.slot-empty` class added by `nte_element`

Example:

```html
<nte-input
  label="Passwort"
  type="password"
  invalid
  validation-message="Bitte mindestens 12 Zeichen eingeben."
>
  <span slot="input-aid">Nutze Groß-/Kleinbuchstaben, Zahlen und Sonderzeichen.</span>
</nte-input>
```

## SCSS mixins

The package exposes its styling mixins from `src/styles/*`.
The bundled `src/styles/index.scss` applies the same defaults automatically for `nte-input.style-default`.

```scss
@use '@nextrap/nte-input/src/styles/theme';
@use '@nextrap/nte-input/src/styles/floating-labels';
@use '@nextrap/nte-input/src/styles/select-radio-vertical';
@use '@nextrap/nte-input/src/styles/size';

nte-input.style-default {
  @include theme.theme(theme.$themeBootstrap);
}

nte-input.style-carbon {
  @include theme.theme(theme.$themeCarbon);
}

nte-input.style-default.with-hoverlabel,
nte-input.style-carbon.with-hoverlabel {
  @include floating-labels.floating-labels();
}

.default.select-radio-vertical {
  nte-input[type='select-radio'] {
    @include select-radio-vertical.select-radio-vertical();
  }
}
```

`theme()` styles the shared nte-input frame, helper bubbles, checkbox/select-radio layout and token presentation based on a theme map.
The package exports `theme.$themeDefaults`, `theme.$themeBootstrap` and `theme.$themeCarbon`.
`theme.$themeCarbon` applies a Carbon-like alternative with square corners, neutral filled controls and a stronger bottom-border focus style.
It uses the same shared scale variables, so `with-hoverlabel` and the size classes also work there.

`floating-labels()` turns the normal label into a floating Bootstrap-like label.
It increases the control height / spacing from the `$minHeight` SCSS argument and floats the label automatically on focus, when a value exists, when a placeholder exists, or when the active plugin returns `true` from `isHoverlabelActive()`.

`select-radio-vertical()` is intended for `type="select-radio"` and should usually be applied from a form or container selector.
It styles only descendant `nte-input[type="select-radio"]` elements and lays out their options side by side inside the input.
It uses SCSS arguments with defaults instead of component CSS variables.

`size()` is a small helper mixin that sets the shared CSS scale variables used by `theme()` and `floating-labels()`.
It accepts separate scales for spacing, label and input.
The bundled `src/styles/index.scss` already defines example classes: `sm`, `md`, `lg`, `xl`, `xxl`.

```scss
@use '@nextrap/nte-input/src/styles/size';

nte-input.is-sm {
  @include size.size(0.875, 0.875, 0.875);
}

nte-input.is-xxl {
  @include size.size(1.35, 1.15, 1.15);
}
```

## Notes

- Plugins are registered via TypeScript classes.
- `registerPlugin()` stores every type individually in the internal registry.
- `nte-input` resolves the plugin once and keeps that plugin instance.
- The plugin class handles render, lifecycle, value access, selected options and form value.
- For `type="checkbox"`, the label text is rendered by the checkbox plugin next to the checkbox, and the normal frame is omitted.
- For `type="token-input"`, option labels are used as suggestions, but free custom values are also allowed.
