import { expect, test, type Page } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

async function open(anna: Page) {
  await anna.getByRole('button', { name: 'Wabbel-Spiele' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
}
const at = (host: Page, name: string) => host.locator('.arena .name', { hasText: name }).evaluate((e) => (e as HTMLElement).style.transform);

test('two phones choose animals, vote and play volleyball', async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await shot(host, 'home');
  await open(anna);

  await ben.getByRole('button', { name: 'Flitze-Fiete' }).click({ timeout: 30_000 });
  await expect(ben.locator('.me')).toContainText('Fuchsfinte', { timeout: 30_000 });
  // Only the leader has the options.
  await expect(ben.getByRole('button', { name: 'Gnadenlos' })).toHaveCount(0);
  await anna.getByRole('button', { name: 'Gnadenlos' }).click();
  await anna.getByRole('group', { name: 'Pannen' }).getByRole('button', { name: 'Aus' }).click();
  await anna.getByRole('button', { name: 'Alle zusammen' }).click();
  await expect(host.locator('.where')).toContainText('Alle zusammen gegen die Computer');
  await expect(host.locator('.where')).toContainText('Computer: gnadenlos · Pannen: aus');
  await shot(host, 'spiele-lobby'); await shot(anna, 'phone-spiele-lobby'); await shot(ben, 'phone-spiele-lobby-portrait');
  await anna.getByRole('button', { name: 'Spiele starten' }).click();

  await anna.getByRole('button', { name: /Volleyball/ }).click();
  await expect(host.locator('.ballot').first().locator('.pawn')).toHaveCount(1);
  await expect(anna.getByRole('button', { name: /Volleyball/ })).toHaveAttribute('aria-pressed', 'true');
  await shot(host, 'spiele-vote'); await shot(ben, 'phone-spiele-vote'); await shot(anna, 'phone-spiele-vote-wide');
  await ben.getByRole('button', { name: /Volleyball/ }).click();

  await expect(host.locator('.won')).toHaveText('Volleyball!', { timeout: 30_000 });
  await shot(host, 'spiele-draw');
  // Two seconds of the game, which take much longer where few pictures are drawn per second.
  await expect(host.locator('.squad').first()).toContainText('Anna, Ben', { timeout: 30_000 });
  await expect(ben.getByRole('heading', { name: 'Team Rot' })).toBeVisible();
  await shot(host, 'spiele-how'); await shot(ben, 'phone-spiele-how');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();

  await expect(host.locator('.points b')).toHaveText(['0', '0'], { timeout: 30_000 });
  await expect(ben.getByRole('button', { name: 'Sprung' })).toBeVisible();
  // The stick moves Ben's animal.
  const before = await at(host, 'Ben');
  const b = (await ben.locator('.stick').boundingBox())!;
  await ben.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await ben.mouse.down();
  await ben.mouse.move(b.x + b.width / 2 - 50, b.y + b.height / 2, { steps: 3 });
  await expect.poll(() => at(host, 'Ben')).not.toBe(before);
  await ben.mouse.up();
  // Sooner or later the ball is Anna's.
  await expect(anna.locator('.hit')).toHaveClass(/glow/, { timeout: 90_000 });
  await shot(anna, 'phone-spiele'); await shot(ben, 'phone-spiele-portrait'); await shot(host, 'spiele-match');
  await expect(host.locator('.board')).toContainText('Punkt für', { timeout: 90_000 });

  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
});

test('after a reload the evening goes on, up to the ceremony', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  await open(anna);
  await expect(host.locator('.lobby h1')).toHaveText('Wabbel-Spiele', { timeout: 30_000 });
  // Two of three rounds are over.
  await host.evaluate(() => sessionStorage.setItem('cc-game', JSON.stringify({ id: 'spiele', state: { table: { round: 2, rows: [] }, opts: { rounds: 3, level: 2, mishaps: false, together: true }, last: 1, wins: 1 } })));
  // Few pixels: the computer without a graphics card has to play a whole match.
  await host.setViewportSize({ width: 480, height: 270 });
  await host.reload();
  await expect(host.locator('.results')).toContainText('Noch eine Runde!');
  await expect(anna.getByText('Willkommen!')).toBeVisible();
  await anna.getByRole('button', { name: 'Weiter' }).click();
  await expect(host.locator('.vote h1')).toHaveText('Runde 3 von 3');
  await anna.getByRole('button', { name: /Volleyball/ }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click({ timeout: 40_000 });
  // Nobody touches the phone; two merciless computers win soon.
  await expect(host.locator('.after h1')).toContainText('gewinnt', { timeout: 300_000 });
  await host.setViewportSize({ width: 1280, height: 720 });
  await expect(anna.getByText('Du bekommst')).toBeVisible();
  await shot(host, 'spiele-after'); await shot(anna, 'phone-spiele-after');
  await expect(host.locator('.results h1')).toHaveText('1 von 3 Runden gewonnen!', { timeout: 30_000 });
  await shot(host, 'spiele-final'); await shot(anna, 'phone-spiele-final');
  await anna.getByRole('button', { name: 'Noch einmal' }).click();
  await expect(host.locator('.lobby h1')).toHaveText('Wabbel-Spiele', { timeout: 30_000 });
});

/** Starts a game and lets everyone vote for the same. */
async function vote(sport: string, all: Page[]) {
  await all[0]!.getByRole('button', { name: 'Spiele starten' }).click({ timeout: 30_000 });
  for (const p of all) await p.getByRole('button', { name: new RegExp(sport) }).click();
}
const hold = (p: Page, name: string) => p.getByRole('button', { name }).first().dispatchEvent('pointerdown');

test('two people box against each other, for three fights', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await vote('Boxen', [anna, ben]);
  await expect(host.locator('.squad')).toHaveText(/Alle gegen alle.*(Anna, Ben|Ben, Anna)/, { timeout: 40_000 });
  await shot(host, 'spiele-box-how'); await shot(ben, 'phone-spiele-box-how');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(ben.locator('.hint')).toContainText('Kampf 1 von 3: gegen Anna');
  await expect(host.locator('.stage > .count')).toHaveText('Los!', { timeout: 30_000 });
  await hold(ben, 'Deckung');
  // They stand apart; Anna goes there and hits, sooner or later.
  const s = (await anna.locator('.stick').boundingBox())!;
  const [x, y] = [s.x + s.width / 2, s.y + s.height / 2];
  await anna.mouse.move(x, y);
  await anna.mouse.down();
  const left = (await host.locator('.arena .name', { hasText: 'Anna' }).boundingBox())!.x < (await host.locator('.arena .name', { hasText: 'Ben' }).boundingBox())!.x;
  await anna.mouse.move(x + (left ? 50 : -50), y, { steps: 3 });
  await expect(async () => {
    await hold(anna, 'Schlag');
    await anna.locator('.hit').dispatchEvent('pointerup');
    await expect(host.locator('.duel b', { hasText: /[1-9]/ }).first()).toBeVisible({ timeout: 600 });
  }).toPass({ timeout: 40_000 });
  await shot(host, 'spiele-box'); await shot(anna, 'phone-spiele-box'); await shot(ben, 'phone-spiele-box-portrait');
  await anna.mouse.up();
  await host.setViewportSize({ width: 480, height: 270 });
  await expect(host.locator('.ranks span')).toHaveCount(2, { timeout: 330_000 });
  await host.setViewportSize({ width: 1280, height: 720 });
  await expect(anna.getByText('im Ring')).toBeVisible();
  await shot(host, 'spiele-box-after'); await shot(anna, 'phone-spiele-box-after');
  await expect(host.locator('.results')).toContainText('Punktestand', { timeout: 30_000 });
});

