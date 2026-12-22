// UTC verhindert Verschiebungen der Kalendertage an Zeitumstellungen.
export const DAY = 86400000;
export const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const parse = (date: string) => {
    const ms = Date.parse(date);
    return Number.isFinite(ms) && iso(ms) === date ? ms : NaN;
};
export const label = new Intl.DateTimeFormat('de-DE', {dateStyle: 'full', timeZone: 'UTC'});
export const month = new Intl.DateTimeFormat('de-DE', {month: 'long', year: 'numeric', timeZone: 'UTC'});

// Ein Monatsblock enthält nie Tage des Nachbarmonats. Die Lücke vor dem
// ersten sichtbaren Tag wird über seine Spalte im Montagsraster erzeugt.
export function calendarMonths(start: number, end: number, count: number, hidePast: boolean) {
    const cursor = new Date(start);
    cursor.setUTCDate(1);
    const blocks = [];
    while (cursor.getTime() <= end && blocks.length < count) {
        const first = cursor.getTime();
        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
        const visible = hidePast ? Math.max(first, start) : first;
        const days = Array.from({length: (cursor.getTime() - visible) / DAY}, (_, i) => visible + i * DAY);
        blocks.push({ title: month.format(first), offset: (new Date(visible).getUTCDay() + 6) % 7, days });
    }
    return { blocks, more: cursor.getTime() <= end };
}
