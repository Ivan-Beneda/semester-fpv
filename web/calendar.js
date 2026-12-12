import { inTerm, semesters } from './plan.js';

export const links = {
  student: 'https://fpv.ucm.sk/sk/student/',
  calendar:
    'https://fpv.ucm.sk/files/sk/studuj-fpv/dolezite-terminy/fpv_harmonogram_studia_2026_2027.pdf',
  finals: 'https://fpv.ucm.sk/files/sk/student/harmonogram-statnych-skusok_fpv_2026_2027.pdf',
  places: 'https://fpv.ucm.sk/files/sk/oznamy/legenda_k_rozvrhom.pdf',
  welcome: 'https://fpv.ucm.sk/files/sk/student/manual_pre_prvakov_fpv_ucm_2026_2027_final.pdf',
};
export const formatDay = (s) => s.slice(6, 8) + '. ' + s.slice(4, 6) + '. ' + s.slice(0, 4);
const dayMs = 86400000;
function utc(day) {
  return Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8));
}
function ymd(ms) {
  return new Date(ms).toISOString().slice(0, 10).replaceAll('-', '');
}
export const shiftDay = (d, n) => ymd(utc(d) + n * dayMs);
function weekday(d) {
  return new Date(utc(d)).getUTCDay() || 7;
}
export function isoWeek(day) {
  const thursday = utc(day) + (4 - weekday(day)) * dayMs;
  return Math.ceil(
    ((thursday - Date.UTC(new Date(thursday).getUTCFullYear(), 0, 1)) / dayMs + 1) / 7
  );
}
export function milestones(plan, mode = 'regular', en = false) {
  if (!semesters.includes(mode)) throw Error('term');
  const t = (a, b) => (en ? b : a);
  const events = [];
  function event(id, kind, start, end, title, source = links.calendar) {
    events.push({ id, kind, start, end: end || start, title, source });
  }
  const winter = mode === 'winter',
    final = mode === 'final',
    aug = mode === 'august';
  event('start', 'event', '20261005', null, t('Otvorenie akademického roka', 'Academic opening'));
  event(
    'ws',
    'teaching',
    '20261006',
    winter ? '20261128' : '20261219',
    t('Výučba · Zimný semester', 'Winter classes')
  );
  event(
    'we',
    'exam',
    winter ? '20261130' : '20270104',
    winter ? '20261219' : '20270213',
    t('Zimné skúškové obdobie', 'Winter examination period')
  );
  event('hol', 'break', '20261221', '20270102', t('Zimné prázdniny', 'Winter break'));
  const thesis = t('Odovzdanie záverečnej práce', 'Thesis submission deadline');
  const application = t('Prihláška na štátnu skúšku', 'State exam application deadline');
  const exams = t(
    'Štátne skúšky · Aplikovaná informatika',
    'State exams · Applied Computer Science'
  );
  if (winter) {
    event('thesis', 'deadline', '20261127', null, thesis, links.finals);
    event('application', 'deadline', '20261211', null, application);
    event('final', 'state', '20270120', null, exams, links.finals);
  } else {
    event(
      'ss',
      'teaching',
      '20270215',
      final || aug ? '20270417' : '20270507',
      t('Výučba · Letný semester', 'Summer classes')
    );
    event('easter', 'break', '20270325', '20270330', t('Veľkonočné prázdniny', 'Spring break'));
    event(
      'se',
      'exam',
      final || aug ? '20270419' : '20270510',
      final ? '20270430' : '20270630',
      t('Letné skúškové obdobie', 'Summer examination period')
    );
    if (final || aug) {
      event('thesis', 'deadline', final ? '20270507' : '20270630', null, thesis, links.finals);
      event('application', 'deadline', final ? '20270507' : '20270630', null, application);
      const [start, end] = aug
        ? ['20270825', '20270826']
        : plan.bachelor
          ? ['20270601', '20270602']
          : ['20270520', '20270521'];
      event('final', 'state', start, end, exams, links.finals);
    } else
      event('summer', 'break', '20270701', '20270831', t('Letné prázdniny', 'Summer holidays'));
  }
  return events.sort((a, b) => a.start.localeCompare(b.start));
}
// Emit UTC values. Compute the offset on each occurrence for Europe/Bratislava.
// All allowed classes are between 06:00 and 22:00, outside the DST transition.
const localTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Bratislava',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export function instant(day, min) {
  const nominal = utc(day) + min * 60000;
  const [h, m] = localTime.format(nominal).split(':').map(Number);
  const offset = (h * 60 + m - min + 1440) % 1440;
  if (offset !== 60 && offset !== 120) throw Error('timezone');
  return new Date(nominal - offset * 60000).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
}
export function occurrences(plan, state, term, mode) {
  const events = milestones(plan, mode);
  const range = events.find((e) => e.id === (term % 2 ? 'ws' : 'ss'));
  const breaks = events.filter((e) => e.kind === 'break');
  const list = [];
  if (!range || term === 7) return list;
  for (const slot of inTerm(state, term)) {
    const c = plan.items.get(slot.code);
    for (let day = range.start; day <= range.end; day = shiftDay(day, 1)) {
      if (weekday(day) !== slot.day || breaks.some((e) => day >= e.start && day <= e.end)) continue;
      if (slot.week !== 'all' && (isoWeek(day) % 2 === 1 ? 'odd' : 'even') !== slot.week) continue;
      list.push({
        uid: slot.id + '-' + day,
        day,
        title: c.name,
        code: c.code,
        room: slot.room,
        start: instant(day, slot.start),
        end: instant(day, slot.end),
      });
    }
  }
  return list.sort((a, b) => a.start.localeCompare(b.start));
}
function text(value) {
  return String(value)
    .replaceAll('\\', '\\\\')
    .replace(/\r\n|\n|\r/g, '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;');
}
const encoder = new TextEncoder();
export function fold(value) {
  let line = '',
    byteLength = 0,
    all = [];
  for (const point of value) {
    const n = encoder.encode(point).length;
    if (byteLength + n > 75) {
      all.push(line);
      line = ' ';
      byteLength = 1;
    }
    line += point;
    byteLength += n;
  }
  all.push(line);
  return all.join('\r\n');
}
export function calendar(
  plan,
  { mode = 'regular', en = false, state = null, term = null, now = new Date() } = {}
) {
  const stamp = now.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Semester FPV//Student Planner 2026-27//SK',
    'CALSCALE:GREGORIAN',
  ];
  const begin = (key) =>
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + plan.code + '-2026-' + key + '-semester-fpv',
      'DTSTAMP:' + stamp
    );
  if (state) {
    for (const entry of occurrences(plan, state, term, mode)) {
      begin('weekly-' + entry.uid);
      lines.push(
        'DTSTART:' + entry.start,
        'DTEND:' + entry.end,
        'SUMMARY:' + text(entry.title),
        'DESCRIPTION:' + text(entry.code + ' · ' + (en ? 'Personal plan' : 'Osobný plán'))
      );
      if (entry.room) lines.push('LOCATION:' + text(entry.room));
      lines.push('END:VEVENT');
    }
  } else {
    for (const item of milestones(plan, mode, en)) {
      begin(mode + '-' + item.id);
      lines.push(
        'DTSTART;VALUE=DATE:' + item.start,
        'DTEND;VALUE=DATE:' + shiftDay(item.end, 1),
        'SUMMARY:' + text(item.title),
        'DESCRIPTION:' +
          text(
            (en
              ? 'Independent overview. Check FPV UCM.'
              : 'Neoficiálny prehľad. Over na FPV UCM.') +
              ' ' +
              item.source
          ),
        'URL:' + item.source,
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      );
    }
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