test('ice hockey with the puck on the stick', async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  await open(anna);
  await vote('Eishockey', [anna]);
  await expect(host.locator('.squad').first()).toContainText('Team Rot', { timeout: 40_000 });
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.clock')).toHaveText('2:00');
  await expect(host.locator('.clock')).toHaveText(/1:\d\d/, { timeout: 60_000 });
  // By chance she may have the puck already.
  const shoot = anna.getByRole('button', { name: /Schuss|Direktschuss/ });
  await expect(shoot.or(anna.getByRole('button', { name: 'Stochern' })).first()).toBeVisible();
  await shot(host, 'spiele-hockey');
  // The legs help, and sooner or later the puck is hers.
  await expect(async () => {
    if (!(await shoot.isVisible())) await hold(anna, 'Stochern');
    await expect(shoot).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 120_000 });
  await shot(anna, 'phone-spiele-hockey');
});

for (const [sport, key, shot1] of [['Basketball', 'Klauen', 'basket'], ['Schneeballschlacht', 'Ducken', 'snow']] as const) test(`${sport} on the big screen and on the phone`, async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  await open(anna);
  await vote(sport, [anna]);
  await expect(host.locator('.squad').first()).toContainText('Team Rot', { timeout: 40_000 });
  await shot(host, `spiele-${shot1}-how`);
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  const start = sport === 'Basketball' ? '2:00' : '1:30';
  await expect(host.locator('.clock')).toHaveText(start);
  await expect(host.locator('.clock')).not.toHaveText(start, { timeout: 60_000 });
  await expect(anna.getByRole('button', { name: key }).or(anna.getByRole('button', { name: 'Haken' })).first()).toBeVisible();
  if (sport === 'Basketball') {
    // The legs help, and sooner or later the ball is hers.
    await expect(anna.getByRole('button', { name: 'Haken' })).toBeVisible({ timeout: 120_000 });
  } else {
    // Every throw is one ball less.
    await expect(async () => {
      await hold(anna, 'Wurf');
      await expect(anna.getByRole('button', { name: 'Wurf ●●●' })).toHaveCount(0, { timeout: 500 });
    }).toPass({ timeout: 60_000 });
  }
  await shot(host, `spiele-${shot1}`); await shot(anna, `phone-spiele-${shot1}`);
});

