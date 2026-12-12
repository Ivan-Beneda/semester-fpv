import { readPlans, blank, totals, suggest, tracks, semesters } from './plan.js';
import { calendar, milestones } from './calendar.js';

export function makeEndpoint(raw) {
  const plans = readPlans(raw);
  const headers = { 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' };
  const reject = (error, status = 400) =>
    Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
  return (request) => {
    if (request.method !== 'GET') return reject('method', 405);
    const u = new URL(request.url),
      p = u.searchParams;
    if (u.search.length > 240 || p.size !== new Set(p.keys()).size) return reject('parameters');
    const valid = (...keys) => [...p.keys()].every((k) => keys.includes(k));
    if (!p.size)
      return Response.json(
        raw.map(({ code, url, total }) => ({ code, url, total })),
        { headers }
      );
    const plan = plans.get(p.get('plan'));
    if (!plan) return reject('plan', 404);
    if (p.has('calendar')) {
      const mode = p.get('calendar'),
        lang = p.get('lang') || 'sk',
        format = p.get('format') || 'json';
      if (
        !valid('plan', 'lang', 'calendar', 'format') ||
        !semesters.includes(mode) ||
        !['sk', 'en'].includes(lang) ||
        !['json', 'ics'].includes(format)
      )
        return reject('calendar');
      if (format === 'ics')
        return new Response(calendar(plan, { mode, en: lang === 'en' }), {
          headers: {
            ...headers,
            'Content-Type': 'text/calendar;charset=UTF-8',
            'Content-Disposition': 'attachment; filename="FPV-' + plan.code + '-' + mode + '.ics"',
          },
        });
      return Response.json(
        { plan: plan.code, mode, events: milestones(plan, mode, lang === 'en') },
        { headers }
      );
    }
    const track = p.get('track') ?? 'general';
    if (!valid('plan', 'track') || !tracks.includes(track)) return reject('track');
    const { output, missing } = suggest(plan, blank(), track);
    const { before, selected } = totals(plan, output);
    const courses = Object.entries(output.picks)
      .map(([code, s]) => ({ code, term: s.term, credits: plan.items.get(code).credits }))
      .sort((a, b) => a.term - b.term);
    return Response.json(
      { plan: plan.code, source: plan.url, track, missing, before, selected, courses },
      { headers }
    );
  };
}
