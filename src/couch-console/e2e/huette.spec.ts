import { expect, test, type Page } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

async function walk(p: Page, dx: number, dy: number, until: () => Promise<unknown>) {
  const b = (await p.locator('.stick').boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y + dy, { steps: 3 });
  try {
    await until();
  } finally {
    await p.mouse.up();
  }
}
/** For what guests do in their own time: below ten pictures a second the game runs slower than the clock. */
const GUESTS = 240_000;
const press = async (p: Page, what: string) => {
  await p.locator(what).dispatchEvent('pointerdown', { pointerId: 7 });
  await p.locator(what).dispatchEvent('pointerup', { pointerId: 7 });
};

/** Walks to a table that wants to order, as a person does: the phone says which, the big screen shows where. However slow the pictures come. */
async function toTable(host: Page, p: Page, name: string) {
  const stick = (await p.locator('.stick').boundingBox())!;
  const [x, y] = [stick.x + stick.width / 2, stick.y + stick.height / 2];
  const middle = async (what: ReturnType<Page['locator']>) => {
    const b = (await what.boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2] as const;
  };
  await p.mouse.move(x, y);
  await p.mouse.down();
  let [was, stuck, side] = [[0, 0] as readonly [number, number], 0, 1];
  try {
    await expect(async () => {
      if ((await p.locator('.hop').textContent()) === 'Bestellung') return;
      const no = await p.locator('.news span', { hasText: 'will bestellen' }).first().locator('b').textContent({ timeout: 1000 });
      const me = await middle(host.locator('.name', { hasText: name }));
      const to = await middle(host.locator('.arena .no').getByText(no!.replace(/\D/g, ''), { exact: true }));
      const [dx, dy] = [to[0] - me[0], to[1] - me[1]];
      const far = Math.hypot(dx, dy) || 1;
      // Something is in the way: around it, first on one side, then on the other.
      stuck = Math.hypot(me[0] - was[0], me[1] - was[1]) < 1 ? stuck + 1 : Math.max(0, stuck - 1);
      was = me;
      if (stuck > 12) [stuck, side] = [6, -side];
      const k = stuck > 4 ? side * 1.4 : 0;
      await p.mouse.move(x + ((dx - dy * k) / far) * 50, y + ((dy + dx * k) / far) * 50);
      throw new Error('not there yet');
    }).toPass({ timeout: 120_000, intervals: [100] });
  } finally {
    await p.mouse.up();
  }
}

