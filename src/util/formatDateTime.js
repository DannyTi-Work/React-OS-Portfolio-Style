export function formatDateTime(value) {
    const date = new Date(value);
    return [date.toLocaleDateString("en-GB"), date.toLocaleTimeString("en-GB")];
}

export function formatDateTimeLabel(value) {
    const [date, time] = formatDateTime(value);
    return `[ ${date} | ${time} ]`;
}
