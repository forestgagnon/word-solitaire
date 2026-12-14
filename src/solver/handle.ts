import { generateToughDeal, generateWinnableDeal } from './generate';
import { hint } from './hint';
import type { SolverRequest, SolverResponse } from './protocol';
import { solve } from './solver';

/** Runs one request; shared by the worker and the direct (no Worker) client. */
export function handleRequest(req: SolverRequest): SolverResponse {
  try {
    switch (req.type) {
      case 'solve':
        return { id: req.id, ok: true, result: solve(req.payload.state, req.payload.opts) };
      case 'hint':
        return { id: req.id, ok: true, result: hint(req.payload.state, req.payload.opts) };
      case 'generate': {
        const { pack, config, baseSeed, opts } = req.payload;
        return { id: req.id, ok: true, result: generateWinnableDeal(pack, config, baseSeed, opts) };
      }
      case 'tough': {
        const { pack, config, seed, opts } = req.payload;
        return { id: req.id, ok: true, result: generateToughDeal(pack, config, seed, opts) };
      }
    }
  } catch (e) {
    return { id: req.id, ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
