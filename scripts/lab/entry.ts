/**
 * League lab (D-062): the bot's own simulator, bundled for a throwaway page of the real game. The lab restores a
 * league-entry copy of `state` there and asks what-if questions (scripts/league-lab.mjs). Never runs in the bot.
 */
import { simulateBoss } from '../../src/core/bridge/simulator';

(window as unknown as { PKLAB: unknown }).PKLAB = { simulateBoss };
