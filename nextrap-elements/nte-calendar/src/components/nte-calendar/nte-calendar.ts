import { html, nextrap_element, unsafeCSS } from '@nextrap/nt-core';
import { resetStyle } from '@nextrap/style-reset';
import type { PropertyValues } from 'lit';
import { DAY, iso, parse, label, month } from '../../lib/dates';
import style from './nte-calendar.scss?inline';

export class NteCalendar extends nextrap_element() {
    static override styles = [unsafeCSS(resetStyle), unsafeCSS(style)];
    static override properties = {
        start: {}, end: {},
        maxSelections: {type: Number, attribute: 'max-selections'},
        availableDates: {type: Array, attribute: 'available-dates'},
        value: {type: Array, noAccessor: true},
        weeks: {state: true}
    };

    declare start: string;
    declare end: string;
    declare maxSelections: number;
    declare availableDates: string[];
    private declare weeks: number;

    constructor() {
        super();
        this.start = '';
        this.end = '';
        this.maxSelections = 3;
        this.availableDates = [];
        this.weeks = 6;
    }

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

    override render() {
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
                    const firstMonth = month.format(Math.max(start, monday));
                    const lastMonth = month.format(last);
                    const heading = firstMonth !== lastMonth ? firstMonth + ' / ' + lastMonth : firstMonth;
                    const showMonth = w === 0 || firstMonth !== lastMonth || month.format(monday - 7 * DAY) !== firstMonth;
                    return html`
                        ${showMonth ? html`<div class="month" part="month">${heading}</div>` : ''}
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
            <div role="status" part="status">${this.selected.length} von ${this.limit} ausgewählt</div>
            ${first + count * 7 * DAY <= end ? html`<button type="button" part="more"
                @click=${() => this.weeks += 4}>Später</button>` : ''}
        `;
    }
}

if (!customElements.get('nte-calendar')) customElements.define('nte-calendar', NteCalendar);
declare global {
    interface HTMLElementTagNameMap { 'nte-calendar': NteCalendar }
}
