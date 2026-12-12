const paths = {
  courses: 'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15',
  timetable: 'M3 4h18v16H3z M3 9h18M8 9v11m6-11v11M3 14h11',
  calendar: 'M3 5h18v16H3zM3 10h18M8 3v5m8-5v5M7 14h3m4 0h3m-10 3h3',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  plus: 'M4 12h16M12 4v16',
  check: 'm4 12 5 5L20 6',
  clear: 'M5 5l14 14m-14 0L19 5',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.4',
  print: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1',
  download: 'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5',
  down: 'm6 9 6 6 6-6',
  next: 'm9 6 6 6-6 6',
  prev: 'm15 6-6 6 6 6',
  filter: 'M3 7h8m4 0h6M3 17h3m4 0h11m-10-12h4v4h-4zM6 15h4v4H6z',
  plan: 'M9 5h10v15H5V5h4M9 3h6v4H9z M8 13l3 3 5-5',
  link: 'M8 6H4v14h14v-5M13 4h7v7m0-7L10 14',
  warning: 'M12 3 2 21h20ZM12 10v4m0 3v.4',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l4 2',
  edit: 'm4 15 12-12 5 5-12 12-6 1z M13 6l5 5',
  copy: 'M8 8h13v13H8zM15 5V3H3v12h2',
  pin: 'M12 22S4.5 14 4.5 9.5a7.5 7.5 0 0 1 15 0C19.5 14 12 22 12 22ZM15 9.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  undo: 'M3 10h11a6 6 0 0 1 0 12h-2M3 10l5-5M3 10l5 5',
};
export const icon = (n) =>
  '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[n] +
  '"/></svg>';
export const h = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[k]
  );
export function btn(key, label, glyph = '', cn = '', id = '', attrs = '') {
  return (
    '<button type="button" class="' +
    cn +
    '" data-action="' +
    key +
    '"' +
    (id !== '' ? ' data-id="' + h(id) + '"' : '') +
    ' title="' +
    h(label) +
    '" aria-label="' +
    h(label) +
    '" ' +
    attrs +
    '>' +
    (glyph ? icon(glyph) : '') +
    '<span>' +
    h(label) +
    '</span></button>'
  );
}
export function select(key, label, items, value, cn = '') {
  return (
    '<span class="select ' +
    cn +
    '"><select id="' +
    key +
    '" aria-label="' +
    h(label) +
    '">' +
    items
      .map(
        ([id, text]) =>
          '<option value="' +
          h(id) +
          '"' +
          (String(id) === String(value) ? ' selected' : '') +
          '>' +
          h(text) +
          '</option>'
      )
      .join('') +
    '</select>' +
    icon('down') +
    '</span>'
  );
}
export const link = (url, label) =>
  '<a target="_blank" rel="noopener noreferrer" href="' +
  h(url) +
  '">' +
  h(label) +
  icon('link') +
  '</a>';
export const upper = (s) => s[0].toLocaleUpperCase('sk') + s.slice(1);
export function saveFile(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type: type + ';charset=UTF-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 12000);
}
export const currentDay = () => {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Bratislava',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map((k) => parts.find((p) => p.type === k).value).join('');
};
