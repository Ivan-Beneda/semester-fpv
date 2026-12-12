import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { listen } from '../server.mjs';

const remote = process.env.QA_BASE?.replace(/\/$/, '');
async function withPage(run) {
  const server = remote ? null : await listen();
  const base = remote
    ? remote + '/play/semester-fpv/'
    : 'http://127.0.0.1:' + server.address().port + '/';
  const b = await chromium.launch({ channel: process.env.CHANNEL || undefined });
  try {
    const p = await b.newPage({ viewport: { width: 1180, height: 975 }, reducedMotion: 'reduce' }),
      errors = [],
      requests = [];
    p.setDefaultTimeout(15500);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      const probe = /SMS35|KAI(?:%2F|\/)bd[12](?:%2F|\/)21/i;
      requests.push([r.method(), r.url(), probe.test(r.url()) || probe.test(r.postData() || '')]);
    });
    const l = (x) => p.locator(x);
    const go = async (q = '') => {
      await p.goto(base + q, { waitUntil: 'domcontentloaded' });
      await l('body[data-ready=true]').waitFor();
      await p.evaluate(() => document.fonts.ready);
    };
    const button = (key, id = '', within = '') =>
      l(
        within + '[data-action="' + key + '"]' + (id ? '[data-id="' + id + '"]' : '') + ':visible'
      ).first();
    const act = (...args) => button(...args).click();
    const download = async (key) => {
      const [dl] = await Promise.all([p.waitForEvent('download'), act(key)]);
      return (await readFile(await dl.path())).toString('utf8');
    };
    const check = async () => {
      const facts = await p.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
        return [
          document.documentElement.scrollWidth <= innerWidth + 1,
          ids.filter((s, i) => ids.indexOf(s) !== i),
        ];
      });
      assert.deepEqual(facts, [true, []]);
    };
    await run({ p, l, go, act, button, download, requests, check });
    assert.deepEqual(errors, []);
    // A managed host can inject its own network challenge. The planner and
    // all data endpoints must still be read-only. Check every request for
    // the synthetic room and course, including infrastructure requests.
    assert.ok(requests.every(([, , containsPrivateData]) => !containsPrivateData));
    assert.ok(
      requests.every(([m, url]) => {
        const target = new URL(url);
        const managed =
          remote &&
          target.origin === new URL(base).origin &&
          target.pathname.startsWith('/cdn-cgi/challenge-platform/');
        return m === 'GET' || (managed && m === 'POST');
      })
    );
  } finally {
    await b.close();
    server?.closeAllConnections();
    server?.close();
  }
}
test('Draft, manual completion, CSV, reload and programme isolation', () =>
  withPage(async ({ p, l, go, act, download, check }) => {
    await go('?lang=sk');
    assert.equal(await l('.ring strong').textContent(), '0');
    await act('suggest');
    await l('#focus').selectOption('games');
    await check();
    assert.match(await l('#proposal').textContent(), /Tvorba počítačových hier/i);
    await act('apply');
    assert.equal(await l('.ring strong').textContent(), '180');
    await act('info', 'KAI/bd1/21');
    await act('done');
    assert.equal(await l('.earned').count(), 1);
    assert.match(await download('csv'), /KAI\/bd1\/21.+Splnené/);
    await p.reload();
    await l('body[data-ready=true]').waitFor();
    assert.equal(await l('.earned').count(), 1);
    await l('#degree').selectOption('APIN-MgE26');
    assert.equal(await l('.ring strong').textContent(), '0');
    await l('#query').fill('vyvoj pocitacovych hier');
    assert.equal(await l('.row').count(), 1);
    await act('info', 'KAI/me31/26');
    assert.ok(await l('#modal .note').isVisible());
    assert.equal(await l('#modal [data-action=assign]').count(), 0);
    await act('close');
    await l('#degree').selectOption('APIN-BcD19');
    assert.equal(await l('.ring strong').textContent(), '180');
    assert.equal(await l('.earned').count(), 1);
    await check();
  }));