test('two phones choose jobs, take an order and open the kitchen', async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await shot(host, 'huette-menu');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.panel.lobby')).toContainText('Anna startet.');
  // Two jobs to begin with, and both are taken. Whoever changes to four stays on their side.
  await expect(anna.locator('.jobs button')).toHaveCount(2);
  await anna.locator('.jobs').getByRole('button', { name: /^Service/ }).click();
  await ben.locator('.jobs').getByRole('button', { name: /^Küche/ }).click();
  await expect(host.locator('.panel.lobby')).toContainText('Ohne Computer.');
  await expect(host.locator('.name')).toHaveCount(2);
  await shot(anna, 'phone-huette-two'); await shot(ben, 'phone-huette-two-portrait');
  await expect(ben.getByRole('button', { name: '4 Rollen' })).toHaveCount(0);
  await anna.getByRole('button', { name: '4 Rollen' }).click();
  await expect(ben.locator('.jobs button')).toHaveCount(4);
  await expect(ben.locator('.jobs [aria-pressed=true]')).toHaveText(/Vorbereitung|Herd/);
  await expect(anna.locator('.jobs [aria-pressed=true]')).toHaveText(/Service|Kasse/);
  await anna.locator('.jobs').getByRole('button', { name: /^Service/ }).click();
  await ben.getByRole('button', { name: /^Vorbereitung/ }).click();
  await ben.getByRole('button', { name: 'Bertha Rumms' }).click();
  await expect(ben.locator('.closet h1')).toHaveText('Bertha Rumms');
  await expect(anna.locator('.jobs')).toContainText('Ben');
  // Two computers do the two jobs that are left.
  await expect(host.locator('.panel.lobby')).toContainText('2 Computer helfen mit.');
  await expect(host.locator('.name')).toHaveCount(4);
  for (const place of ['klebrigen Theke', 'Berghütte', 'Burgschänke', 'Imbisswagen', 'Sushi-Bar', 'Steakhouse', 'Pizzeria', 'Dönerladen']) {
    await anna.getByRole('button', { name: new RegExp(place) }).click();
    await expect(host.locator('.where')).toContainText(place);
    await host.waitForTimeout(process.env.SHOTS ? 1200 : 0);
    await shot(host, `huette-${place.slice(0, 5)}`);
  }
  await shot(anna, 'phone-huette-lobby'); await shot(ben, 'phone-huette-lobby-portrait');

  await anna.getByRole('button', { name: 'Laden auf!' }).click();
  await expect(host.locator('.desk')).toContainText('4:00');
  await expect(ben.locator('.job')).toHaveText('Vorbereitung');
  // Ben fetches something from the crates on the left.
  await walk(ben, 0, -50, () => ben.waitForTimeout(3000));
  await walk(ben, -50, 0, () => expect(ben.locator('.do')).not.toHaveText('–', { timeout: 30_000 }));
  await press(ben, '.do');
  await expect(ben.locator('.job')).toContainText('Vorbereitung ·');
  await shot(ben, 'phone-huette-prep');

  // The computer at the till seats somebody; then a table wants to order, and Anna looks for it.
  await expect(anna.locator('.news')).toContainText('will bestellen', { timeout: 90_000 });
  await shot(host, 'huette-play'); await shot(anna, 'phone-huette-service');
  await toTable(host, anna, 'Anna');
  await press(anna, '.hop');
  await expect(anna.locator('.form.order')).toBeVisible();
  // One tap on the dish is the whole order; what else was said comes along by itself.
  await expect(anna.locator('.dishes button')).toHaveCount(3);
  const dish = (await anna.locator('.form mark').first().textContent())!;
  await shot(anna, 'phone-huette-order');
  await anna.locator('.dishes').getByRole('button', { name: dish, exact: true }).click();
  await expect(host.locator('.bons li').first()).toBeVisible();
  await shot(host, 'huette-order');

  // Without Ben a computer goes on with the work, and nothing breaks.
  await ben.context().close();
  await host.waitForTimeout(3000);
  await expect(host.locator('.name')).toHaveCount(4);
  // Whoever comes later relieves a computer.
  const cara = await join(browser, 'Cara');
  await expect(cara.locator('.job')).toHaveText(/Herd|Kasse/);
  await expect(host.locator('.name')).toHaveCount(4);
  await expect(host.locator('.name', { hasText: 'Cara' })).toHaveCount(1);
  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
});

