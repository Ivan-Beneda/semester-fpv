import test from 'node:test';
import assert from 'node:assert/strict';
import raw from '../web/plans.json' with { type: 'json' };
import {
  readPlans,
  blank,
  normalize,
  totals,
  suggest,
  inTerm,
  validate,
  tracks,
  semesters,
  weight,
  clock,
  time,
  collisions,
  exportCSV,
} from '../web/plan.js';
import { calendar, milestones, occurrences, instant, isoWeek, fold } from '../web/calendar.js';
import { makeEndpoint } from '../web/api.js';
import { listen } from '../server.mjs';
const plans = readPlans(raw),
  p = plans.get('APIN-BcD19'),
  subject = 'KAI/bd1/21';
const block = (extra = {}) => ({
  id: 's1',
  code: subject,
  room: 'SMS35',
  day: 1,
  start: 540,
  end: 630,
  week: 'all',
  ...extra,
});
const simple = () => ({ picks: { [subject]: { term: 1, done: false } }, blocks: [block()] });

test('Four source plans, 212 rows and 33 unoffered subjects', () => {
  assert.equal(plans.size, 4);
  assert.equal(raw.flatMap((p) => p.courses).length, 212);
  assert.equal(raw.flatMap((p) => p.courses).filter((c) => c[5]).length, 33);
  for (const plan of plans.values()) {
    assert.equal(plan.courses.length, plan.bachelor ? 66 : 40);
    assert.equal(plan.items.size, plan.courses.length);
    assert.ok(plan.courses.every((c) => c.terms.length && c.credits > 0 && c.page > 0));
    assert.equal(
      plan.courses.filter((c) => c.group === 'core').reduce((n, c) => n + c.credits, 0),
      plan.bachelor ? 140 : 81
    );
    assert.ok(plan.url.startsWith('https://fpv.ucm.sk/'));
  }
  assert.equal(normalize('  Štátna skúška '), 'statna skuska');
});
test('16 preference scenarios satisfy all quotas with no earned credits', () => {
  for (const plan of plans.values())
    for (const track of tracks) {
      const first = blank(),
        result = suggest(plan, first, track);
      assert.deepEqual(first, blank());
      assert.deepEqual(validate(plan, result.output), result.output);
      const score = totals(plan, result.output);
      assert.deepEqual(
        result.missing,
        plan.quota.map(() => 0)
      );
      assert.equal(score.before, plan.minimum);
      assert.equal(score.complete, 0);
      assert.equal(score.selected, plan.total);
      assert.ok(!score.coreRemaining.length && score.pending.length);
      assert.ok(score.checkpoints.every((e) => e.earned === 0 && e.planned >= e.min));
      assert.ok(result.added.every((code) => !plan.items.get(code).flag));
      assert.equal(result.added.length, new Set(result.added).size);
      assert.deepEqual(
        score.terms.slice(1, plan.quota.length + 1).map((r) => r.options),
        plan.quota
      );
      assert.equal(suggest(plan, result.output, track).added.length, 0);
    }
});
test('The dynamic programme agrees with exhaustive search for overlapping electives', () => {
  const fake = readPlans([
    {
      code: 'toy',
      quota: [1, 1, 1],
      progress: [],
      courses: [
        ['g', 'vývoj hier', 5, 'option', [1, 3], ''],
        ['x', 'grafika', 5, 'option', [1], ''],
        ['d', 'databázy', 5, 'option', [2, 3], ''],
        ['n', 'siete', 5, 'option', [2], ''],
        ['m', 'modelovanie', 5, 'option', [2], ''],
        ['not', 'hry', 5, 'option', [3], '!'],
      ],
    },
  ]).get('toy');
  for (const track of tracks) {
    let best = -1;
    for (const a of fake.courses)
      for (const b of fake.courses)
        for (const c of fake.courses) {
          const picks = [a, b, c];
          if (new Set(picks).size !== 3 || picks.some((x, i) => x.flag || !x.terms.includes(i + 1)))
            continue;
          best = Math.max(
            best,
            picks.reduce((n, x) => n + weight(x, track), 0)
          );
        }
    assert.equal(suggest(fake, blank(), track).score, best);
  }
});
test('Graphics route follows real game development offerings in each form', () => {
  for (const plan of plans.values()) {
    const game = plan.courses.find((c) => c.search.includes('hier'));
    const r = suggest(plan, blank(), 'games');
    assert.equal(r.added.includes(game.code), plan.code !== 'APIN-MgE26');
    if (plan.external && !plan.bachelor) assert.equal(game.flag, '+');
  }
});
test('Retain completed courses, existing time slots, and users’ elective placements', () => {
  const user = simple();
  user.picks[subject].done = true;
  const flex = p.courses.find((c) => c.group === 'option' && !c.flag && c.terms.length > 1);
  assert.ok(flex);
  user.picks[flex.code] = { term: flex.terms.at(-1), done: false };
  const result = suggest(p, user, 'data');
  assert.deepEqual(result.output.picks[flex.code], user.picks[flex.code]);
  assert.deepEqual(result.output.blocks, user.blocks);
  assert.equal(totals(p, result.output).complete, 6);
  assert.equal(totals(p, result.output).earnedBefore, 6);
  assert.ok(!result.added.includes(flex.code));
  assert.match(exportCSV(p, user), /Splnené/);
  assert.equal(inTerm(result.output, 2).length, 0);
});
test('Time parser, invalid selections, malformed slots and historical credits', () => {
  assert.equal(time('10:45'), 645);
  assert.equal(clock(645), '10:45');
  for (const s of ['9:05', '24:00', '12:75', '08:6', 'xyz']) assert.ok(Number.isNaN(time(s)));
  const c = p.courses.find((c) => c.flag);
  const historical = { blocks: [], picks: { [c.code]: { term: c.terms[0], done: true } } };
  assert.deepEqual(validate(p, historical), historical);
  assert.throws(() => validate(p, { ...historical, blocks: [block({ code: c.code })] }));
  historical.picks[c.code].done = false;
  assert.throws(() => validate(p, historical));
  for (const b of [
    { start: 200 },
    { end: 500 },
    { end: 1360 },
    { day: 0 },
    { day: 2.5 },
    { week: 'other' },
    { id: 'bad key' },
    { room: '<i>' },
    { room: 'A\nB' },
    { room: 'A'.repeat(27) },
    { code: 'bad' },
  ])
    assert.throws(() => validate(p, { ...simple(), blocks: [block(b)] }));
  assert.throws(() => validate(p, { ...simple(), blocks: [block(), block()] }));
  assert.throws(() => validate(p, { ...simple(), picks: { [subject]: { term: 7, done: true } } }));
  assert.throws(() => validate(p, JSON.parse('{"picks":{"__proto__":{}},"blocks":[]}')));
});
test('Overlaps use open end times, days and ISO odd/even weeks', () => {
  const a = block({ week: 'odd' }),
    b = block({ id: 'b', week: 'even' }),
    c = block({ id: 'c', start: 629 });
  assert.equal(collisions([a, b]).length, 0);
  assert.equal(collisions([a, b, c]).length, 2);
  assert.equal(collisions([a, block({ start: 630, end: 660 }), block({ day: 3 })]).length, 0);
  assert.equal(isoWeek('20270101'), 53);
  assert.equal(isoWeek('20270104'), 1);
});
test('Summer and winter class exports honour Bratislava daylight saving time', () => {
  assert.equal(instant('20261009', 540), '20261009T070000Z');
  assert.equal(instant('20261209', 540), '20261209T080000Z');
  assert.equal(instant('20270405', 540), '20270405T070000Z');
  const state = simple(),
    all = occurrences(p, state, 1, 'regular');
  assert.equal(all[0].day, '20261012');
  assert.equal(all.at(-1).day, '20261214');
  assert.equal(all.length, 10);
  state.blocks[0].week = 'odd';
  assert.deepEqual(
    occurrences(p, state, 1, 'regular'),
    all.filter((e) => isoWeek(e.day) % 2 === 1)
  );
  const winter = occurrences(p, state, 1, 'winter');
  assert.ok(winter.every((x) => x.day <= '20261128'));
  const second = p.courses.find((c) => c.group === 'core' && c.terms[0] === 2);
  const summer = {
    picks: { [second.code]: { term: 2, done: false } },
    blocks: [block({ code: second.code })],
  };
  const dates = occurrences(p, summer, 2, 'regular').map((e) => e.day);
  assert.ok(
    dates.includes('20270322') && dates.includes('20270405') && !dates.includes('20270329')
  );
  assert.deepEqual(occurrences(p, summer, 2, 'winter'), []);
});
test('Official deadline modes distinguish study levels and state exam sittings', () => {
  for (const plan of plans.values()) {
    const start = (mode, id) => milestones(plan, mode).find((x) => x.id === id)?.start;
    assert.equal(start('regular', 'final'), undefined);
    assert.equal(start('final', 'final'), plan.bachelor ? '20270601' : '20270520');
    assert.equal(start('august', 'final'), '20270825');
    assert.equal(start('winter', 'final'), '20270120');
    assert.equal(start('winter', 'thesis'), '20261127');
    assert.equal(start('winter', 'application'), '20261211');
    assert.equal(start('final', 'thesis'), '20270507');
    assert.equal(start('august', 'thesis'), '20270630');
  }
});
test('ICS line lengths, escaping, unique UIDs and exclusive all-day ends', () => {
  const fixed = new Date('2026-12-12T10:59:52Z');
  const data = calendar(p, { mode: 'final', now: fixed });
  assert.ok(data.includes('DTEND;VALUE=DATE:20270603\r\n'));
  assert.ok(data.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!data.replaceAll('\r\n', '').includes('\n'));
  assert.ok(data.split('\r\n').every((v) => Buffer.byteLength(v) <= 75));
  const uids = data.match(/^UID:.*$/gm);
  assert.equal(uids.length, new Set(uids).size);
  assert.equal(fold('Š'.repeat(160)).replaceAll('\r\n ', ''), 'Š'.repeat(160));
  const state = simple();
  state.blocks[0].room = 'Miestnosť, A; B';
  const personal = calendar(p, { state, term: 1, now: fixed });
  assert.ok(personal.includes('LOCATION:Miestnosť\\, A\\; B'));
  assert.ok(!data.includes('Miestnosť'));
});
test('Read-only API rejects unknown parameters and never accepts private blocks', async () => {
  const api = makeEndpoint(raw);
  const get = (query, method = 'GET') =>
    api(new Request('https://example.invalid/api/semester' + query, { method }));
  assert.equal((await get('').json()).length, 4);
  const data = await get('?plan=APIN-BcD19&track=games').json();
  assert.equal(data.before, 170);
  assert.equal(data.selected, 180);
  assert.ok(data.courses.some((c) => c.code === 'KAI/bd49/21'));
  assert.equal(get('?plan=not-a-plan').status, 404);
  for (const q of [
    'plan=APIN-BcD19&private=xx',
    'plan=APIN-BcD19&track=x',
    'plan=APIN-BcD19&calendar=wrong',
    'plan=APIN-BcD19&plan=APIN-MgD19',
    'plan=APIN-BcD19&calendar=final&lang=pt',
  ])
    assert.equal(get('?' + q).status, 400);
  assert.equal(get('', 'POST').status, 405);
  for (const mode of semesters) {
    const ics = get('?plan=APIN-MgD19&calendar=' + mode + '&format=ics&lang=en');
    assert.match(ics.headers.get('content-type'), /^text\/calendar/);
    assert.match(await ics.text(), /Winter classes/);
  }
});
test('Standalone server serves the application, not repository sources', async () => {
  const server = await listen();
  try {
    const path = 'http://127.0.0.1:' + server.address().port;
    assert.equal((await fetch(path)).status, 200);
    assert.equal((await fetch(path + '/api/semester?plan=APIN-MgE26')).status, 200);
    assert.equal((await fetch(path + '/README.md')).status, 404);
    assert.equal((await fetch(path + '/server.mjs')).status, 404);
    assert.equal((await fetch(path + '/api/semester', { method: 'POST' })).status, 405);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
