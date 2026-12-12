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
    const context = await b.newContext({ viewport: { width: 1180, height: 975 }, reducedMotion: 'reduce' });
    if (!remote) await context.route('**/*', (r) =>
      new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort()
    );
    const p = await context.newPage(),
      errors = [],
      requests = [];
    p.setDefaultTimeout(15500);
    context.on('weberror', (e) => errors.push(e.error().message));
    context.on('request', (r) => {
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
    const act = async (...args) => {
      await button(...args).click();
      await p.waitForFunction(() => !document.body.dataset.saving);
    };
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
    const saveClass = async () => {
      await l('#slotForm [type=submit]').click();
      await l('#modal').waitFor({ state: 'hidden' });
    };
    const slot = async (code, week, room = 'SMS35') => {
      await act('addSlot');
      await l('#code').selectOption(code);
      await l('#week').selectOption(week);
      await l('#room').fill(room);
      await saveClass();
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
    await saveClass();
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
    await saveClass();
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
test('Two tabs keep plan changes and preserve both drafts during a class conflict', () =>
  withPage(async ({ p, l, go, act, check }) => {
    await go('?lang=sk');
    const other = await p.context().newPage();
    await other.goto(p.url().replace('lang=sk', 'lang=en'));
    await other.locator('body[data-ready=true]').waitFor();
    const click = (page, key, code = '') =>
      page.locator('[data-action="' + key + '"]' + (code ? '[data-id="' + code + '"]' : '') + ':visible').first().click();
    const submit = (page) => page.locator('#slotForm [type=submit]').click();
    const idle = (page) => page.waitForFunction(() => !document.body.dataset.saving);
    const chosen = (code) => '.row.chosen[data-code="' + code + '"]';
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('semester.26.APIN-BcD19')));
    await act('assign', 'KAI/bd1/21');
    await other.locator(chosen('KAI/bd1/21')).waitFor();
    await act('timetable');
    await act('addSlot');
    await l('#room').fill('SMS35');
    await l('#week').selectOption('odd');
    await l('#day').selectOption('4');
    await click(other, 'assign', 'KAI/bd2/21');
    await p.waitForFunction(() => document.querySelector('#code').options.length === 2);
    assert.equal(await l('#room').inputValue(), 'SMS35');
    assert.equal(await l('#week').inputValue(), 'odd');
    assert.equal(await l('#day').inputValue(), '4');
    await submit(p);
    await idle(p);
    await click(other, 'timetable');
    await other.locator('.lesson').waitFor();
    const saved = await read();
    assert.deepEqual(Object.keys(saved.picks), ['KAI/bd1/21', 'KAI/bd2/21']);
    assert.equal(saved.blocks[0].room, 'SMS35');
    await click(p, 'editSlot');
    await click(other, 'editSlot');
    await l('#room').fill('SMŠ21');
    await other.locator('#room').fill('UCPC605');
    await p.setViewportSize({ width: 288, height: 720 });

    // With Web Locks both writes can start before either storage event arrives.
    if (await p.evaluate(() => Boolean(navigator.locks?.request))) {
      // A converged screen alone can hide a lost update. Count real writes.
      const tabs = [p, other];
      for (const tab of tabs) {
        await tab.evaluate(() => {
          window.commitCount = 0;
          const original = Storage.prototype.setItem;
          Storage.prototype.setItem = function (key, value) {
            if (key === 'semester.26.APIN-BcD19') window.commitCount++;
            return original.call(this, key, value);
          };
        });
      }
      await p.evaluate(() => new Promise((ok) => {
        navigator.locks.request('semester.26.APIN-BcD19', () => new Promise((release) => {
          window.releaseTestLock = release;
          ok();
        }));
      }));
      try {
        await Promise.all([submit(p), submit(other)]);
        assert.equal((await read()).blocks[0].room, 'SMS35');
      } finally {
        await p.evaluate(() => window.releaseTestLock());
      }
      await Promise.all(tabs.map(idle));
      const counts = await Promise.all(tabs.map((tab) => tab.evaluate(() => window.commitCount)));
      assert.deepEqual(counts.sort(), [0, 1], 'Only one tab can commit the shared draft');
    } else await submit(other);
    await Promise.all([idle(p), idle(other)]);
    const [winner] = (await read()).blocks;
    assert.ok(['SMŠ21', 'UCPC605'].includes(winner.room));
    const retry = winner.room === 'SMŠ21' ? other : p;
    const pending = winner.room === 'SMŠ21' ? 'UCPC605' : 'SMŠ21';
    await retry.locator('#slotForm[data-copy=true]').waitFor();
    assert.equal(await retry.locator('#room').inputValue(), pending);
    assert.match(await retry.locator('.feedback').innerText(), /inej karte|Another tab/);
    assert.equal((await read()).blocks.length, 1);
    assert.ok(await retry.locator('#modal').evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await check();
    await submit(retry);
    await p.locator('.lesson').nth(1).waitFor();
    await other.locator('.lesson').nth(1).waitFor();
    const both = (await read()).blocks;
    assert.equal(both[0].id, saved.blocks[0].id);
    assert.notEqual(both[0].id, both[1].id);
    assert.deepEqual(both.map((b) => b.room), [winner.room, pending]);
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