test('with two jobs a late guest joins, and alone one does everything', async ({ browser }) => {
  test.setTimeout(400_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna');
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await anna.locator('.jobs').getByRole('button', { name: /^Küche/ }).click();
  await expect(host.locator('.panel.lobby')).toContainText('1 Computer hilft mit.');
  await anna.getByRole('button', { name: 'Laden auf!' }).click();
  await expect(anna.locator('.job')).toHaveText('Küche');
  await expect(anna.locator('.news')).toHaveCount(2);
  // A look at the recipes, and back to work.
  await anna.getByRole('button', { name: 'Rezepte' }).click();
  await expect(anna.locator('.book .recipe')).toHaveCount(3);
  await expect(anna.locator('.stick')).toBeHidden();
  await shot(anna, 'phone-huette-recipes');
  await anna.getByRole('button', { name: 'Zurück an die Arbeit' }).click();
  await expect(anna.locator('.stick')).toBeVisible();
  await expect(host.locator('.crate')).toHaveCount(4);
  // The computer takes an order; tapping it tells how this one is made.
  await anna.getByRole('button', { name: /^Rezept für Tisch/ }).first().click({ timeout: GUESTS });
  await expect(anna.locator('.recipe.now')).toContainText('Tisch');
  await shot(anna, 'phone-huette-ticket');
  await anna.getByRole('button', { name: 'Zurück an die Arbeit' }).click();
  const ben = await join(browser, 'Ben');
  await expect(ben.locator('.job')).toHaveText('Service');
  await expect(ben.getByRole('button', { name: 'Rezepte' })).toBeHidden();
  await expect(host.locator('.name')).toHaveCount(2);
  await shot(anna, 'phone-huette-kitchen');
  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
  await ben.context().close();
  // The leader does without computers.
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await anna.getByRole('button', { name: 'Keine', exact: true }).click();
  await anna.getByRole('button', { name: 'Laden auf!' }).click();
  await expect(anna.locator('.job')).toHaveText('Küche + Service');
  await shot(anna, 'phone-huette-solo');
});

test('in a career the crew votes on what to buy, and keeps it', async ({ browser }) => {
  test.setTimeout(120_000);
  // They have worked before: enough for the second place, and for some shopping.
  const host = await openHost(browser, (p) => p.addInitScript(() => localStorage.getItem('huette-karriere') || localStorage.setItem('huette-karriere', JSON.stringify({ nights: 2, stars: 5, money: 90_000, own: [], at: { doener: { won: 2, best: 3 } } }))));
  const anna = await join(browser, 'Anna');
  const ben = await join(browser, 'Ben', true);
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(anna.locator('.closet .purse')).toHaveCount(0);
  await anna.getByRole('button', { name: 'Karriere' }).click();
  await expect(host.locator('.path li')).toHaveCount(8);
  await expect(host.locator('.path .shut')).toHaveCount(6);
  await expect(host.locator('.where')).toContainText('Pizzeria');
  await expect(anna.getByRole('button', { name: /^Steakhouse/ })).toBeDisabled();
  await expect(ben.locator('.closet .purse')).toContainText('900,00');
  await expect(ben.getByRole('button', { name: 'Einkaufen gehen' })).toHaveCount(0);
  // The third evening is a special one, and everybody knows now.
  await expect(host.locator('.panel .tonight')).toContainText('Heute: Hochzeit');
  await expect(ben.locator('.closet .tonight')).toContainText('Brautstrauß');
  await expect(anna.getByRole('button', { name: 'Überraschung' })).toHaveCount(0);
  await host.waitForTimeout(process.env.SHOTS ? 1200 : 0);
  await shot(host, 'huette-career'); await shot(anna, 'phone-huette-career');
  await anna.getByRole('button', { name: 'Einkaufen gehen' }).click();
  await expect(host.locator('.wares li')).toHaveCount(4);
  const first = anna.locator('.wares button').first();
  const name = (await first.locator('b').textContent())!;
  await first.click();
  await expect(host.locator('.faces .face')).toHaveCount(1);
  await expect(anna.locator('.ready')).toContainText('Abstimmung beenden');
  await ben.locator('.wares button').first().click();
  await expect(host.locator('.faces .face')).toHaveCount(2);
  await shot(host, 'huette-shop'); await shot(anna, 'phone-huette-shop'); await shot(ben, 'phone-huette-shop-land');
  await expect(host.locator('.panel h1')).toHaveText(`Gekauft: ${name}!`);
  await expect(host.locator('.panel h1')).toHaveText('Was kaufen wir?');
  await expect(host.locator('.wares')).not.toContainText(name);
  // The leader does not wait for the last vote.
  await anna.getByRole('button', { name: /^Sparen/ }).click();
  await anna.getByRole('button', { name: 'Abstimmung beenden' }).click();
  await expect(host.locator('.panel.lobby')).toBeVisible();
  await expect(anna.locator('.closet .purse')).toContainText(name);
  await anna.getByRole('button', { name: 'Laden auf!' }).click();
  await expect(ben.locator('.job')).toBeVisible();
  await expect(host.locator('.night h1')).toHaveText('Traumhochzeit!');
  // The television remembers it, even after it was switched off.
  expect(await host.evaluate(() => JSON.parse(localStorage.getItem('huette-karriere')!).own.length)).toBe(1);
  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(anna.locator('.closet .purse')).toContainText(name);
  await anna.getByRole('button', { name: 'Karriere neu anfangen' }).click();
  await expect(anna.locator('.closet .purse')).toContainText(name);
  await anna.getByRole('button', { name: /^Wirklich/ }).click();
  await expect(anna.locator('.closet .purse')).toContainText('0 Sterne');
  await expect(host.locator('.path .shut')).toHaveCount(7);
});

test('the leader picks a special evening, and a surprise stays one until the doors open', async ({ browser }) => {
  test.setTimeout(120_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna');
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.panel .goal')).toContainText('Auftrag:');
  await expect(host.locator('.panel .tonight')).toHaveCount(0);
  for (const [name, tip] of [['Hochzeit', 'Brautstrauß'], ['Stromausfall', 'Sicherung'], ['Fußballabend', 'Elfmeter'], ['Kontrolle vom Ordnungsamt', 'Stempel'], ['Kindergeburtstag', 'Torte']] as const) {
    await anna.getByRole('button', { name, exact: true }).click();
    await expect(host.locator('.panel .tonight')).toContainText(`Heute: ${name}`);
    await expect(anna.locator('.closet .tonight')).toContainText(tip);
    await host.waitForTimeout(process.env.SHOTS ? 1200 : 0);
    await shot(host, `huette-night-${name.slice(0, 5)}`);
  }
  await anna.getByRole('button', { name: 'Überraschung' }).click();
  await expect(host.locator('.panel .tonight')).toContainText('Überraschung!');
  await expect(anna.locator('.closet .tonight')).toHaveCount(0);
  await anna.getByRole('button', { name: 'Laden auf!' }).click();
  await expect(host.locator('.night h1')).toBeVisible();
  await expect(host.locator('.desk .quest')).not.toBeEmpty();
  // The card goes away by itself, and only then the clock runs.
  await expect(host.locator('.desk')).toContainText('4:00');
  await expect(host.locator('.night')).toHaveCount(0, { timeout: 60_000 });
  await expect(host.locator('.desk')).not.toContainText('4:00', { timeout: 30_000 });
});

test('in the bar somebody looks at papers, and orders come across the counter', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna');
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await anna.getByRole('button', { name: /klebrigen Theke/ }).click();
  await anna.locator('.jobs').getByRole('button', { name: /^Security und Gläser/ }).click();
  await expect(anna.locator('.closet')).toContainText('Klaus');
  await shot(anna, 'phone-huette-bar-lobby');
  await anna.getByRole('button', { name: 'Laden auf!' }).click();
  await expect(anna.locator('.job')).toHaveText('Security und Gläser');
  await expect(anna.locator('.news')).toContainText('Ausweise prüfen', { timeout: 60_000 });
  // The entrance is at the bottom left: first down, then along the wall.
  await walk(anna, 0, 50, () => anna.waitForTimeout(2500));
  await walk(anna, -50, 0, () => expect(anna.locator('.do')).toHaveText(/^Ausweise? bitte!$/, { timeout: 60_000 }));
  await press(anna, '.do');
  await expect(anna.locator('.papers .mug')).toHaveCount(2);
  await expect(anna.locator('.rule')).toContainText('Ab 18: geboren bis');
  await shot(anna, 'phone-huette-ausweis');
  // Everybody may come in. Kalle throws out those with false papers, so go on until somebody sits; the computer behind the counter does the rest.
  await expect(async () => {
    if (await anna.locator('.papers').count()) await anna.getByRole('button', { name: 'Rein!' }).click({ timeout: 1000 });
    else if (/^Ausweise? bitte!$/.test((await anna.locator('.do').textContent({ timeout: 1000 })) ?? '')) await press(anna, '.do');
    expect(await host.locator('.bons li', { hasText: 'Platz' }).count()).toBeGreaterThan(0);
  }).toPass({ timeout: GUESTS, intervals: [300] });
  await host.waitForTimeout(process.env.SHOTS ? 9000 : 0);
  await shot(host, 'huette-bar');
});

/** Does what the phone says, as somebody would who plays for the first time: walks to the arrow and presses the button that the text names. */
async function learn(host: Page, p: Page, name: string, seen: (title: string) => Promise<unknown>) {
  const stick = (await p.locator('.stick').boundingBox())!;
  const [x, y] = [stick.x + stick.width / 2, stick.y + stick.height / 2];
  const middle = async (sel: string, text?: string) => {
    const b = await host.locator(sel, text ? { hasText: text } : {}).first().boundingBox({ timeout: 500 }).catch(() => null);
    return b && ([b.x + b.width / 2, b.y + b.height] as const);
  };
  let [was, stuck, side] = [[0, 0] as readonly [number, number], 0, 1];
  await expect(async () => {
    if (await p.locator('.page h1').count()) return;
    if (await p.locator('.form.order').count()) {
      await p.getByRole('button', { name: 'Döner', exact: true }).click({ timeout: 2000 }).catch(() => {});
    } else if (await p.locator('.form.cash').count()) {
      for (const c of ['2 €', '50 ct', 'Geben']) await p.getByRole('button', { name: c, exact: true }).click({ timeout: 2000 }).catch(() => {});
    } else {
      const how = (await p.locator('.lesson p').textContent({ timeout: 1000 }).catch(() => '')) ?? '';
      await seen((await p.locator('.lesson h2').textContent({ timeout: 1000 }).catch(() => '')) ?? '');
      const to = await middle('.arena .point');
      const me = await middle('.name', name);
      // Only the button that says what the text says, or the guest is sent away again at the door.
      const wanted = /„(.+)“/.exec(how)?.[1];
      let button = '';
      for (const b of ['.do', '.hop']) if (wanted && (await p.locator(b).textContent({ timeout: 1000 }).catch(() => '')) === wanted) button = b;
      if (button) {
        await p.mouse.up();
        await p.locator(button).dispatchEvent('pointerdown', { pointerId: 7 });
        if (how.includes('gedrückt')) await p.waitForTimeout(1500);
        await p.locator(button).dispatchEvent('pointerup', { pointerId: 7 });
        await p.waitForTimeout(250);
      } else if (to && me) {
        const [dx, dy] = [to[0] - me[0], to[1] - me[1]];
        const far = Math.hypot(dx, dy) || 1;
        stuck = Math.hypot(me[0] - was[0], me[1] - was[1]) < 1 ? stuck + 1 : Math.max(0, stuck - 1);
        was = me;
        if (stuck > 12) [stuck, side] = [6, -side];
        const k = stuck > 4 ? side * 1.4 : 0;
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + ((dx - dy * k) / far) * 50, y + ((dy + dx * k) / far) * 50);
      } else await p.mouse.up();
    }
    throw new Error('still learning');
  }).toPass({ timeout: 300_000, intervals: [100] });
  await p.mouse.up();
}

