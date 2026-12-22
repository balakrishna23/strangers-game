// Chapter 2, morning: the clearest she will be all day.
//
// Her son gets her up the way carers are taught (see story/research/morning-care-routines.md):
// one step at a time, showing rather than telling, letting her do what she still can,
// never taking over. The player is her: holding E is her doing it herself.
//
// Each scene takes the chapter (ch) and uses its helpers: say, hold, holdPose, tap,
// reachTo, look...

import { TUNING } from '../tuning.js';
import { SPOTS } from '../world/house.js';
import { wait, until, lerp, smooth } from './script.js';

const HOLD = (what) => `Hold <kbd>E</kbd> or the mouse button ${what}`;
const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const pt = (v) => (typeof v === 'function' ? v() : v);

// Move something over a few seconds: fn(eased 0..1) each frame.
function tween(secs, fn) {
  let t = 0;
  return { tick: (dt) => { t += dt; fn(smooth(Math.min(1, t / secs))); return t >= secs; } };
}

// ---------- Waking ----------

function* wakeScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.fadeRate = 0.3;
  yield wait(2.6);

  // He comes in quietly and opens the curtains.
  son.walkTo(SPOTS.sonAtWindow);
  yield until(() => son.arrived);
  son.facing = -1;
  const [x1, x2] = SPOTS.window;
  const mid = (x1 + x2) / 2;
  ch.reachTo('son', 'N', () => [lerp(mid - 8, x1 + 2, ch.curtain), 206]);
  ch.reachTo('son', 'F', () => [lerp(mid + 8, x2 - 2, ch.curtain), 200]);
  yield wait(0.7);
  ch.curtainTarget = 1;
  ch.sound.curtains();
  yield until(() => ch.curtain >= 1);
  ch.sound.startBirds();
  ch.reachTo('son', 'N', null);
  ch.reachTo('son', 'F', null);
  yield wait(0.5);

  // To her bedside.
  son.walkTo(SPOTS.sonInFront + 24);
  yield* ch.say('m_curtains');
  yield until(() => son.arrived);
  son.facing = -1;
  ch.look('son', () => her.point('head'));
  yield wait(0.8);
  her.eyesClosed = false;
  yield wait(0.9);
  ch.look('her', () => son.point('head'));
  her.style.mouth = 'smile';
  yield wait(0.5);
  yield* ch.say('m_wake');
  her.style.mouth = 'neutral';

  // Sitting up: his hand behind her shoulders; she does the work.
  yield* ch.say('m_sit_up');
  son.setPose('bend', {}, 0.9);
  ch.reachTo('son', 'N', () => her.point('upperBack'));
  yield wait(0.8);
  yield* ch.holdPose(her, 'sitBed', {}, 3.2, HOLD('to sit up'));
  ch.setBlanket('lap');
  ch.reachTo('son', 'N', null);
  son.setPose('stand', {}, 0.9);
  yield wait(0.7);

  // Legs over the side. He folds the blanket back.
  yield* ch.say('m_legs');
  ch.reachTo('son', 'N', [SPOTS.mattress.x1 - 70, SPOTS.mattress.top - 8]);
  yield wait(0.5);
  ch.setBlanket('back');
  ch.sound.rustle();
  yield wait(0.5);
  ch.reachTo('son', 'N', null);
  her.setPose('sit', ch.bedSit, 2.0);
  yield until(() => !her.moving);
  yield wait(0.4);
}

// ---------- Teeth: he does it with her, and she copies ----------

function* teethScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.look('her', () => son.point('head'));
  const cupAt = [(SPOTS.bedsideTable[0] + SPOTS.bedsideTable[1]) / 2 + 12, 376];

  // The toothbrushes, from the glass on the bedside table.
  son.walkTo(SPOTS.bedsideTable[1] + 24);
  yield until(() => son.arrived);
  son.facing = -1;
  ch.reachTo('son', 'N', [cupAt[0] + 2, cupAt[1] - 22]);
  yield wait(0.7);
  ch.brushes = 'none';
  ch.held.sonN = 'toothbrush';
  ch.held.sonF = 'toothbrush';
  ch.reachTo('son', 'N', null);
  son.walkTo(SPOTS.sonInFront + 30);
  yield until(() => son.arrived);
  son.facing = -1;
  ch.look('son', () => her.point('head'));

  // One for her: she reaches up for it.
  son.extra.lean = 0.22;
  ch.reachTo('her', 'N', () => [her.x + her.facing * 32, her.y - 118]);
  ch.reachTo('son', 'N', () => her.point('gripN'));
  yield wait(1.0);
  ch.held.sonN = null;
  ch.held.herN = 'toothbrush';
  ch.reachTo('son', 'N', null);
  ch.reachTo('her', 'N', null);
  son.extra.lean = 0;
  yield wait(0.3);
  ch.held.sonF = null;
  ch.held.sonN = 'toothbrush';

  // He sits on the bed facing her, so she can watch and copy.
  const sx = son.x;
  son.setPose('stool', ch.bedStool, 1.0);
  yield tween(1.0, (e) => { son.x = lerp(sx, SPOTS.sonBedside, e); });
  yield wait(0.3);
  yield* ch.say('m_teeth');

  // He brushes slowly, so she can follow. Holding E, she brushes with him.
  const scrub = (b, amp, speed) => () => {
    const [mx, my] = b.point('mouth');
    return [mx + b.facing * 12 + Math.sin(ch.elapsed * speed) * amp, my + 1];
  };
  ch.reachTo('son', 'N', scrub(son, 2.4, 11));
  son.style.mouth = 'open';
  let acc = 0;
  const done = yield* ch.hold(4, HOLD('to brush with him'), {
    giveUp: 14,
    step: (p, held, dt) => {
      ch.reachTo('her', 'N', held ? scrub(her, 2, 13) : null);
      her.style.mouth = held ? 'open' : 'neutral';
      if (held) { acc += dt; if (acc > 0.3) { acc = 0; ch.sound.brush(); } }
    },
  });
  ch.reachTo('her', 'N', null);
  ch.reachTo('son', 'N', null);
  her.style.mouth = son.style.mouth = 'neutral';
  ch.facts['ch2.brushed'] = done;
  yield wait(0.5);
  yield* ch.say(done ? 'm_teeth_done' : 'm_teeth_later');

  // He takes hers back and puts them both away.
  son.setPose('stand', {}, 0.9);
  const sx2 = son.x;
  yield tween(0.9, (e) => { son.x = lerp(sx2, SPOTS.sonInFront + 30, e); });
  son.extra.lean = 0.22;
  ch.reachTo('her', 'N', () => [her.x + her.facing * 32, her.y - 118]);
  ch.reachTo('son', 'N', () => her.point('gripN'));
  yield wait(0.8);
  ch.held.herN = null;
  ch.held.sonF = 'toothbrush';
  ch.reachTo('son', 'N', null);
  ch.reachTo('her', 'N', null);
  son.extra.lean = 0;
  yield wait(0.4);
  son.walkTo(SPOTS.bedsideTable[1] + 24);
  yield until(() => son.arrived);
  son.facing = -1;
  ch.reachTo('son', 'N', [cupAt[0] + 2, cupAt[1] - 22]);
  yield wait(0.6);
  ch.brushes = 'cup';
  ch.held.sonN = ch.held.sonF = null;
  ch.reachTo('son', 'N', null);
  yield wait(0.3);
}

// ---------- Dressing, the buttons, and standing up ----------

function* dressScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  const front = SPOTS.sonInFront + 20;
  son.walkTo(front);
  yield until(() => son.arrived);
  son.facing = -1;
  ch.look('son', () => her.point('head'));
  yield* ch.say('m_dress');

  // The clothes he laid out last night, in the order they go on.
  son.walkTo(SPOTS.chest - 34);
  yield until(() => son.arrived);
  son.facing = 1;
  ch.reachTo('son', 'N', [SPOTS.chest - 6, 320]);
  yield wait(0.6);
  ch.clothes = false;
  ch.sound.rustle();
  ch.reachTo('son', 'N', null);
  son.walkTo(front);
  yield until(() => son.arrived);
  son.facing = -1;

  // Dressing happens out of sight: the screen goes dark for a moment.
  ch.fadeRate = 1.6;
  ch.fadeTarget = 1;
  yield until(() => ch.fade > 0.98);
  ch.sound.rustle();
  yield wait(0.8);
  ch.sound.rustle();
  Object.assign(her.style, { clothes: 'day', buttons: 'open', buttonCount: 0 });
  son.style.towel = false;
  yield wait(0.7);
  ch.fadeRate = 1.0;
  ch.fadeTarget = 0;
  yield until(() => ch.fade < 0.05);
  ch.fadeRate = 0.45;

  // Her buttons, herself.
  yield* ch.say('m_buttons');
  her.style.buttons = 'doing';
  ch.look('her', () => her.point('lap'));
  ch.look('son', () => her.point('chest'));
  const fiddle = (dx, dy) => () => {
    const [cx, cy] = her.point('chest');
    const n = her.style.buttonCount || 0;
    return [cx + her.facing * (2 + dx) + Math.sin(ch.elapsed * 9 + dx) * 1.2, cy + dy + n * 4.5];
  };
  yield* ch.hold(5, HOLD('to do the buttons'), {
    step: (p, held) => {
      ch.reachTo('her', 'N', held || p > 0 ? fiddle(0, -2) : null);
      ch.reachTo('her', 'F', held || p > 0 ? fiddle(-5, -6) : null);
      her.style.buttonCount = Math.min(5, Math.floor(p * 5.2));
    },
  });
  her.style.buttons = 'off';
  ch.reachTo('her', 'N', null);
  ch.reachTo('her', 'F', null);
  ch.facts['ch2.buttons_herself'] = true;

  // One hole out. He reaches to put it right, stops, and leaves it.
  yield wait(0.6);
  const lowButton = her.point('chest');
  const shoulder = son.point('shoulder');
  ch.reachTo('son', 'N', [lerp(shoulder[0], lowButton[0] + her.facing * 12, 0.75), lerp(shoulder[1], lowButton[1] + 20, 0.75)]);
  yield wait(1.0);
  ch.reachTo('son', 'N', null);
  ch.look('her', () => son.point('head'));
  ch.look('son', () => her.point('head'));
  yield wait(0.5);
  her.style.mouth = 'smile';
  yield* ch.say('m_buttons_done');
  her.style.mouth = 'neutral';

  // Standing, the way carers are taught: her hands on his forearms, nose over toes, a count.
  son.setPose('offer', {}, 0.9);
  yield wait(0.9);
  ch.reachTo('her', 'N', () => son.point('forearmN'));
  ch.reachTo('her', 'F', () => son.point('forearmF'));
  yield* ch.say('m_stand');
  her.setPose('sitLean', ch.bedSit, 1.2);
  yield wait(1.2);
  yield* ch.say('m_stand_count');
  // Her feet stay where they are while she rises over them; he steps back with her.
  const hx = her.x, sx = son.x;
  const feetShift = (ch.bedSit.feet.N[0]) - her.spec.poses.held.feet.N[0];
  yield* ch.holdPose(her, 'held', {}, 2.8, HOLD('to stand up with him'), (p) => {
    const e = smooth(p);
    her.x = hx + feetShift * e;
    son.x = sx + (feetShift + 6) * e;
  });
  ch.facts['ch2.stood'] = true;
  yield* ch.say('m_stood');
}

// ---------- To the table ----------

function* walkScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.reachTo('her', 'N', null);
  ch.reachTo('her', 'F', null);
  her.setPose('stand', {}, 0.9);
  son.setPose('stand', {}, 0.7);
  ch.look('her', null);
  yield wait(0.7);
  son.facing = 1;
  son.walkTo(son.x + 30);
  yield* ch.say('m_walk');
  ch.inBed = false;
  ch.look('son', () => her.point('head'));
  ch.setControl(true, true, ['chair']);
  ch.hint('Walk to the table: <kbd>A</kbd><kbd>D</kbd> or click');
  ch.hintTimer = 0;
  // He keeps a step ahead of her, then waits behind her chair. Reaching her chair is enough:
  // she sits.
  const ev = ch.nextEvent(['chair']);
  yield {
    tick: () => {
      if (son.x < SPOTS.sonBehind - 1) {
        const want = Math.min(SPOTS.sonBehind, her.x + 80);
        if (want > son.x + 16 && son.arrived) son.walkTo(want);
      } else if (son.arrived) son.facing = -1;
      if (Math.abs(her.x - SPOTS.herChair) < 16 && !ch.events.includes('chair')) ch.events.push('chair');
      return ev.tick();
    },
  };
  ch.hint(null);
  ch.setControl(false, false);
  her.walkTo(SPOTS.herChair);
  yield until(() => her.arrived);
  her.facing = -1;
  her.setPose('sit', {}, 1.5);
  son.walkTo(SPOTS.sonBehind);
  yield until(() => son.arrived);
  son.facing = -1;
  ch.sonBack = true;
  yield wait(1.0);
}

