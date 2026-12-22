import { html, nextrap_element, unsafeCSS } from '@nextrap/nt-core';
import { resetStyle } from '@nextrap/style-reset';
import type { PropertyValues } from 'lit';
import { calendarMonths, iso, parse, label } from '../../lib/dates';
import style from './nte-calendar.scss?inline';

export class NteCalendar extends nextrap_element() {
    static override styles = [unsafeCSS(resetStyle), unsafeCSS(style)];
    static override properties = {
        start: {}, end: {},
        maxSelections: {type: Number, attribute: 'max-selections'},
        availableDates: {type: Array, attribute: 'available-dates'},
        value: {type: Array, noAccessor: true},
        pastDays: {attribute: 'past-days'},
        months: {state: true}
    };

    declare start: string;
    declare end: string;
    declare maxSelections: number;
    declare availableDates: string[];
    declare pastDays: 'muted' | 'hidden';
    private declare months: number;

    constructor() {
        super();
        this.start = '';
        this.end = '';
        this.maxSelections = 3;
        this.availableDates = [];
        this.pastDays = 'muted';
        this.months = 2;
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
        if (changes.has('start') || changes.has('end')) this.months = 2;
        const allowed = new Set(Array.isArray(this.availableDates) ? this.availableDates : []);
        this.selected = this.selected.filter(d => allowed.has(d) && parse(d) >= parse(this.start)
            && d <= this.end && Number.isFinite(parse(this.end))).slice(0, this.limit);
    }

    private toggle(date: string) {
        if (this.selected.includes(date)) this.value = this.selected.filter(d => d !== date);
        else if (this.selected.length < this.limit) this.value = [...this.selected, date];
        else {
            this.dispatchEvent(new CustomEvent('nte-calendar-limit', {
                bubbles: true, composed: true, detail: { limit: this.limit },
            }));
            return;
        }
        this.dispatchEvent(new Event('change', {bubbles: true, composed: true}));
    }

    override render() {
        const start = parse(this.start), end = parse(this.end);
        if (!(start <= end)) return html``;
        const available = new Set(Array.isArray(this.availableDates) ? this.availableDates : []);
        const { blocks, more } = calendarMonths(start, end, this.months, this.pastDays === 'hidden');
        return html`
            ${blocks.map(({title, offset, days}) => html`
                <section class="grid" part="grid" aria-label=${title}>
                    <div class="month" part="month">${title}</div>
                    ${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(day =>
                        html`<span part="weekday">${day}</span>`)}
                    ${Array.from({length: offset}, () => html`<span aria-hidden="true"></span>`)}
                    ${days.map(ms => {
                        const date = iso(ms), selected = this.selected.includes(date);
                        const open = ms >= start && ms <= end && available.has(date);
                        const part = ms < start ? 'past unavailable' : selected ? 'selected' : open ? 'available' : 'unavailable';
                        return html`<button type="button" part=${'day ' + part}
                            aria-label=${label.format(ms)} aria-pressed=${selected}
                            ?disabled=${!open}
                            @click=${() => this.toggle(date)}>${new Date(ms).getUTCDate()}.</button>`;
                    })}
                </section>
            `)}
            <div role="status" part="status">${this.selected.length} von ${this.limit} ausgewählt</div>
            ${more ? html`<button type="button" part="more"
                @click=${() => this.months++}>Später</button>` : ''}
        `;
    }
}

if (!customElements.get('nte-calendar')) customElements.define('nte-calendar', NteCalendar);
declare global {
    interface HTMLElementTagNameMap { 'nte-calendar': NteCalendar }
}