test('without roles nobody chooses a job, and everybody does everything', async ({ browser }) => {
  test.setTimeout(120_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna');
  const ben = await join(browser, 'Ben');
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await ben.locator('.jobs').getByRole('button', { name: /^Service/ }).click();
  await anna.getByRole('button', { name: 'Alle machen alles' }).click();
  for (const p of [anna, ben]) {
    await expect(p.locator('.jobs')).toHaveCount(0);
    await expect(p.locator('.me')).toContainText('Alles.');
  }
  await expect(host.locator('.panel.lobby')).toContainText('Alle machen alles.');
  await expect(host.locator('.panel.lobby')).toContainText('Ohne Computer.');
  await expect(host.locator('.name')).toHaveCount(2);
  // Back to two and again: what Ben had chosen is still there.
  await anna.getByRole('button', { name: '2 Rollen' }).click();
  await expect(ben.locator('.jobs [aria-pressed=true]')).toHaveText(/^Service/);
  await anna.getByRole('button', { name: 'Alle machen alles' }).click();
  await expect(ben.locator('.jobs')).toHaveCount(0);
  // The page is drawn anew whenever something changes, also while it scrolls.
  await expect(() => anna.getByRole('button', { name: 'Alle machen alles' }).scrollIntoViewIfNeeded({ timeout: 1000 })).toPass();
  await shot(host, 'huette-all'); await shot(anna, 'phone-huette-all'); await shot(ben, 'phone-huette-all-ben');
  await anna.getByRole('button', { name: 'Laden auf!' }).click();
  const cara = await join(browser, 'Cara');
  for (const p of [anna, ben, cara]) {
    await expect(p.locator('.job')).toHaveText('Alles');
    // What to fetch, what to cook, and what the guests are up to.
    await expect(p.locator('.news')).toHaveCount(3);
    await expect(p.getByRole('button', { name: 'Rezepte' })).toBeVisible();
  }
  await expect(host.locator('.name')).toHaveCount(3);
  await shot(host, 'huette-all-play'); await shot(anna, 'phone-huette-all-play');
});

test('somebody new learns the service and begins a real shift', async ({ browser }) => {
  test.setTimeout(400_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna');
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await anna.locator('.jobs').getByRole('button', { name: /^Service/ }).click();
  await anna.getByRole('button', { name: /Pizzeria/ }).click();
  await anna.getByRole('button', { name: 'Übungsabend' }).click();
  await expect(host.locator('.panel .goal')).toContainText('Übungsabend');
  await expect(host.locator('.where')).toContainText('Dönerladen');
  await expect(anna.locator('.places')).toHaveCount(0);
  await expect(host.locator('.name')).toHaveCount(2);
  await shot(host, 'huette-practice-lobby'); await shot(anna, 'phone-huette-practice-lobby');
  await anna.getByRole('button', { name: 'Übung starten' }).click();
  await expect(anna.locator('.lesson h2')).toHaveText('Gast hinsetzen');
  await expect(host.locator('.pupils li')).toHaveCount(1);
  // Out again, but not by accident.
  await anna.getByRole('button', { name: 'Übung beenden' }).click();
  await expect(anna.locator('.lesson')).toBeVisible();
  await anna.getByRole('button', { name: 'Wirklich beenden?' }).click();
  await expect(host.locator('.panel.lobby')).toBeVisible();
  await anna.getByRole('button', { name: 'Übung starten' }).click();
  await expect(anna.locator('.lesson')).toBeVisible();
  const titles = new Set<string>();
  await learn(host, anna, 'Anna', async (t) => {
    if (titles.has(t)) return;
    titles.add(t);
    await host.waitForTimeout(process.env.SHOTS ? 700 : 0);
    await shot(host, `huette-practice-${titles.size}`); await shot(anna, `phone-huette-practice-${titles.size}`);
  });
  await expect(host.locator('.verdict h1')).toHaveText('Ihr seid bereit!');
  await shot(host, 'huette-practice-ready'); await shot(anna, 'phone-huette-practice-ready');
  await anna.getByRole('button', { name: 'Erste echte Schicht' }).click();
  await expect(host.locator('.desk')).toContainText('4:00');
  await expect(anna.locator('.lesson')).toBeHidden();
  await expect(anna.locator('.news').first()).toBeVisible();
});

test('in the bar one tap on the drink is the whole order', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  await anna.getByRole('button', { name: 'Volle Hütte' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await anna.getByRole('button', { name: /klebrigen Theke/ }).click();
  await anna.locator('.jobs').getByRole('button', { name: /^Theke/ }).click();
  await anna.getByRole('button', { name: 'Laden auf!' }).click();
  await expect(anna.locator('.news.floor')).toContainText('will bestellen', { timeout: GUESTS });
  await toTable(host, anna, 'Anna');
  await press(anna, '.hop');
  await expect(anna.locator('.dishes button')).toHaveCount(6);
  const drink = (await anna.locator('.form mark').first().textContent())!;
  await shot(anna, 'phone-huette-bar-order');
  await anna.setViewportSize({ width: 412, height: 780 });
  await shot(anna, 'phone-huette-bar-order-portrait');
  await anna.locator('.dishes').getByRole('button', { name: drink, exact: true }).click();
  await expect(host.locator('.bons li').first()).toContainText(drink);
});
