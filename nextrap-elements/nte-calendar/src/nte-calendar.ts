import { LitElement, css, html, type PropertyValues } from 'lit';

const DAY = 86400000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const parse = (date: string) => {
    const ms = Date.parse(date);
    return Number.isFinite(ms) && iso(ms) === date ? ms : NaN;
};
const label = new Intl.DateTimeFormat('de-DE', {dateStyle: 'full', timeZone: 'UTC'});
const month = new Intl.DateTimeFormat('de-DE', {month: 'long', year: 'numeric', timeZone: 'UTC'});

export class NteCalendar extends LitElement {
    static override properties = {
        start: {}, end: {},
        maxSelections: {type: Number, attribute: 'max-selections'},
        availableDates: {type: Array, attribute: 'available-dates'},
        value: {type: Array, noAccessor: true},
        weeks: {state: true}
    };

    start = '';
    end = '';
    maxSelections = 3;
    availableDates: string[] = [];
    private weeks = 6;
    private selected: string[] = [];

    get value(): string[] { return [...this.selected]; }
    set value(dates: string[]) {
        const old = this.selected;
        this.selected = Array.isArray(dates) ? [...new Set(dates)] : [];
        this.requestUpdate('value', old);
    }

    private get limit() {
        return Number.isSafeInteger(this.maxSelections) && this.maxSelections > 0 ? this.maxSelections : 3;
    }

    protected override willUpdate(changes: PropertyValues) {
        if (changes.has('start') || changes.has('end')) this.weeks = 6;
        const allowed = new Set(Array.isArray(this.availableDates) ? this.availableDates : []);
        this.selected = this.selected.filter(d => allowed.has(d) && parse(d) >= parse(this.start)
            && d <= this.end && Number.isFinite(parse(this.end))).slice(0, this.limit);
    }

    private toggle(date: string) {
        if (this.selected.includes(date)) this.value = this.selected.filter(d => d !== date);
        else if (this.selected.length < this.limit) this.value = [...this.selected, date];
        else return;
        this.dispatchEvent(new Event('change', {bubbles: true, composed: true}));
    }

    protected override render() {
        const start = parse(this.start), end = parse(this.end);
        if (!(start <= end)) return html``;
        // Die erste Zeile beginnt immer montags.
        const first = start - ((new Date(start).getUTCDay() + 6) % 7) * DAY;
        const available = new Set(Array.isArray(this.availableDates) ? this.availableDates : []);
        const count = Math.min(this.weeks, Math.floor((end - first) / (7 * DAY)) + 1);
        return html`
            <div class="grid" part="grid">
                ${['Mo','Di','Mi','Do','Fr','Sa','So'].map(day => html`<strong>${day}</strong>`)}
                ${Array.from({ length: count }, (_, w) => {
                    const monday = first + w * 7 * DAY;
                    const last = Math.min(end, monday + 6 * DAY);
                    return html`
                        <div class="month" part="month">${month.format(Math.max(start, monday))}
                            ${month.format(last) !== month.format(Math.max(start, monday)) ? ' / ' + month.format(last) : ''}
                        </div>
                        ${Array.from({length: 7}, (_, i) => {
                            const ms = monday + i * DAY;
                            if (ms < start || ms > end) return html`<span></span>`;
                            const date = iso(ms), selected = this.selected.includes(date);
                            const open = available.has(date);
                            return html`<button type="button" part=${selected ? 'day selected' : open ? 'day available' : 'day unavailable'}
                                aria-label=${label.format(ms)} aria-pressed=${selected}
                                ?disabled=${!open || (!selected && this.selected.length >= this.limit)}
                                @click=${() => this.toggle(date)}>${new Date(ms).getUTCDate()}.</button>`;
                        })}
                    `;
                })}
            </div>
            <div role="status">${this.selected.length} von ${this.limit} ausgewählt</div>
            ${first + count * 7 * DAY <= end ? html`<button type="button" part="more"
                @click=${() => this.weeks += 4}>Später</button>` : ''}
        `;
    }

    static override styles = css`
        :host { display:block }
        .grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:var(--nte-calendar-gap,.25rem); text-align:center }
        .month { grid-column:1/-1; text-align:left; font-size:.85em; margin-top:.4em }
        button { border:0; border-radius:var(--nte-calendar-radius,.3rem); color:inherit; font:inherit;
            padding:.5em 0; cursor:pointer; background:var(--nte-calendar-available,#def3e8) }
        button:disabled { background:var(--nte-calendar-unavailable,#eceff1); color:var(--nte-calendar-muted,#666); cursor:default }
        button[aria-pressed=true] { background:var(--nte-calendar-selected,#145b49); color:var(--nte-calendar-on-selected,white); font-weight:bold }
        button:enabled:hover,button:focus-visible { outline:2px solid currentColor; outline-offset:-3px }
        [part=more] { width:100% }
        [role=status] { margin:.5em 0 }
    `;
}

if (!customElements.get('nte-calendar')) customElements.define('nte-calendar', NteCalendar);
declare global {
    interface HTMLElementTagNameMap { 'nte-calendar': NteCalendar }
}
