// UI review round 2 (P1): the "Zuletzt" line in plain German; unknown reasons stay as they are
import { describe, expect, it } from 'vitest';
import { explainDecision, explainLast } from '../../src/ui/explain';

describe('decision reasons in plain German', () => {
  it.each([
    [
      'sim route catch→trainer→battle→battle→boss: survive + beat Pryce 100 %, team Ø Lv 77, then Clair ~0 %',
      'Weg Fang → Trainer → Kampf … · Sieg gegen Pryce 100 %',
    ],
    ['route battle→boss [xp need 1.8] (value 8.3, team HP 100%)', 'Weg Kampf → Boss'],
    ['sim: Crobat → boss 100 %, next boss 85 %', 'Fängt Crobat, Sieg gegen den Boss 100 %'],
    ['FIGHT! (simulated win chance 33 %, 33 % of the chain on average)', 'Kampf gestartet, Siegchance 33 %'],
    ['boss sim: 33 % → 53 % with order Crobat → Mantine', 'Reihenfolge Crobat → Mantine: 33 % → 53 %'],
    ['equip: scope_lens → Xatu (carry, +5.0 over nothing)', 'Gibt scope lens an Xatu'],
    ['take expert-belt (value 7.5)', 'Nimmt expert belt'],
    ['use rare_candy now', 'Benutzt rare candy'],
    ['PC starter #129 → #130 Gyarados (carry 95, BST 540, shiny)', 'Starter Gyarados'],
    ['Gabite (62.7) leads instead of Vigoroth (39.8)', 'Gabite kämpft vorn statt Vigoroth'],
    [
      'sleigh: pack the box for a bigger one (boss 100 % without the box, 100 % with it, D-084)',
      'Hebt die Box für eine größere auf',
    ],
    ['game menu mega-stones-modal open – the player uses it, the bot waits', 'Spielmenü offen, der Bot wartet'],
    ['swap: member 2 (Lv 19) leaves (sim 1 carry 95, 2 70, D-094)', 'Platz 2 (Lv 19) geht für den Neuzugang'],
    [
      'swap: member 2 (Lv 17) leaves – the carry, the others sink the run (sim 1 0, 2 carry 75, D-096)',
      'Der Carry (Platz 2) geht, sonst wäre der Run verloren',
    ],
  ])('%s', (why, de) => expect(explainDecision(why)).toBe(de));

  it('an unknown reason is shown as it is, never guessed', () => {
    expect(explainDecision('something new (x 3)')).toBe('something new (x 3)');
  });

  it('the bar line drops the kind of the decision first', () => {
    expect(explainLast('click: take the shiny (2 trait points)')).toBe('Nimmt das Shiny');
    expect(explainLast('wait: battle running')).toBe('Kampf läuft');
    expect(explainLast('stop: game over')).toBe('Run verloren');
  });
});

describe('game menu countdown (D-082, UI review round 2)', () => {
  it('says when the bot closes a menu nobody uses', () => {
    expect(
      explainDecision(
        'game menu mega-stones-modal open – the player uses it, the bot waits (closes in 25 s without input)',
      ),
    ).toBe('Wartet auf dich · Menü schließt in 25 s');
  });
  it('nothing decided yet reads "noch nichts", not "-" (UI review round 3)', () => {
    expect(explainLast('-')).toBe('noch nichts');
    expect(explainLast('')).toBe('noch nichts');
  });
});