test('Add, edit and export manual slots, detect overlaps and confirm removal', () =>
  withPage(async ({ p, l, go, act, download, check }) => {
    await go('?lang=sk');
    await act('assign', 'KAI/bd1/21');
    await act('assign', 'KAI/bd2/21');
    await act('timetable');
    const slot = async (code, week, room = 'SMS35') => {
      await act('addSlot');
      await l('#code').selectOption(code);
      await l('#week').selectOption(week);
      await l('#room').fill(room);
      await l('#slotForm [type=submit]').click();
    };
    await slot('KAI/bd1/21', 'odd');
    await slot('KAI/bd2/21', 'even', 'SMS35 – skupina B');
    assert.equal(await l('.toMap').count(), 1);
    const anchor = l('.toMap');
    assert.equal(await anchor.textContent(), 'SMS35');
    const dest = new URL(await anchor.getAttribute('href'));
    assert.equal(dest.pathname, '/play/kompas-ucm/');
    assert.equal(dest.search, '?lang=sk');
    assert.equal(dest.hash, '#room=SMS35');
    assert.equal(await anchor.getAttribute('rel'), 'noopener noreferrer');
    assert.equal(await l('.roomTools a').count(), 2);
    assert.equal(await l('.conflict').count(), 0);
    await act('editSlot');
    await l('#week').selectOption('all');
    await l('#slotForm [type=submit]').click();
    assert.equal(await l('.conflict').count(), 2);
    await check();
    const file = await download('ical');
    assert.match(file, /LOCATION:SMS35/);
    assert.match(file, /DTSTART:20261012T070000Z/);
    assert.match(file, /DTSTART:20261214T080000Z/);
    await act('courses');
    await act('info', 'KAI/bd1/21');
    await act('askRemove');
    assert.match(await l('#modal').textContent(), /aj hodiny/);
    await act('close');
    await act('info', 'KAI/bd1/21');
    await act('askRemove');
    await act('remove');
    await act('timetable');
    assert.equal(await l('.lesson').count(), 1);
    assert.equal(await l('.conflict').count(), 0);
    await act('editSlot');
    await l('#room').fill('SMŠ21');
    await l('#slotForm [type=submit]').click();
    assert.match(await l('.toMap').getAttribute('href'), /#room=SM%C5%A021$/);
    await act('editSlot');
    await act('askDelete');
    await act('deleteSlot');
    assert.equal(await l('.lesson').count(), 0);
    await act('calendar');
    await check();
    assert.equal(await l('#mode').count(), 1);
  }));
test('Separate graduate dates, English iCalendar and local offline export fallback', () =>
  withPage(async ({ p, l, go, act, download, check, requests }) => {
    await go('?lang=en&plan=APIN-MgD19&view=calendar&mode=final');
    assert.match(await l('.agenda').textContent(), /20\. 05\. 2027/);
    const data = await download('academic');
    assert.match(data, /DTSTART;VALUE=DATE:20270520/);
    assert.match(data, /Winter classes/);
    assert.ok(requests.some(([, url]) => url.includes('/api/semester?')));
    await p.route('**/api/semester?*', (r) => r.abort());
    await l('#mode').selectOption('winter');
    const local = await download('academic');
    assert.match(local, /DTSTART;VALUE=DATE:20270120/);
    await l('#mode').selectOption('august');
    assert.match(await l('.agenda').textContent(), /25\. 08\. 2027/);
    await act('timetable');
    await check();
    await act('calendar');
    await check();
  }));
test('Course sheet, modal and calendar fit phone, tablet and desktop widths', () =>
  withPage(async ({ p, l, go, act, check }) => {
    await go('?plan=APIN-BcE23&term=6&lang=en');
    for (const width of [
      1440, 1260, 1100, 970, 941, 940, 820, 746, 710, 566, 560, 430, 390, 360, 320,
    ]) {
      await p.setViewportSize({ width, height: 790 });
      await check();
    }
    await act('suggest');
    await check();
    assert.ok(await l('#modal').evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await act('apply');
    await act('timetable');
    await act('addSlot');
    await check();
    assert.ok(await l('#modal').evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await act('close');
    await act('calendar');
    await check();
  }));