// ---------- Her hair, and the song ----------

function* hairScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.sonBack = true;
  ch.look('her', null);
  ch.look('son', () => her.point('head'));
  ch.held.sonN = 'hairbrush';
  yield* ch.say('m_hair');

  // Long strokes from the crown down the back of her head. He hums her song.
  const T = 1.7;
  const stroke = () => {
    const u = smooth(Math.min(1, ((ch.elapsed % T) / T) * 1.2));
    const top = her.point('top'), back = her.point('backHead'), nape = her.point('nape');
    const a = u < 0.5 ? lerp2(top, back, u * 2) : lerp2(back, nape, (u - 0.5) * 2);
    return [a[0] - son.facing * 11, a[1] - 3];
  };
  ch.reachTo('son', 'N', stroke);
  ch.reachTo('son', 'F', () => { const [x, y] = her.point('shoulder'); return [x - her.facing * 6, y - 3]; });
  ch.setControl(false, false, [], true);
  ch.hint('Hold <kbd>H</kbd> or the right mouse button to hum with him');
  ch.startSong(1);
  let last = -1;
  yield {
    tick: () => {
      const k = Math.floor(ch.elapsed / T);
      if (k !== last) { last = k; ch.sound.hairStroke(); }
      her.style.mouth = ch.humming ? 'smile' : 'neutral';
      her.eyesClosed = ch.humming;
      return ch.songOver();
    },
  };
  const share = ch.stopSong();
  ch.hint(null);
  ch.setControl(false, false);
  her.eyesClosed = false;
  her.style.mouth = 'neutral';
  ch.facts['ch2.morning_hum'] = share >= TUNING.humAlong;
  ch.facts['ch2.morning_hum_share'] = Math.round(share * 100) / 100;

  // Her hair up. He is not good at it, so the bun sits a little crooked.
  ch.held.sonN = null;
  ch.reachTo('son', 'N', () => { const [x, y] = her.point('bun'); return [x - her.facing * 7 + Math.sin(ch.elapsed * 7) * 1.5, y + 3]; });
  ch.reachTo('son', 'F', () => { const [x, y] = her.point('bun'); return [x - her.facing * 2, y - 5]; });
  yield wait(2.6);
  her.style.hair = 'bun';
  ch.sound.rustle();
  yield wait(0.5);
  ch.reachTo('son', 'N', null);
  ch.reachTo('son', 'F', null);
  ch.look('her', () => son.point('head'));
  yield* ch.say('m_hair_done');
}

// ---------- Tablets and the cup ----------

function* pillsScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  // He comes round and sits on his stool, facing her.
  ch.sonBack = false;
  son.walkTo(SPOTS.sonStool);
  yield until(() => son.arrived);
  son.facing = 1;
  son.setPose('stool', {}, 0.9);
  ch.look('son', () => her.point('head'));
  ch.look('her', () => son.point('head'));
  yield wait(1.0);

  // Today's lid on the pill box.
  const [bx, by] = SPOTS.pillBox;
  ch.reachTo('son', 'N', [bx + 8, by - 8]);
  yield wait(0.7);
  ch.sound.click();
  ch.lid = 1;
  ch.reachTo('son', 'N', [bx + 2, by - 6]);
  yield wait(0.6);
  ch.held.sonN = 'tablets';
  ch.pills = 'son';
  const meet = () => {
    const a = her.point('shoulder'), b = son.point('shoulder');
    return [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 22];
  };
  ch.reachTo('son', 'N', meet);
  yield wait(0.5);
  yield* ch.say('m_pills');
  yield* ch.tap('<kbd>E</kbd> or click to take the tablets', 'tablets');
  ch.reachTo('her', 'N', () => { const [x, y] = son.point('gripN'); return [x, y - 3]; });
  yield wait(0.8);
  ch.held.sonN = null;
  ch.held.herN = 'tablets';
  ch.reachTo('son', 'N', null);
  ch.reachTo('her', 'N', () => { const [x, y] = her.point('mouth'); return [x + her.facing * 5, y + 3]; });
  yield wait(0.8);
  her.style.mouth = 'open';
  yield wait(0.3);
  ch.held.herN = null;
  ch.pills = 'gone';
  her.style.mouth = 'neutral';
  ch.reachTo('her', 'N', null);
  yield wait(0.4);

  // Water, from the cup with two handles.
  yield* ch.say('m_cup');
  yield* ch.tap('<kbd>E</kbd> or click to drink', 'cup');
  const cup = ch.cup;
  const handle = (s) => () => [cup.at[0] + her.facing * 8 * s, cup.at[1] - 9];
  ch.reachTo('her', 'N', handle(1));
  ch.reachTo('her', 'F', handle(-1));
  yield wait(0.9);
  cup.held = true;
  const table = [...SPOTS.cup];
  const lips = () => { const [mx, my] = her.point('mouth'); return [mx + her.facing * 10, my + 16]; };
  yield tween(1.1, (e) => { cup.at = lerp2(table, pt(lips), e); cup.tilt = 0.55 * e; });
  ch.sound.sip();
  yield wait(0.8);
  ch.sound.sip();
  yield wait(0.6);
  const up = [...cup.at];
  yield tween(1.0, (e) => { cup.at = lerp2(up, table, e); cup.tilt = 0.55 * (1 - e); });
  cup.held = false;
  cup.at = table;
  ch.reachTo('her', 'N', null);
  ch.reachTo('her', 'F', null);
  ch.reachTo('son', 'N', [bx + 8, by - 8]);
  yield wait(0.6);
  ch.lid = 0;
  ch.sound.click();
  ch.reachTo('son', 'N', null);
  yield wait(0.4);
}

// ---------- Breakfast: she feeds herself ----------

function* eatSpoon(ch) {
  const her = ch.her;
  const [bx, by] = SPOTS.bowl;
  ch.herSpoonTilt = 0.6;
  ch.reachTo('her', 'N', [bx + her.facing * 12, by - 12]);
  yield wait(0.8);
  ch.sound.clink();
  ch.herSpoonFull = true;
  ch.herSpoonTilt = -0.05;
  ch.reachTo('her', 'N', () => { const [mx, my] = her.point('mouth'); return [mx + her.facing * 10, my + 1]; });
  her.extra.lean = 0.06;
  yield wait(0.9);
  her.style.mouth = 'open';
  yield wait(0.3);
  ch.herSpoonFull = false;
  her.style.mouth = 'neutral';
  her.extra.lean = 0;
  yield wait(0.3);
  ch.reachTo('her', 'N', null);
  ch.herSpoonTilt = 0;
  yield wait(0.7);
}

function* breakfastScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.look('son', null);

  // He brings the porridge from where it was cooling at the end of the table.
  son.setPose('stand', {}, 0.8);
  yield wait(0.7);
  son.walkTo(SPOTS.bowlEnd[0] + 22);
  yield until(() => son.arrived);
  son.facing = -1;
  ch.reachTo('son', 'N', [SPOTS.bowlEnd[0] + 2, SPOTS.bowlEnd[1] - 6]);
  yield wait(0.6);
  ch.bowl = 'held';
  ch.held.sonN = 'bowl';
  ch.reachTo('son', 'N', () => [son.x + son.facing * 22, son.y - 122]);
  son.walkTo(SPOTS.bowl[0] - 26);
  yield until(() => son.arrived);
  son.facing = 1;
  ch.reachTo('son', 'N', [SPOTS.bowl[0] - 3, SPOTS.bowl[1] + 1]);
  yield wait(0.7);
  ch.sound.clink();
  ch.bowl = 'front';
  ch.bowlEmpty = false;
  ch.held.sonN = null;
  ch.reachTo('son', 'N', null);
  son.walkTo(SPOTS.sonStool);
  yield until(() => son.arrived);
  son.facing = 1;
  son.setPose('stool', {}, 0.8);
  ch.look('son', () => her.point('head'));
  yield wait(0.6);
  yield* ch.say('m_breakfast');

  // She picks up her spoon.
  ch.look('her', () => SPOTS.bowl);
  ch.reachTo('her', 'N', [SPOTS.bowl[0] + 2, SPOTS.bowl[1] - 13]);
  yield wait(0.8);
  ch.held.herN = 'selfSpoon';
  ch.reachTo('her', 'N', null);
  yield wait(0.5);
  for (let i = 1; i <= 3; i++) {
    yield* ch.tap(i === 1 ? '<kbd>E</kbd> or click to eat' : null, 'eat');
    ch.look('her', () => SPOTS.bowl);
    yield* eatSpoon(ch);
    ch.look('her', () => son.point('head'));
    yield* ch.say('m_eat_' + i);
  }
  ch.facts['ch2.ate_herself'] = true;
  ch.bowlEmpty = true;
  ch.reachTo('her', 'N', [SPOTS.bowl[0] + 4, SPOTS.bowl[1] - 13]);
  yield wait(0.7);
  ch.held.herN = null;
  ch.reachTo('her', 'N', null);
  yield wait(0.5);
}

// ---------- The day goes by ----------

function* dayScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.look('her', null);
  ch.look('son', null);
  // He clears the table.
  son.setPose('stand', {}, 0.8);
  yield wait(0.7);
  ch.reachTo('son', 'N', [SPOTS.bowl[0] - 6, SPOTS.bowl[1] - 4]);
  yield wait(0.6);
  ch.bowl = 'held';
  ch.held.sonN = 'bowl';
  ch.pills = 'away';
  ch.reachTo('son', 'N', () => [son.x + son.facing * 22, son.y - 122]);
  son.walkTo(SPOTS.cupboard - 30);

  // The light moves; the clock ticks; she dozes; the rain comes.
  ch.dayTarget = 1;
  ch.sound.stopBirds();
  let acc = 0, rain = false, back = false;
  yield {
    tick: (dt) => {
      acc += dt;
      if (acc >= 1) { acc -= 1; ch.sound.tick(); }
      if (!rain && ch.dayT > 0.45) { rain = true; ch.sound.startRain(0.04); }
      if (!back && son.arrived) {
        back = true;
        son.facing = 1;
        ch.bowl = 'none';
        ch.held.sonN = null;
        ch.reachTo('son', 'N', null);
        son.walkTo(SPOTS.sonStool);
      }
      if (back && son.arrived && son.pose === 'stand' && Math.abs(son.x - SPOTS.sonStool) < 1) {
        son.facing = 1;
        son.setPose('stool', {}, 0.9);
      }
      const doze = Math.max(0, Math.min(1, (ch.dayT - 0.35) / 0.3));
      her.eyesClosed = doze > 0.5;
      her.extra.neck = 0.3 * doze;
      her.extra.head = 0.15 * doze;
      return ch.dayT >= 1 && son.pose === 'stool' && !son.moving;
    },
  };
  yield wait(1.0);
  her.eyesClosed = false;
  her.extra.neck = her.extra.head = 0;
  ch.sound.startRain(0.022);
  yield wait(0.8);

  // Dusk. He brings her plate; this time she will not manage the spoon.
  ch.fadeRate = 1.2;
  ch.fadeTarget = 0.65;
  yield until(() => ch.fade > 0.63);
  ch.phase = 'dusk';
  ch.duskClock = 0;
  ch.dusk = 0;
  ch.spoons = 0;
  ch.plate = 'white';
  ch.fadeTarget = 0;
  ch.fadeRate = 0.7;
  yield until(() => ch.fade < 0.05);
  ch.fadeRate = 0.45;
}

export const MORNING_SCENES = {
  wake: wakeScene,
  teeth: teethScene,
  dress: dressScene,
  walk: walkScene,
  hair: hairScene,
  pills: pillsScene,
  breakfast: breakfastScene,
  day: dayScene,
};
