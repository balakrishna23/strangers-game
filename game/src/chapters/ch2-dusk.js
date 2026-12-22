// Chapter 2, dusk: he feeds her now. She goes looking for home; the rug is a hole;
// he hums; one more spoon; night.
//
// Each scene takes the chapter (ch) and uses its helpers: say, hold, reachTo, look...

import { TUNING } from '../tuning.js';
import { SPOTS } from '../world/house.js';
import { wait, until } from './script.js';

const D = TUNING.drift;

// He fills the spoon, then holds it out to her.
function* scoop(ch, fromPoint) {
  ch.held.sonN = 'spoon';
  ch.spoonOn = 'empty';
  ch.reachTo('son', 'N', fromPoint);
  yield wait(0.75);
  ch.sound.clink();
  ch.spoonOn = 'full';
  ch.reachTo('son', 'N', () => ch.spoonTarget());
  yield wait(0.9);
}

// She leans in and takes it.
function* takeSpoon(ch) {
  ch.her.extra.lean = 0.17;
  ch.her.style.mouth = 'open';
  yield wait(0.5);
  ch.spoonOn = 'empty';
  ch.her.extra.lean = 0;
  ch.her.style.mouth = 'neutral';
  yield wait(0.35);
  ch.reachTo('son', 'N', null);
  yield wait(0.5);
}

// He fetches a dark plate from the cupboard with the plate picture on it.
function* plateSwap(ch) {
  const son = ch.son;
  ch.reachTo('son', 'N', null);
  ch.held.sonN = null;
  ch.spoonOn = 'none';
  son.walkTo(SPOTS.cupboard + 20);
  yield until(() => son.arrived);
  son.facing = 1;
  ch.reachTo('son', 'N', [SPOTS.cupboard + 44, 300]);
  yield wait(0.9);
  ch.sound.clink();
  ch.plate = 'carrying';
  ch.held.sonF = 'plate';
  ch.reachTo('son', 'N', null);
  son.walkTo(SPOTS.sonStool);
  yield until(() => son.arrived);
  son.facing = 1;
  son.setPose('stool');
  yield wait(0.4);
  ch.held.sonF = null;
  ch.held.sonN = 'plate';
  ch.reachTo('son', 'N', () => ch.platePoint());
  yield wait(0.7);
  ch.sound.clink();
  ch.held.sonN = null;
  ch.plate = 'dark';
  ch.reachTo('son', 'N', null);
  yield wait(0.3);
  yield* ch.say('plate_swap');
}

function* tableScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.look('son', () => her.point('head'));
  ch.look('her', null);
  her.eyesClosed = false;
  if (ch.plate === 'none') ch.plate = 'white';
  yield wait(2.2);
  yield* ch.say('offer');
  for (let i = 1; i <= 5; i++) {
    yield* scoop(ch, () => ch.platePoint());
    ch.setControl(false, true, ['spoon']);
    if (i === 1) ch.hint('<kbd>E</kbd> or click to take the spoon');
    yield ch.nextEvent(['spoon']);
    ch.hint(null);
    ch.setControl(false, false);
    yield* takeSpoon(ch);
    ch.spoons = i;
    if (i === 2 || i === 4) {
      yield wait(0.5);
      ch.cough(true);
      her.extra.hunch = 0.12;
      yield wait(1.2);
      her.extra.hunch = 0;
      yield* ch.say('cough');
    } else {
      yield wait(0.4);
      ch.cough(false);
      yield wait(0.6);
    }
    if (i === 1) yield* ch.say('spoon_1');
    if (i === 3) yield* ch.say('spoon_3');
    if (i === 4) yield* ch.say('spoon_4');
    if (ch.plate === 'white' && ch.plateVisibility() < TUNING.plateSwapBelow && i < 5) {
      yield* plateSwap(ch);
    }
    yield wait(0.6);
  }
  if (ch.plate === 'white') yield* plateSwap(ch);
  yield* ch.say('spoon_5');
  ch.look('her', () => son.point('head'));
  yield* ch.say('who_are_you');
  ch.look('her', null);
  // He goes for water. She is left at the table.
  ch.held.sonN = null;
  ch.spoonOn = 'none';
  ch.reachTo('son', 'N', null);
  ch.look('son', null);
  son.walkTo(SPOTS.cupboard - 30);
  yield until(() => son.arrived);
  son.facing = 1;
  ch.reachTo('son', 'N', [SPOTS.cupboard - 10, 330]);
  yield wait(0.9);
  ch.sound.pour();
  ch.held.sonN = 'glass';
  ch.reachTo('son', 'N', () => [son.x + son.facing * 22, son.y - 128]);
  yield wait(0.6);
  yield* ch.say('wants_home');
  her.setPose('stand', {}, 1.2);
  yield wait(1.0);
  son.facing = -1;
  ch.look('son', () => her.point('head'));
  yield* ch.say('you_are_home');
  ch.look('son', null);
}

