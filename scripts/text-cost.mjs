// Offline estimate from reported API token counts. No API calls, no billing.
import { pathToFileURL } from 'node:url';
// Standard USD per million tokens, checked 2026-12-27:
// https://developers.openai.com/api/docs/models/gpt-5.4-mini
const STANDARD_RATES_THOUSANDTHS = Object.freeze({ input: 750n, cached: 75n, output: 4500n });
const SUPPORTED = new Set(['gpt-5.4-mini', 'gpt-5.4-mini-2026-03-17']);
function tokens(n, label) {
  if (!Number.isSafeInteger(n) || n < 0) throw new TypeError(`Invalid ${label}`);
  return BigInt(n);
}
export function estimateTextMicros({ model, inputTokens, outputTokens, cachedInputTokens = 0 }) {
  if (!SUPPORTED.has(model)) throw new RangeError('No verified rate for this model');
  const i = tokens(inputTokens, 'input tokens');
  const o = tokens(outputTokens, 'output tokens');
  const c = tokens(cachedInputTokens, 'cached input tokens');
  if(c > i) throw new RangeError('Cached tokens exceed input');
  // A missing cached count is conservatively treated as full-price input.
  // Include all reported output tokens, including any billed reasoning tokens.
  const r = STANDARD_RATES_THOUSANDTHS;
  const micros = ((i - c) * r.input + c * r.cached + o * r.output + 999n) / 1000n;
  if (micros > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Cost exceeds safe integer range');
  return Number(micros);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 5 && process.argv.length !== 6) throw new Error('Usage: node scripts/text-cost.mjs MODEL INPUT_TOKENS OUTPUT_TOKENS [CACHED_INPUT_TOKENS]');
    const [model,input,output,cached] = process.argv.slice(2);
    const parse = s => { if (!/^\d+$/.test(s)) throw new TypeError('Token counts must be nonnegative integers'); return Number(s); };
    const costMicros = estimateTextMicros({model,inputTokens:parse(input),outputTokens:parse(output),cachedInputTokens:cached===undefined?0:parse(cached)});
    console.log(JSON.stringify({model,estimatedCostMicros:costMicros,estimatedUSD:costMicros / 1e6,kind:'standard_rate_estimate_not_invoice'}));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
