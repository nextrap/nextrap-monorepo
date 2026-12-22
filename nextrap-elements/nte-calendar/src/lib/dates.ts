// UTC verhindert Verschiebungen der Kalendertage an Zeitumstellungen.
export const DAY = 86400000;
export const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const parse = (date: string) => {
    const ms = Date.parse(date);
    return Number.isFinite(ms) && iso(ms) === date ? ms : NaN;
};
export const label = new Intl.DateTimeFormat('de-DE', {dateStyle: 'full', timeZone: 'UTC'});
export const month = new Intl.DateTimeFormat('de-DE', {month: 'long', year: 'numeric', timeZone: 'UTC'});
