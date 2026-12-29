/**
 * UI review round 2 (P1): the overlay showed the bot's reasons in developer English ("route battle→boss [xp need
 * 1.8] …"). This turns the common reasons into one short German sentence; the raw reason stays one tap away and
 * in the log. Unknown reasons are shown as they are – never guessed.
 */
const NODE: Record<string, string> = {
  battle: 'Kampf',
  trainer: 'Trainer',
  catch: 'Fang',
  item: 'Item',
  pokecenter: 'Pokécenter',
  boss: 'Boss',
  shop: 'Laden',
  mart: 'Laden',
  question: '?',
  legendary: 'Legendäres',
  trade: 'Tausch',
  'move-tutor': 'Attacken-Lehrer',
  gift: 'Geschenk',
};
const node = (n: string) => NODE[n] ?? n;
const item = (s: string) => s.replace(/[_-]/g, ' ');

const RULES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [
    /^sim route (\S+?): survive \+ beat (\S+) (\d+) %/,
    (m) => `Weg ${m[1]!.split('→').slice(0, 3).map(node).join(' → ')} … · Sieg gegen ${m[2]} ${m[3]} %`,
  ],
  [/^route (\S+)/, (m) => `Weg ${m[1]!.split('→').slice(0, 3).map(node).join(' → ')}`],
  [/^sim: (\S+) → boss (\d+) %/, (m) => `Fängt ${m[1]}, Sieg gegen den Boss ${m[2]} %`],
  [/^FIGHT! \(simulated win chance (\d+) %/, (m) => `Kampf gestartet, Siegchance ${m[1]} %`],
  [/^FIGHT!/, () => 'Kampf gestartet'],
  [/^boss sim: (\d+) % → (\d+) % with order (.+)$/, (m) => `Reihenfolge ${m[3]}: ${m[1]} % → ${m[2]} %`],
  [/^equip: (\S+) → (\S+)/, (m) => `Gibt ${item(m[1]!)} an ${m[2]}`],
  [/^equip (\S+) from the bag/, (m) => `Rüstet ${item(m[1]!)} aus der Tasche aus`],
  [/^use (\S+) now/, (m) => `Benutzt ${item(m[1]!)}`],
  [/^take the shiny/, () => 'Nimmt das Shiny'],
  [/^take ([a-z][a-z-]+) \(value/, (m) => `Nimmt ${item(m[1]!)}`],
  [/^move.tutor: (\S+) is the carry/, (m) => `Attacken-Lehrer für ${m[1]}`],
  [/^move.tutor: nobody can use it/, () => 'Attacken-Lehrer: niemand kann es nutzen'],
  [/^replace relic for (\S+)/, (m) => `Tauscht ein Relikt gegen ${m[1]}`],
  [/^relic for (\S+)/, (m) => `Relikt für ${m[1]}`],
  [/^new relic is not better/, () => 'Kein besseres Relikt, überspringt'],
  [/^PC starter #\d+ → #\d+ (\S+)/, (m) => `Starter ${m[1]}`],
  [/^swap sim: release (\S+) for (\S+)/, (m) => `Tauscht ${m[1]} gegen ${m[2]}`],
  [/^release weakest (\S+)/, (m) => `Lässt ${m[1]} frei`],
  [/^team has room: add (\S+)/, (m) => `Nimmt ${m[1]} ins Team`],
  [/^no laggard worth trading/, () => 'Kein Tausch lohnt sich'],
  [/^mega lead: (\S+) leads/, (m) => `${m[1]} kämpft vorn fürs Mega-Ziel`],
  [/^(\S+) \([\d.-]+\) leads instead of (\S+)/, (m) => `${m[1]} kämpft vorn statt ${m[2]}`],
  [/^sleigh: pack the box/, () => 'Hebt die Box für eine größere auf'],
  [/^sleigh: open the box/, () => 'Öffnet die Box'],
  [/^sleigh: skip the animation/, () => 'Überspringt die Animation'],
  [/^sleigh: take the visitor's gift/, () => 'Nimmt das Geschenk des Besuchers'],
  [/^gift (\S+) \(sim/, (m) => `Geschenk: ${m[1]}`],
  // D-094: "Raus mit dem Alten" – the member of slot n leaves for the newcomer
  [/^swap: the only member leaves/, () => 'Das letzte Mitglied muss gehen'],
  [
    /^swap: member (\d+) \(Lv (\d+)\) leaves – the carry/,
    (m) => `Der Carry (Platz ${m[1]}) geht, sonst wäre der Run verloren`,
  ],
  [/^swap: member (\d+) \(Lv (\d+)\) leaves/, (m) => `Platz ${m[1]} (Lv ${m[2]}) geht für den Neuzugang`],
  [/^weekly stage (\S+)/, (m) => `Wochen-Teilstufe ${m[1]}`],
  [/^game menu \S+ open.*closes in (\d+) s/, (m) => `Wartet auf dich · Menü schließt in ${m[1]} s`],
  [/^game menu \S+ open/, () => 'Spielmenü offen, der Bot wartet'],
  [/^battle finished/, () => 'Kampf vorbei, weiter'],
  [/^battle running/, () => 'Kampf läuft'],
  [/^game over/, () => 'Run verloren'],
  [/^challenge level cleared/, () => 'Stufe geschafft'],
  [/^back to menu for the next run/, () => 'Zurück ins Menü für den nächsten Run'],
  [/^open challenges/, () => 'Öffnet die Challenges'],
  [/^start arena challenge/, () => 'Startet die Arena-Challenge'],
  [/^start weekly challenge/, () => 'Startet die Wochen-Challenge'],
  [/^start daily challenge/, () => 'Startet die Tages-Challenge'],
  [/^play$/, () => 'Spielen'],
];

/** one short German sentence for a decision reason (`Decision.why`); the reason itself when no rule knows it */
export function explainDecision(why: string): string {
  for (const [re, say] of RULES) {
    const m = why.match(re);
    if (m) return say(m);
  }
  return why;
}

/** the overlay's "Zuletzt" line: `view.lastDecision` is "<kind>: <why>" (bot.ts) */
export function explainLast(lastDecision: string): string {
  // nothing decided yet (the bot's placeholder is "-"): say so in words (UI review round 3)
  if (!lastDecision.trim() || lastDecision.trim() === '-') return 'noch nichts';
  return explainDecision(lastDecision.replace(/^(click|swapTeam|reorder|openBag|wait|pause|stop): /, ''));
}