test('biking: two people and four computers race from the summit to the village', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await vote('Biken', [anna, ben]);
  await expect(host.locator('.squad')).toContainText('Alle gegen alle', { timeout: 40_000 });
  await expect(host.locator('.arena .name')).toHaveCount(6);
  await shot(host, 'spiele-bike-how');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.board')).toContainText(/Noch 1?\d\d\d m/, { timeout: 60_000 });
  await expect(host.locator('.hill i')).toHaveCount(6);
  await expect(host.locator('.hill polyline')).toHaveCount(3);
  await expect(ben.locator('.hint')).toContainText(/Platz \d von 6/, { timeout: 60_000 });
  await expect(anna.getByRole('button', { name: 'Treten' })).toBeVisible();
  // Whoever pedals all the time is out of breath.
  await anna.locator('.hit').dispatchEvent('pointerdown');
  await expect(anna.locator('.hint')).toContainText('Außer Puste', { timeout: 90_000 });
  await anna.locator('.hit').dispatchEvent('pointerup');
  await shot(host, 'spiele-bike'); await shot(ben, 'phone-spiele-bike');
  await host.setViewportSize({ width: 480, height: 270 });
  await expect(host.locator('.ranks span')).toHaveCount(2, { timeout: 300_000 });
  await host.setViewportSize({ width: 1280, height: 720 });
  await expect(ben.getByText(/\d\. im Ziel/)).toBeVisible();
  await shot(host, 'spiele-bike-after');
});

test('freestyle: one rides, the other one throws snowballs and gives a mark', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await vote('Freestyle-Ski', [anna, ben]);
  await expect(host.locator('.squad')).toContainText('Alle gegen alle', { timeout: 40_000 });
  // Nobody has to wait for computers.
  await expect(host.locator('.arena .name')).toHaveCount(2);
  await shot(host, 'spiele-ski-how');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.board')).toContainText(/(Anna|Ben) beginnt/, { timeout: 60_000 });
  const first = (await host.locator('.board').textContent())!.includes('Anna beginnt') ? 'Anna' : 'Ben';
  const [rider, juror] = first === 'Anna' ? [anna, ben] : [ben, anna];
  await expect(juror.getByRole('button', { name: 'Schneeball ●●●●' })).toBeVisible({ timeout: 60_000 });
  await expect(async () => {
    await juror.locator('.hit').dispatchEvent('pointerdown');
    await juror.locator('.hit').dispatchEvent('pointerup');
    await expect(juror.getByRole('button', { name: 'Schneeball ●●●●' })).toHaveCount(0, { timeout: 500 });
  }).toPass({ timeout: 60_000 });
  await shot(host, 'spiele-ski'); await shot(rider, 'phone-spiele-ski'); await shot(juror, 'phone-spiele-ski-lift');
  await host.setViewportSize({ width: 480, height: 270 });
  const note = juror.getByRole('group', { name: 'Note' });
  await expect(note).toBeVisible({ timeout: 200_000 });
  await expect(rider.getByRole('group', { name: 'Note' })).toBeHidden();
  await shot(juror, 'phone-spiele-ski-jury');
  await note.getByRole('button', { name: '8' }).click();
  await expect(host.locator('.label.note:visible')).toHaveText('8', { timeout: 30_000 });
  await expect(host.locator('.board')).toContainText(new RegExp(`${first}: \\d+ \\+ \\d+ = \\d+ Punkte`), { timeout: 30_000 });
  // Then it is the other one's turn.
  await expect(rider.getByRole('button', { name: /Schneeball/ })).toBeVisible({ timeout: 60_000 });
});

