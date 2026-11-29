/**
 * Mega stones of Pokelike v3.9 (MEGA_STONES, read live from the game on 2026-11-29) – for labels and tests. The bot
 * takes the real state from the game (bridge `megaProgress`, D-063); this table only names the stones.
 * A stone belongs to the player once its evolution line was MVP (most damage) in `tier` won challenge runs
 * (megaLineMvpCount + megaTokenMvp >= tier). The Mega Bracelet comes from tower stage 6, ORAS stones need stage 7.
 */
export interface MegaStoneInfo {
  id: string;
  /** dex id of the species that mega-evolves */
  species: number;
  tier: 1 | 5 | 10 | 50;
  /** ORAS stone: needs tower stage 7 */
  oras?: boolean;
  /** German name of the Pokémon (overlay, settings) */
  name: string;
}

export const MEGA_STONES: readonly MegaStoneInfo[] = [
  { id: 'venusaurite', species: 3, tier: 1, name: 'Bisaflor' },
  { id: 'blastoisinite', species: 9, tier: 1, name: 'Turtok' },
  { id: 'charizardite-y', species: 6, tier: 1, name: 'Glurak Y' },
  { id: 'kangaskhanite', species: 115, tier: 1, name: 'Kangama' },
  { id: 'ampharosite', species: 181, tier: 1, name: 'Ampharos' },
  { id: 'houndoominite', species: 229, tier: 1, name: 'Hundemon' },
  { id: 'blazikenite', species: 257, tier: 1, name: 'Lohgock' },
  { id: 'mawilite', species: 303, tier: 1, name: 'Flunkifer' },
  { id: 'aggronite', species: 306, tier: 1, name: 'Stolloss' },
  { id: 'medichamite', species: 308, tier: 1, name: 'Meditalis' },
  { id: 'manectite', species: 310, tier: 1, name: 'Voltenso' },
  { id: 'banettite', species: 354, tier: 1, name: 'Banette' },
  { id: 'abomasite', species: 460, tier: 1, name: 'Rexblisar' },
  { id: 'sceptilite', species: 254, tier: 1, oras: true, name: 'Gewaldro' },
  { id: 'swampertite', species: 260, tier: 1, oras: true, name: 'Sumpex' },
  { id: 'beedrillite', species: 15, tier: 1, oras: true, name: 'Bibor' },
  { id: 'pidgeotite', species: 18, tier: 1, oras: true, name: 'Tauboss' },
  { id: 'audinite', species: 531, tier: 1, oras: true, name: 'Ohrdoch' },
  { id: 'sablenite', species: 302, tier: 1, oras: true, name: 'Zobiris' },
  { id: 'glalitite', species: 362, tier: 1, oras: true, name: 'Firnontor' },
  { id: 'cameruptite', species: 323, tier: 1, oras: true, name: 'Camerupt' },
  { id: 'sharpedonite', species: 319, tier: 1, oras: true, name: 'Tohaido' },
  { id: 'lopunnite', species: 428, tier: 1, oras: true, name: 'Schlapor' },
  { id: 'altarianite', species: 334, tier: 1, oras: true, name: 'Altaria' },
  { id: 'pinsirite', species: 127, tier: 5, name: 'Pinsir' },
  { id: 'heracronite', species: 214, tier: 5, name: 'Skaraborn' },
  { id: 'lucarionite', species: 448, tier: 5, name: 'Lucario' },
  { id: 'gardevoirite', species: 282, tier: 5, name: 'Guardevoir' },
  { id: 'tyranitarite', species: 248, tier: 5, name: 'Despotar' },
  { id: 'slowbronite', species: 80, tier: 5, oras: true, name: 'Lahmus' },
  { id: 'steelixite', species: 208, tier: 5, oras: true, name: 'Stahlos' },
  { id: 'galladite', species: 475, tier: 5, oras: true, name: 'Galagladi' },
  { id: 'absolite', species: 359, tier: 10, name: 'Absol' },
  { id: 'garchompite', species: 445, tier: 10, name: 'Knakrack' },
  { id: 'scizorite', species: 212, tier: 10, name: 'Scherox' },
  { id: 'gyaradosite', species: 130, tier: 10, name: 'Garados' },
  { id: 'gengarite', species: 94, tier: 10, name: 'Gengar' },
  { id: 'alakazite', species: 65, tier: 10, name: 'Simsala' },
  { id: 'aerodactylite', species: 142, tier: 10, name: 'Aerodactyl' },
  { id: 'salamencite', species: 373, tier: 10, oras: true, name: 'Brutalanda' },
  { id: 'metagrossite', species: 376, tier: 10, oras: true, name: 'Metagross' },
  { id: 'mewtwonite-y', species: 150, tier: 50, name: 'Mewtu Y' },
  { id: 'latiasite', species: 380, tier: 50, name: 'Latias' },
  { id: 'latiosite', species: 381, tier: 50, name: 'Latios' },
  { id: 'diancite', species: 719, tier: 50, oras: true, name: 'Diancie' },
  { id: 'meteorite', species: 384, tier: 50, oras: true, name: 'Rayquaza' },
  { id: 'blue-orb', species: 382, tier: 50, oras: true, name: 'Kyogre' },
  { id: 'red-orb', species: 383, tier: 50, oras: true, name: 'Groudon' },
];

export const MEGA_STONE_NAME: Readonly<Record<string, string>> = Object.fromEntries(
  MEGA_STONES.map((s) => [s.id, s.name]),
);
