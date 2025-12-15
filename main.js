import { optionsFactory } from './config/options.factory.js';

import smoke from './modes/smoke.js';
import chainMinimal from './modes/chain.minimal.js';
import chainEnumerate from './modes/chain.enumerate.js';
import chainE2E from './modes/chain.e2e.js';
import loadMode from './modes/load.js';

import { handleSummary as summaryMinimal } from './summaries/summary.chain.minimal.js';
import { handleSummary as summaryEnumerate } from './summaries/summary.chain.enumerate.js';
import { handleSummary as summaryE2E } from './summaries/summary.chain.e2e.js';
import { handleSummary as summaryLoad } from './summaries/summary.load.js';

const MODE = __ENV.MODE || 'SMOKE';

export const options = optionsFactory(MODE);

export default function main() {
  switch (MODE) {
    case 'SMOKE': return smoke();
    case 'CHAIN_MIN': return chainMinimal();
    case 'ENUM_FARE': return chainEnumerate();
    case 'E2E': return chainE2E();
    case 'LOAD': return loadMode();
    default:
      throw new Error(`Unknown MODE: ${MODE}`);
  }
}

export function handleSummary(data) {
  switch (MODE) {
    case 'SMOKE':
    case 'CHAIN_MIN':
      return summaryMinimal(data, MODE);
    case 'ENUM_FARE':
      return summaryEnumerate(data, MODE);
    case 'E2E':
      return summaryE2E(data, MODE);
    case 'LOAD':
      return summaryLoad(data, MODE);
    default:
      return { stdout: JSON.stringify({ note: 'no summary handler' }) };
  }
}