function* wanderScene(ch) {
  const her = ch.her, son = ch.son;
  const ALL = ['note', 'bed', 'hooks', 'mirror', 'photo', 'door'];
  ch.setControl(true, true, ALL);
  ch.hint('<kbd>A</kbd><kbd>D</kbd> or click to walk &nbsp; <kbd>E</kbd> or click to use');
  ch.hintTimer = 7;
  // He puts the water down and sits, with his head down.
  if (ch.held.sonN === 'glass') {
    son.walkTo(SPOTS.sonStool);
    ch.sonReturning = true;
  }
  for (;;) {
    const ev = ch.nextEvent([...ALL, 'halt']);
    yield ev;
    const e = ev.value;
    if (e === 'note') {
      ch.sound.rustle();
      yield* ch.say(ch.noteRead ? 'note_again' : 'note');
      ch.noteRead = true;
    } else if (e === 'bed') {
      if (ch.bag === 'under') {
        ch.setControl(false, false);
        her.facing = 1;
        her.setPose('crouch', {}, 0.9);
        ch.reachTo('her', 'N', () => [SPOTS.bagUnderBed[0] - 6, SPOTS.bagUnderBed[1] - 30]);
        yield wait(1.1);
        ch.sound.rustle();
        ch.bag = 'held';
        ch.reachTo('her', 'N', null);
        yield wait(0.5);
        her.setPose('stand', {}, 1.0);
        yield wait(0.6);
        yield* ch.say('bag');
        ch.setControl(true, true, ['note', 'hooks', 'mirror', 'photo', 'door']);
      } else {
        yield* ch.say('bed_empty');
      }
    } else if (e === 'hooks') {
      yield* ch.say('hooks');
    } else if (e === 'mirror') {
      yield* ch.say(ch.drift > D.mirror ? 'mirror_stranger' : 'mirror_self');
    } else if (e === 'photo') {
      yield* ch.say('photo');
    } else if (e === 'door') {
      if (ch.bag !== 'held') yield* ch.say('not_without_bag');
      else her.walkTo(SPOTS.door[0]);
    } else if (e === 'halt') {
      ch.setControl(false, false);
      yield wait(0.9);
      yield* ch.say('rug_hole');
      if (ch.bag === 'held') return;
      yield* ch.say('not_without_bag');
      ch.setControl(true, true, ALL);
    }
  }
}

function* rugScene(ch) {
  const her = ch.her, son = ch.son;
  ch.setControl(false, false);
  ch.hint(null);
  ch.sonReturning = false;
  son.extra.neck = 0;
  son.extra.head = 0;
  if (ch.held.sonN === 'glass') { ch.held.sonN = null; ch.glass = 'table'; }
  ch.reachTo('son', 'N', null);
  // He takes the dark plate with him.
  ch.plate = 'held';
  ch.held.sonF = 'plate';
  son.speed = 135;
  son.walkTo(SPOTS.sonAtRug);
  yield until(() => son.arrived);
  son.speed = TUNING.walk.son;
  son.facing = 1;
  her.setPose('stand');
  her.facing = -1;
  ch.look('son', () => her.point('head'));
  yield wait(0.5);
  yield* ch.say('son_arrives');
  // He stops arguing and sits on the floor by the rug.
  son.setPose('floor', {}, 1.4);
  yield wait(0.9);
  ch.held.sonF = null;
  ch.plate = 'floor';
  yield wait(0.6);

  // The song: he hums the first half, twice. She can hum along.
  ch.setControl(false, false, [], true);
  ch.hint('Hold <kbd>H</kbd> or the right mouse button to hum along');
  ch.startSong(2);
  yield until(() => ch.songOver());
  const share = ch.stopSong();
  ch.hint(null);
  ch.setControl(false, false);
  const hummed = share >= TUNING.humAlong;
  ch.facts['ch2.hummed_along'] = hummed;
  ch.facts['ch2.hum_share'] = Math.round(share * 100) / 100;
  yield wait(0.6);
  yield* ch.say(hummed ? 'after_hum_yes' : 'after_hum_no');
  yield wait(0.5);
  yield* ch.say('come_sit');
  ch.setControl(true, true, ['bench', 'mirror', 'hooks', 'photo']);
  ch.hint('Walk to the bench');
  for (;;) {
    const ev = ch.nextEvent(['bench', 'mirror', 'hooks', 'photo', 'halt']);
    yield ev;
    const e = ev.value;
    if (e === 'bench') break;
    if (e === 'mirror') yield* ch.say(ch.drift > D.mirror ? 'mirror_stranger' : 'mirror_self');
    if (e === 'hooks') yield* ch.say('hooks');
    if (e === 'photo') yield* ch.say('photo');
    if (e === 'halt') { yield wait(0.8); her.setPose('stand'); }
  }
  ch.hint(null);
  ch.setControl(false, false);
  her.facing = 1;
  her.setPose('sit', {}, 1.2);
  ch.bag = 'bench';
  yield wait(1.0);
  son.setPose('stand', {}, 1.0);
  ch.plate = 'held';
  ch.held.sonF = 'plate';
  yield wait(1.0);
  son.walkTo(SPOTS.sonAtBench);
  yield until(() => son.arrived);
  son.facing = -1;
  son.setPose('kneel', {}, 0.9);
  ch.look('son', () => her.point('head'));
  ch.look('her', () => son.point('head'));
  yield wait(0.9);
}

function* lastScene(ch) {
  ch.setControl(false, false);
  ch.held.sonF = 'plate';
  yield* scoop(ch, () => ch.son.point('gripF'));
  yield* ch.say('last_spoon');
  ch.setControl(false, true, ['spoon']);
  ch.hint('<kbd>E</kbd> or click to take the spoon');
  yield ch.nextEvent(['spoon']);
  ch.hint(null);
  ch.setControl(false, false);
  yield* takeSpoon(ch);
  ch.facts['ch2.last_spoon'] = true;
  yield wait(0.8);
  yield* ch.say('there');
  yield wait(0.6);
  // Night.
  ch.nightTarget = 1;
  ch.sound.setRoom(0.025);
  ch.sound.stopRain();
  yield until(() => ch.night > 0.97);
  ch.bag = 'byBed';
  ch.sound.startBreath();
  yield wait(1.5);
  yield* ch.say('night');
  yield wait(3.5);
  ch.finished = true;
  ch.onDone(ch.facts);
}

export const DUSK_SCENES = { table: tableScene, wander: wanderScene, rug: rugScene, last: lastScene };