test('diving: two people and four computers jump three times', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await vote('Turmspringen', [anna, ben]);
  await expect(host.locator('.squad')).toContainText('Alle gegen alle', { timeout: 40_000 });
  await expect(host.locator('.arena .name')).toHaveCount(6);
  await shot(host, 'spiele-dive-how');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.board')).toContainText('Sprung 1 von 3', { timeout: 60_000 });
  // Pressed again and again it is in time at some point, and then she turns.
  await expect(async () => {
    await anna.locator('.hit').dispatchEvent('pointerdown');
    await expect(anna.getByRole('button', { name: 'Loslassen: strecken' })).toBeVisible({ timeout: 250 });
  }).toPass({ timeout: 90_000, intervals: [50] });
  await shot(host, 'spiele-dive'); await shot(anna, 'phone-spiele-dive');
  await anna.locator('.hit').dispatchEvent('pointerup');
  await expect(anna.locator('.hint')).toContainText(/\d+ Punkte/, { timeout: 60_000 });
  await expect(host.locator('.label.gain b').first()).toBeVisible({ timeout: 90_000 });
  await shot(host, 'spiele-dive-marks');
  await host.setViewportSize({ width: 480, height: 270 });
  await expect(host.locator('.ranks span')).toHaveCount(2, { timeout: 300_000 });
  await expect(ben.getByText(/^\d+ Punkte$/)).toBeVisible();
});

test('sumo: two people and four computers push each other out of the ring', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await vote('Sumo', [anna, ben]);
  await expect(host.locator('.squad')).toContainText('Alle gegen alle', { timeout: 40_000 });
  await expect(host.locator('.arena .name')).toHaveCount(6);
  await shot(host, 'spiele-sumo-how');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.board')).toContainText('Runde 1 von 4', { timeout: 60_000 });
  // A push or a fall ends the wind-up, so she may need more than one try.
  await expect(async () => {
    await anna.locator('.hit').dispatchEvent('pointerdown');
    try {
      await expect(host.locator('.power')).toBeVisible({ timeout: 1_500 });
    } finally {
      await anna.locator('.hit').dispatchEvent('pointerup');
    }
  }).toPass({ timeout: 90_000 });
  await shot(host, 'spiele-sumo'); await shot(anna, 'phone-spiele-sumo');
  await host.setViewportSize({ width: 480, height: 270 });
  // Whoever does nothing is out soon, and has cushions then.
  await expect(ben.getByRole('button', { name: 'Kissen' })).toBeVisible({ timeout: 120_000 });
  await shot(ben, 'phone-spiele-sumo-out');
  await expect(host.locator('.ranks span')).toHaveCount(2, { timeout: 300_000 });
  await expect(ben.getByText(/^\d+ Punkte?$/)).toBeVisible();
});

test('bobsleigh: two people in two bobs, each with a computer', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await vote('Bobrennen', [anna, ben]);
  await expect(ben.getByRole('heading', { name: /^Team/ })).toBeVisible({ timeout: 40_000 });
  await expect(host.locator('.arena .name')).toHaveCount(4);
  await shot(host, 'spiele-bob-how');
  // Small pictures are drawn faster, and a run is long.
  await host.setViewportSize({ width: 480, height: 270 });
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.board')).toContainText('1. Lauf', { timeout: 60_000 });
  // Pressed again and again they push, and later jump or climb in.
  await expect(async () => {
    for (const p of [anna, ben]) { await p.locator('.hit').dispatchEvent('pointerdown'); await p.locator('.hit').dispatchEvent('pointerup'); }
    await expect(anna.getByRole('button', { name: 'Rempeln' })).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 90_000, intervals: [50] });
  await shot(host, 'spiele-bob'); await shot(anna, 'phone-spiele-bob');
  await expect(host.locator('.board')).toContainText('2. Lauf', { timeout: 300_000 });
});
