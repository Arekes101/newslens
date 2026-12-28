/** "2026-05-04T10:00:00Z" becomes "4 May 2026, 10:00" in the reader's language and time zone. */
export function formatDate(value) {
    const date = new Date(value ?? '');
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
