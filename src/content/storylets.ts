// Random and priority storylets: the base story pack.
import { hi, lo, round25, type Ctx, type Storylet } from '../sim/storylet';
import { canLift, trueMax } from '../sim/lifting';

const TRAINING = ['heavy', 'technique', 'cardio'] as const;

/** A callback line to an earlier failed PR, if there was one. */
export const prCallback = (c: Ctx): string =>
  c.f('prFailWeek') ? ` Someone asked about "the bench thing" from week ${c.f('prFailWeek') % 100}. Word travels.` : '';

export const STORYLETS: Storylet[] = [
  // ── Gym ───────────────────────────────────────────────────────────────
  {
    id: 'pr-attempt',
    title: 'PR Attempt',
    location: 'gym',
    activities: ['heavy'],
    cooldown: 2,
    weight: () => 6,
    when: (c) => c.a.energy > 20 && c.a.injuryDays === 0,
    options: [
      {
        id: 'send',
        driver: 'recklessness',
        weight: (c) => 5 + c.a.sliders.recklessness + c.a.sliders.ego * 0.4,
        run: (c) => {
          const kg = c.a.benchPr + (c.a.sliders.recklessness > 60 ? 7.5 : 2.5);
          if (canLift(c.a, kg, c.rng)) {
            c.a.benchPr = kg;
            c.fx.mood(10);
            c.fx.slider('ego', 2);
            c.fx.bump('prs');
            return {
              text: `${c.n} loaded ${kg} kg, told the whole gym to watch, and pressed it. New personal record. ${c.He} has already updated ${c.his} bio.`,
              drama: 7,
              scene: { kind: 'lift', location: 'gym', caption: `${kg} KG. NEW PR. ${c.He} has updated ${c.his} bio.`, lift: { kg, good: true } },
            };
          }
          c.fx.mood(-6);
          c.fx.flag('prFailWeek', c.abs);
          let extra = '';
          if (c.rng.chance(0.15 + c.a.sliders.recklessness / 400)) {
            c.fx.injure(c.rng.int(5, 9), 'shoulder');
            extra = ` ${c.His} shoulder has filed a complaint.`;
          }
          return {
            text: `${c.n} went for ${kg} kg. The bar went down fine. The bar did not come back up. Curl Guy helped ${c.him} out from under it, which is somehow worse.${extra}`,
            drama: 8,
            scene: {
              kind: 'lift',
              location: 'gym',
              caption: `${kg} KG. The bar went down. It did not come back up.`,
              lift: { kg, good: false },
              cast: ['curlguy'],
            },
          };
        },
      },
      {
        id: 'stick',
        driver: 'discipline',
        weight: hi('discipline', 10, 0.8),
        run: (c) => {
          c.fx.stat('technique', 0.6);
          return { text: `The plan said 5×5 at 80%. ${c.n} did 5×5 at 80%. Nobody clapped. ${c.His} spreadsheet clapped.`, drama: 1 };
        },
      },
    ],
  },
  {
    id: 'mirror-selfie',
    title: 'The Lighting Is Not It',
    location: 'gym',
    activities: ['heavy', 'technique'],
    when: (c) => c.has('mirrorChecker'),
    options: [
      {
        id: 'post',
        driver: 'ego',
        weight: hi('ego', 20),
        run: (c) => {
          c.fx.mood(4);
          c.fx.slider('ego', 1);
          return {
            text: `${c.n} spent 14 minutes between sets photographing ${c.his} left bicep. The lighting was "not it" until it was. Three likes. One was ${c.his} mum.`,
            drama: 3,
            scene: { kind: 'card', location: 'gym', pose: 'flex', emote: 'star', caption: '14 minutes. One bicep. Three likes (one was Mum).' },
          };
        },
      },
      {
        id: 'pocket',
        driver: 'discipline',
        weight: hi('discipline'),
        run: (c) => {
          c.fx.stat('technique', 0.3);
          return { text: `${c.n} took one mirror photo, looked at it, and put the phone away. Growth. Possibly the biggest of ${c.his} career.`, drama: 1 };
        },
      },
    ],
  },
  {
    id: 'curl-in-rack',
    title: 'Curls in the Squat Rack',
    location: 'gym',
    activities: ['heavy', 'technique'],
    options: [
      {
        id: 'confront',
        driver: 'ego',
        weight: (c) => c.a.sliders.ego * 0.6 + c.a.sliders.recklessness * 0.6,
        run: (c) => {
          c.fx.mood(-4);
          c.fx.rel('curlguy', -1);
          return {
            text: `Curl Guy was doing curls in the squat rack. Again. ${c.n} asked if the rack was "almost free." Curl Guy said "two more sets" and did nine.`,
            drama: 3,
            scene: { kind: 'card', location: 'gym', cast: ['curlguy'], emote: 'angry', caption: '"Two more sets," said Curl Guy. Nine sets later...' },
          };
        },
      },
      {
        id: 'wait',
        driver: 'discipline',
        weight: hi('discipline'),
        run: (c) => {
          c.fx.energy(3);
          return { text: `Curl Guy was in the squat rack. ${c.n} waited 20 minutes with the patience of a monk who also wants the rack.`, drama: 1 };
        },
      },
      {
        id: 'join',
        driver: 'sociability',
        weight: hi('sociability', 0, 0.8),
        run: (c) => {
          c.fx.rel('curlguy', 2);
          c.fx.mood(5);
          c.fx.flag('curlBros');
          return {
            text: `${c.n} joined Curl Guy. They curled in the squat rack together. A bond was formed. The gym manager is "looking into it."`,
            drama: 4,
            scene: { kind: 'card', location: 'gym', cast: ['curlguy'], pose: 'flex', emote: 'love', caption: 'Two men. One squat rack. Zero squats.' },
          };
        },
      },
    ],
  },
  {
    id: 'spot-request',
    title: 'Can You Spot Me?',
    location: 'gym',
    activities: ['heavy'],
    options: [
      {
        id: 'coach',
        driver: 'sociability',
        weight: hi('sociability', 10),
        run: (c) => {
          c.fx.mood(6);
          c.fx.flag('protege');
          return { text: `A teenager asked ${c.n} for a spot. ${c.n} spotted the kid so intensely that the kid now calls ${c.n} "coach."`, drama: 2 };
        },
      },
      {
        id: 'allyou',
        driver: 'ego',
        weight: hi('ego', 10),
        run: (c) => {
          c.fx.mood(3);
          c.fx.slider('ego', 1);
          return {
            text: `A teenager asked for a spot. ${c.n} stood behind the kid yelling "ALL YOU, BRO" while doing 80% of the lift ${c.himself}.`,
            drama: 3,
            scene: { kind: 'card', location: 'gym', emote: '!', caption: `"ALL YOU, BRO." (It was mostly ${c.him}.)` },
          };
        },
      },
    ],
  },
  {
    id: 'leg-day',
    title: 'Leg Day',
    location: 'gym',
    activities: ['heavy'],
    cooldown: 2,
    when: (c) => c.has('skipsLegDay'),
    options: [
      {
        id: 'skip',
        driver: 'skipsLegDay',
        weight: lo('discipline', 30, 0.7),
        run: (c) => {
          c.fx.bump('legsSkipped');
          c.fx.stat('strength', 0.5);
          return {
            text: `The plan said legs. ${c.n} heard "chest." ${c.He} trained chest. ${c.His} legs remain a rumour.`,
            drama: 3,
            scene: { kind: 'card', location: 'gym', pose: 'flex', emote: '?', caption: `The plan said legs. ${c.He} heard "chest."` },
          };
        },
      },
      {
        id: 'legs',
        driver: 'discipline',
        weight: hi('discipline', 0, 0.6),
        run: (c) => {
          c.fx.bump('legsTrained');
          c.fx.stat('endurance', 0.6);
          c.fx.energy(-6);
          return { text: `${c.n} actually trained legs. ${c.He} walked down the stairs backwards afterwards. Worth it, ${c.he} says. ${c.His} face says otherwise.`, drama: 2 };
        },
      },
    ],
  },
  {
    id: 'receptionist',
    title: 'You Too',
    location: 'gym',
    activities: ['heavy', 'technique', 'cardio'],
    once: true,
    options: [
      {
        id: 'you-too',
        weight: () => 1,
        run: (c) => {
          c.fx.mood(-2);
          return {
            text: `The receptionist said "have a good workout." ${c.n} said "you too." The receptionist was not working out. ${c.He} thought about it for the entire session.`,
            drama: 3,
            scene: { kind: 'card', location: 'gym', emote: 'sweat', caption: '"Have a good workout." "You too." (Not working out.)' },
          };
        },
      },
    ],
  },
  {
    id: 'ego-check',
    title: 'Form Advice',
    location: 'gym',
    activities: ['heavy', 'technique'],
    cooldown: 4,
    when: (c) => c.a.sliders.ego > 70,
    options: [
      {
        id: 'correct',
        driver: 'ego',
        weight: () => 1,
        run: (c) => {
          c.fx.slider('ego', -5);
          c.fx.mood(-6);
          c.fx.stat('technique', 1);
          return {
            text: `${c.n} corrected a stranger's deadlift form. The stranger was a national-level powerlifter. The champion was very polite about it. ${c.n} has not recovered.`,
            drama: 4,
            scene: { kind: 'card', location: 'gym', emote: 'sweat', caption: 'Corrected a stranger\'s form. A national champion\'s.' },
          };
        },
      },
    ],
  },
  {
    id: 'humble-praise',
    title: 'Just Consistent',
    location: 'gym',
    when: (c) => c.a.sliders.ego < 30,
    cooldown: 4,
    options: [
      {
        id: 'nah',
        driver: 'ego',
        weight: () => 1,
        run: (c) => {
          c.fx.slider('ego', 3);
          c.fx.mood(5);
          return { text: `Someone complimented ${c.n}'s progress. ${c.He} said "nah, just consistent." ${c.He} has been replaying it for three days.`, drama: 2 };
        },
      },
    ],
  },

  // ── Body: overtraining and injuries (priority) ────────────────────────
  {
    id: 'pop',
    title: 'Something Went Pop',
    location: 'gym',
    priority: true,
    cooldown: 0,
    when: (c) => c.pendingInjury,
    options: [
      {
        id: 'finish-set',
        driver: 'recklessness',
        weight: () => 1,
        run: (c) => {
          const part = c.rng.pick(['shoulder', 'lower back', 'elbow', 'pec']);
          c.fx.injure(c.rng.int(5, 10), part);
          c.fx.mood(-8);
          return {
            text: `Mid-set, something in ${c.n}'s ${part} went "pop." ${c.He} finished the set, because of course ${c.he} did.`,
            drama: 6,
            scene: { kind: 'card', location: 'gym', emote: 'skull', caption: `Something in ${c.his} ${part} went "pop."` },
          };
        },
      },
    ],
  },
  {
    id: 'overtraining',
    title: 'The Body Says No',
    location: 'gym',
    activities: [...TRAINING],
    priority: true,
    cooldown: 1,
    when: (c) => c.a.energy < 22 && c.a.injuryDays === 0,
    options: [
      {
        id: 'listen',
        driver: 'discipline',
        weight: hi('discipline', 5),
        run: (c) => {
          c.fx.energy(15);
          return {
            text: `${c.n}'s body sent a clear message: "no." For once, ${c.n} listened and went home to nap.`,
            drama: 2,
            scene: { kind: 'card', location: 'home', pose: 'slump', emote: 'zzz', caption: `${c.His} body said "no." For once, ${c.he} listened.` },
          };
        },
      },
      {
        id: 'ignore',
        driver: 'recklessness',
        weight: (c) => c.a.sliders.ego * 0.5 + c.a.sliders.recklessness * 0.8,
        run: (c) => {
          c.fx.energy(-6);
          if (c.rng.chance(0.4)) {
            c.fx.injure(c.rng.int(6, 10), 'shoulder');
            c.fx.mood(-8);
            return {
              text: `${c.n}'s body said "no." ${c.n} said "light weight, baby" and trained anyway. Something in ${c.his} shoulder went "pop."`,
              drama: 6,
              scene: { kind: 'card', location: 'gym', emote: 'skull', caption: '"Light weight, baby." *pop*' },
            };
          }
          return { text: `${c.n}'s body said "no." ${c.n} said "light weight, baby" and trained anyway. Everything hurt, especially ${c.his} pride.`, drama: 3 };
        },
      },
    ],
  },
  {
    id: 'injured-training',
    title: 'Training Through It',
    location: 'gym',
    activities: [...TRAINING],
    priority: true,
    cooldown: 1,
    when: (c) => c.a.injuryDays > 0,
    options: [
      {
        id: 'ice',
        driver: 'discipline',
        weight: hi('discipline', 10),
        run: (c) => {
          c.fx.heal(2);
          c.fx.energy(8);
          return {
            text: `${c.n} wanted to train on ${c.his} ${c.a.injury ?? 'injury'}. ${c.He} iced it instead and watched lifting videos with the intensity of someone training.`,
            drama: 2,
            scene: { kind: 'card', location: 'home', pose: 'slump', emote: 'sweat', caption: 'Ice pack on. Lifting videos on. Training (mentally).' },
          };
        },
      },
      {
        id: 'push',
        driver: 'recklessness',
        weight: (c) => c.a.sliders.recklessness + c.a.sliders.ego * 0.5,
        run: (c) => {
          const part = c.a.injury ?? 'shoulder';
          c.fx.injure(c.a.injuryDays + 4, part);
          c.fx.mood(-3);
          return { text: `${c.n} trained ${c.his} injured ${part} "lightly." There is no lightly. The ${part} is now worse.`, drama: 4 };
        },
      },
    ],
  },

  // ── Dennis and NUCLEAR SUNRISE ─────────────────────────────────────────
  {
    id: 'dennis-intro',
    title: 'Dennis Has a Product',
    location: 'gym',
    once: true,
    weight: () => 5,
    when: (c) => c.week >= 2,
    options: [
      {
        id: 'buy',
        driver: 'recklessness',
        weight: (c) => c.a.sliders.recklessness * 0.7 + (100 - c.a.sliders.discipline) * 0.5,
        run: (c) => {
          c.fx.money(-45);
          c.fx.rel('dennis', 1);
          c.fx.flag('dennisBought', c.abs);
          return {
            text: `Dennis from the gym has a product. It is called NUCLEAR SUNRISE. It has no label, only a feeling. ${c.n} bought two tubs for €45.`,
            drama: 4,
            scene: { kind: 'card', location: 'gym', cast: ['dennis'], emote: 'money', caption: 'NUCLEAR SUNRISE. No label. Only a feeling. €45.' },
          };
        },
      },
      {
        id: 'decline',
        driver: 'discipline',
        weight: hi('discipline'),
        run: (c) => {
          c.fx.rel('dennis', -1);
          c.fx.flag('dennisDeclined', c.abs);
          return {
            text: `Dennis offered ${c.n} a pre-workout called NUCLEAR SUNRISE. ${c.n} asked what's in it. Dennis said "vibes." ${c.n} declined.`,
            drama: 3,
            scene: { kind: 'card', location: 'gym', cast: ['dennis'], emote: '?', caption: '"What\'s in it?" "Vibes."' },
          };
        },
      },
    ],
  },
  {
    id: 'dennis-effect',
    title: 'NUCLEAR SUNRISE',
    location: 'home',
    once: true,
    weight: () => 8,
    when: (c) => c.f('dennisBought') > 0 && c.abs - c.f('dennisBought') >= 1,
    options: [
      {
        id: 'try',
        weight: () => 1,
        run: (c) => {
          c.fx.stat('strength', 1.5);
          c.fx.energy(-15);
          c.fx.mood(6);
          c.fx.flag('nuclearTried');
          return {
            text: `${c.n} tried NUCLEAR SUNRISE before training. ${c.He} could hear colours. ${c.He} set a rep record and then reorganised ${c.his} kitchen at 2 a.m.`,
            drama: 5,
            scene: { kind: 'card', location: 'home', pose: 'flex', emote: '!', caption: `${c.He} could hear colours. Kitchen reorganised at 2 a.m.` },
          };
        },
      },
    ],
  },
  {
    id: 'dennis-recall',
    title: 'The Orange Batch',
    location: 'home',
    once: true,
    weight: () => 8,
    when: (c) => c.f('nuclearTried') > 0 && c.abs - c.f('dennisBought') >= 2,
    options: [
      {
        id: 'bin',
        driver: 'discipline',
        weight: hi('discipline', 10),
        run: (c) => {
          c.fx.mood(-3);
          c.fx.flag('nuclearBinned');
          return { text: `Dennis texted: "don't take the orange batch." ${c.n} looked at ${c.his} tub. It was very orange. Into the bin it went.`, drama: 3 };
        },
      },
      {
        id: 'finish',
        driver: 'recklessness',
        weight: hi('recklessness'),
        run: (c) => {
          c.fx.stat('endurance', -1);
          c.fx.energy(-10);
          c.fx.flag('nuclearFinished');
          return {
            text: `Dennis texted: "don't take the orange batch." ${c.n} looked at ${c.his} very orange tub and said "waste not." ${c.He}'s fine. ${c.He}'s mostly fine.`,
            drama: 4,
            scene: { kind: 'card', location: 'home', emote: 'skull', caption: `"Don't take the orange batch." ${c.He} took the orange batch.` },
          };
        },
      },
    ],
  },
  {
    id: 'dennis-again',
    title: 'It Fell Off a Truck',
    location: 'gym',
    once: true,
    weight: () => 6,
    when: (c) => c.f('dennisDeclined') > 0 && c.abs - c.f('dennisDeclined') >= 2,
    options: [
      {
        id: 'buy',
        driver: 'recklessness',
        weight: hi('recklessness', 5),
        run: (c) => {
          c.fx.money(-20);
          const works = c.rng.chance(0.5);
          if (works) c.fx.stat('strength', 1);
          else c.fx.mood(-5);
          return {
            text: `Dennis is back with "Swedish" creatine that "fell off a truck." ${c.n} bought some. ${works ? 'It is, surprisingly, creatine.' : 'It is, unsurprisingly, flour.'}`,
            drama: 3,
            scene: { kind: 'card', location: 'gym', cast: ['dennis'], emote: works ? 'star' : 'skull', caption: works ? 'It is, surprisingly, creatine.' : 'It is, unsurprisingly, flour.' },
          };
        },
      },
      {
        id: 'decline',
        driver: 'discipline',
        weight: hi('discipline', 5),
        run: (c) => {
          c.fx.rel('dennis', -1);
          return { text: `Dennis is back with "Swedish" creatine that "fell off a truck." ${c.n} said no again. Dennis respects it. Dennis does not respect it.`, drama: 2 };
        },
      },
    ],
  },

  // ── Jens, the CrossFitter across the street ───────────────────────────
  {
    id: 'jens-1',
    title: 'The Box Across the Street',
    location: 'gym',
    once: true,
    weight: () => 10,
    options: [
      {
        id: 'meet',
        weight: () => 1,
        run: (c) => {
          c.fx.flag('jens1', c.abs);
          return {
            text: `A CrossFit box opened across the street. Its first member, Jens, said hello to ${c.n} and mentioned CrossFit within 40 seconds. A personal best for Jens.`,
            drama: 4,
            scene: { kind: 'card', location: 'gym', cast: ['jens'], emote: '!', caption: 'Jens mentioned CrossFit within 40 seconds. A personal best.' },
          };
        },
      },
    ],
  },
  {
    id: 'jens-2',
    title: 'Jens Explains the WOD',
    location: 'park',
    once: true,
    weight: () => 10,
    when: (c) => c.f('jens1') > 0 && c.abs - c.f('jens1') >= 1,
    options: [
      {
        id: 'argue',
        driver: 'ego',
        weight: hi('ego', 5),
        run: (c) => {
          c.fx.rel('jens', -2);
          c.fx.bump('rivalry');
          c.fx.mood(2);
          c.fx.flag('jens2', c.abs);
          return {
            text: `Jens explained the WOD of the day. ${c.n} explained that "real lifting" exists. They argued about kipping for 25 minutes. Neither knew what the other meant.`,
            drama: 4,
            scene: { kind: 'card', location: 'park', cast: ['jens'], emote: 'angry', caption: '25 minutes about kipping. Nobody knew what the other meant.' },
          };
        },
      },
      {
        id: 'try',
        driver: 'sociability',
        weight: hi('sociability', 5),
        run: (c) => {
          c.fx.energy(-25);
          c.fx.stat('endurance', 2);
          c.fx.rel('jens', 2);
          c.fx.flag('jens2', c.abs);
          return {
            text: `${c.n} joined Jens for a WOD called "Karen." Karen is 150 wall balls. ${c.n} now has strong opinions about Karen.`,
            drama: 5,
            scene: { kind: 'card', location: 'park', cast: ['jens'], pose: 'run', emote: 'sweat', caption: `The WOD was called "Karen." ${c.He} has opinions about Karen.` },
          };
        },
      },
      {
        id: 'nod',
        driver: 'discipline',
        weight: hi('discipline', 5),
        run: (c) => {
          c.fx.flag('jens2', c.abs);
          return { text: `Jens explained the WOD of the day. ${c.n} nodded at the correct intervals and thought about ${c.his} bench the entire time.`, drama: 1 };
        },
      },
    ],
  },
  {
    id: 'jens-3',
    title: 'The Burpee-Off',
    location: 'park',
    once: true,
    weight: () => 10,
    when: (c) => c.f('jens2') > 0 && c.abs - c.f('jens2') >= 1,
    options: [
      {
        id: 'accept',
        driver: 'ego',
        weight: (c) => 10 + c.a.sliders.ego + c.a.sliders.recklessness * 0.5,
        run: (c) => {
          c.fx.bump('rivalry');
          c.fx.flag('jens3', c.abs);
          c.fx.energy(-15);
          const won = c.a.stats.endurance + c.rng.int(0, 30) > 45;
          if (won) {
            c.fx.mood(8);
            c.fx.slider('ego', 2);
            return {
              text: `${c.n} accepted Jens' burpee-off. ${c.He} won by one burpee, then lay on the grass for 11 minutes. Jens has demanded a rematch "in a real setting."`,
              drama: 6,
              scene: { kind: 'card', location: 'park', cast: ['jens'], pose: 'flex', emote: 'star', caption: 'Won the burpee-off by ONE. Lay on the grass for 11 minutes.' },
            };
          }
          c.fx.mood(-8);
          return {
            text: `${c.n} accepted Jens' burpee-off and lost 41 to 67. Jens filmed it. It has been "shared with the box."`,
            drama: 6,
            scene: { kind: 'card', location: 'park', cast: ['jens'], pose: 'slump', emote: 'skull', caption: 'Lost 41 to 67. It has been "shared with the box."' },
          };
        },
      },
      {
        id: 'decline',
        driver: 'discipline',
        weight: hi('discipline'),
        run: (c) => {
          c.fx.mood(-3);
          c.fx.flag('jens3', c.abs);
          return {
            text: `${c.n} declined Jens' burpee-off, explaining that burpees are "a punishment, not an exercise." Jens told everyone ${c.n} was scared. ${c.He} wasn't. (${c.He} was.)`,
            drama: 3,
          };
        },
      },
    ],
  },
  {
    id: 'jens-4',
    title: 'Jens Enters the Bench Open',
    location: 'gym',
    once: true,
    weight: () => 20,
    when: (c) => c.f('jens3') > 0 && c.week >= 5 && c.week <= 7,
    options: [
      {
        id: 'announce',
        weight: () => 1,
        run: (c) => {
          c.fx.flag('jensEntered');
          c.fx.bump('rivalry');
          return {
            text: `Jens announced an entry for the Lowlands Bench Open. "How hard can a bench be?" Jens said, to ${c.n}'s face, while doing a pistol squat.`,
            drama: 5,
            scene: { kind: 'card', location: 'gym', cast: ['jens'], emote: 'angry', caption: '"How hard can a bench be?" Jens is entering the Bench Open.' },
          };
        },
      },
    ],
  },

  // ── Food ──────────────────────────────────────────────────────────────
  {
    id: 'mealprep-chicken',
    title: 'Seven Tupperwares',
    location: 'home',
    activities: ['mealprep'],
    cooldown: 2,
    options: [
      {
        id: 'stick',
        driver: 'discipline',
        weight: hi('discipline', 10),
        run: (c) => {
          c.fx.energy(5);
          c.fx.mood(-2);
          return { text: `${c.n} prepped seven Tupperwares of chicken and rice and ate all seven. ${c.He} has become the chicken.`, drama: 2 };
        },
      },
      {
        id: 'abandon',
        driver: 'discipline',
        weight: lo('discipline', 5),
        run: (c) => {
          c.fx.money(-30);
          c.fx.bump('takeaway');
          return {
            text: `${c.n} prepped seven Tupperwares of chicken and rice. By Wednesday the chicken had become a different chicken. Takeaway it is.`,
            drama: 3,
            scene: { kind: 'card', location: 'home', emote: 'skull', caption: 'By Wednesday, the chicken had become a different chicken.' },
          };
        },
      },
    ],
  },
  {
    id: 'takeaway',
    title: 'We Miss You',
    location: 'home',
    activities: ['rest', 'social', 'technique'],
    cooldown: 1,
    when: (c) => !c.s.plan.includes('mealprep'),
    weight: () => 4,
    options: [
      {
        id: 'order',
        driver: 'discipline',
        weight: lo('discipline', 10),
        run: (c) => {
          c.fx.money(-22);
          c.fx.mood(5);
          c.fx.bump('takeaway');
          return {
            text: `The delivery app sent ${c.n} a notification: "we miss you." It knew. Burger, fries, and a protein shake "to balance it out."`,
            drama: 2,
            scene: { kind: 'card', location: 'home', emote: 'love', caption: '"We miss you," said the delivery app. It knew.' },
          };
        },
      },
      {
        id: 'cook',
        driver: 'discipline',
        weight: hi('discipline'),
        run: (c) => {
          c.fx.mood(2);
          return { text: `The delivery app said "we miss you." ${c.n} made eggs instead and said "not today" out loud to ${c.his} phone.`, drama: 1 };
        },
      },
    ],
  },
  {
    id: 'cheat-spiral',
    title: 'Cheat Weekend',
    location: 'home',
    cooldown: 3,
    when: (c) => c.a.mood < 48 && c.a.sliders.discipline < 45,
    options: [
      {
        id: 'spiral',
        driver: 'discipline',
        weight: () => 1,
        run: (c) => {
          c.fx.mood(6);
          c.fx.energy(-5);
          c.fx.money(-25);
          c.fx.bump('takeaway', 2);
          return {
            text: `Cheat day became cheat weekend became a cheat... lifestyle? ${c.n} found a pizza box in ${c.his} gym bag. ${c.He} does not remember putting it there.`,
            drama: 4,
            scene: { kind: 'card', location: 'home', pose: 'slump', emote: '?', caption: `There is a pizza box in ${c.his} gym bag. Nobody knows how.` },
          };
        },
      },
    ],
  },

  // ── Social ────────────────────────────────────────────────────────────
  {
    id: 'drinks',
    title: 'Drinks After Work',
    location: 'party',
    activities: ['social'],
    cooldown: 2,
    options: [
      {
        id: 'one-drink',
        driver: 'discipline',
        weight: hi('discipline'),
        run: (c) => {
          c.fx.energy(4);
          return { text: `${c.n} had one drink, ordered water, and left at nine to "prioritise recovery." ${c.His} colleagues now have a group chat about ${c.him}.`, drama: 1 };
        },
      },
      {
        id: 'closing',
        driver: 'sociability',
        weight: (c) => c.a.sliders.sociability + c.a.sliders.recklessness * 0.3,
        run: (c) => {
          c.fx.mood(12);
          c.fx.energy(-20);
          c.fx.money(-35);
          return {
            text: `${c.n} stayed until closing, taught the bartender to deadlift a keg, and woke up next to a kebab ${c.he} doesn't remember buying.`,
            drama: 5,
            scene: { kind: 'card', location: 'party', emote: 'music', pose: 'flex', caption: `Closing time. ${c.He} taught the bartender to deadlift a keg.` },
          };
        },
      },
    ],
  },
  {
    id: 'date',
    title: 'The Date',
    location: 'party',
    activities: ['social'],
    once: true,
    options: [
      {
        id: 'bench-talk',
        driver: 'ego',
        weight: hi('ego', 5),
        run: (c) => {
          c.fx.mood(-5);
          return {
            text: `${c.n} went on a date and talked about ${c.his} bench for 40 minutes. The date asked about ${c.his} hobbies. ${c.He} said "bench." No second date.`,
            drama: 4,
            scene: { kind: 'card', location: 'party', emote: 'sweat', caption: '"Hobbies?" "Bench." No second date.' },
          };
        },
      },
      {
        id: 'listen',
        driver: 'sociability',
        weight: hi('sociability', 5),
        run: (c) => {
          c.fx.mood(10);
          c.fx.flag('dating');
          return {
            text: `${c.n} went on a date and asked actual questions. The date runs marathons. The second date is a 15 km run. ${c.He} is terrified and in love.`,
            drama: 4,
            scene: { kind: 'card', location: 'party', emote: 'love', caption: 'The date runs marathons. Second date: a 15 km run. Terrified.' },
          };
        },
      },
    ],
  },
  {
    id: 'protein-sermon',
    title: 'Protein Timing',
    location: 'party',
    activities: ['social'],
    when: (c) => c.has('proteinEvangelist'),
    options: [
      {
        id: 'sermon',
        driver: 'proteinEvangelist',
        weight: hi('ego', 30),
        run: (c) => {
          c.fx.mood(3);
          return {
            text: `At a birthday party, ${c.n} explained the anabolic window to someone who had only asked where the toilets were.`,
            drama: 3,
            scene: { kind: 'card', location: 'party', emote: '!', caption: 'Someone asked for the toilets. Got protein timing instead.' },
          };
        },
      },
      {
        id: 'hold-back',
        driver: 'sociability',
        weight: hi('sociability', 0, 0.5),
        run: (c) => {
          c.fx.mood(4);
          return { text: `At a birthday party, ${c.n} felt the urge to explain protein timing. ${c.He} talked about the weather instead. It took everything ${c.he} had.`, drama: 2 };
        },
      },
    ],
  },
  {
    id: 'friend-advice',
    title: 'A Friend Wants to Get Fit',
    location: 'home',
    activities: ['social', 'rest'],
    options: [
      {
        id: 'pdf',
        driver: 'proteinEvangelist',
        weight: (c) => (c.has('proteinEvangelist') ? 30 : 0) + c.a.sliders.ego * 0.3,
        run: (c) => {
          c.fx.mood(2);
          return { text: `A friend asked how to "get a bit fitter." ${c.n} sent the friend a 14-page PDF and a protein brand comparison. The friend has not replied.`, drama: 2 };
        },
      },
      {
        id: 'train-together',
        driver: 'sociability',
        weight: hi('sociability', 5),
        run: (c) => {
          c.fx.mood(6);
          c.fx.energy(-5);
          return { text: `A friend asked how to get fitter, so ${c.n} took the friend to the gym and taught them three exercises. The friend is now sore and grateful.`, drama: 2 };
        },
      },
    ],
  },

  // ── Rest and cardio ───────────────────────────────────────────────────
  {
    id: 'rest-guilt',
    title: 'Rest Day',
    location: 'home',
    activities: ['rest'],
    options: [
      {
        id: 'pushups',
        driver: 'recklessness',
        weight: (c) => c.a.sliders.ego * 0.5 + c.a.sliders.recklessness * 0.5,
        run: (c) => {
          c.fx.energy(-12);
          c.fx.stat('strength', 0.4);
          return {
            text: `Rest day. ${c.n} did "just a few pushups." Then 200. Then a "light" arm session with water bottles. Rest day: failed.`,
            drama: 3,
            scene: { kind: 'card', location: 'home', pose: 'flex', emote: 'sweat', caption: 'Rest day. "Just a few pushups." It was 200.' },
          };
        },
      },
      {
        id: 'couch',
        driver: 'discipline',
        weight: hi('discipline', 10),
        run: (c) => {
          c.fx.energy(10);
          return { text: `Rest day. ${c.n} lay on the couch and let ${c.his} muscles grow. ${c.He} could feel it. (${c.He} could not.)`, drama: 1 };
        },
      },
    ],
  },
  {
    id: 'deep-sleep',
    title: 'Eleven Hours',
    location: 'home',
    activities: ['rest'],
    when: (c) => c.a.energy < 50,
    options: [
      {
        id: 'sleep',
        weight: () => 1,
        run: (c) => {
          c.fx.energy(15);
          c.fx.mood(4);
          return {
            text: `${c.n} slept for eleven hours and woke up feeling like a new man. A new, slightly stiff man.`,
            drama: 2,
            scene: { kind: 'card', location: 'home', pose: 'slump', emote: 'zzz', caption: 'Eleven hours of sleep. A new (stiff) man.' },
          };
        },
      },
    ],
  },
  {
    id: 'treadmill',
    title: 'The Treadmill Incident',
    location: 'gym',
    activities: ['cardio'],
    options: [
      {
        id: 'sprint',
        driver: 'ego',
        weight: hi('ego', 5),
        run: (c) => {
          c.fx.mood(-6);
          let extra = '';
          if (c.rng.chance(0.3)) {
            c.fx.injure(4, 'ankle');
            extra = ` ${c.His} ankle would like a word.`;
          }
          return {
            text: `${c.n} set the treadmill to 18 km/h because someone was on the next one. ${c.He} lasted 40 seconds and left the gym via the back of the treadmill.${extra}`,
            drama: 5,
            scene: { kind: 'card', location: 'gym', pose: 'run', emote: 'skull', caption: '18 km/h. 40 seconds. Exited via the back of the treadmill.' },
          };
        },
      },
      {
        id: 'incline',
        driver: 'discipline',
        weight: hi('discipline', 5),
        run: (c) => {
          c.fx.stat('endurance', 0.6);
          return { text: `${c.n} walked on a 12% incline for 30 minutes, which ${c.he} will tell you about.`, drama: 1 };
        },
      },
    ],
  },
  {
    id: 'bank-app',
    title: 'The Bank App Says Hey',
    location: 'home',
    cooldown: 2,
    when: (c) => c.a.money < 60,
    weight: () => 4,
    options: [
      {
        id: 'cancel',
        driver: 'discipline',
        weight: hi('discipline', 10),
        run: (c) => {
          c.fx.money(40);
          return { text: `The bank app sent ${c.n} a message that just said "hey." ${c.He} cancelled two gym memberships ${c.he} forgot ${c.he} had.`, drama: 2 };
        },
      },
      {
        id: 'ignore',
        driver: 'recklessness',
        weight: hi('recklessness', 5),
        run: (c) => {
          c.fx.mood(-5);
          return {
            text: `The bank app sent ${c.n} a message that just said "hey." ${c.He} put ${c.his} phone face down and ordered more protein.`,
            drama: 3,
            scene: { kind: 'card', location: 'home', emote: 'money', caption: `The bank app said "hey." ${c.He} ordered more protein.` },
          };
        },
      },
    ],
  },
];

export const estimateMax = (c: Ctx) => round25(trueMax(c.a));
