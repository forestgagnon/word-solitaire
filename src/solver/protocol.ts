import type { DealConfig, GameState, Pack } from '../game';
import type { GenerateOptions, ToughOptions, WinnableDeal } from './generate';
import type { HintOptions, HintResult } from './hint';
import type { SolveOptions, SolveResult } from './solver';

export type SolverRequest =
  | { id: number; type: 'solve'; payload: { state: GameState; opts?: SolveOptions } }
  | { id: number; type: 'hint'; payload: { state: GameState; opts?: HintOptions } }
  | {
      id: number;
      type: 'generate';
      payload: { pack: Pack; config: DealConfig; baseSeed: string; opts?: GenerateOptions };
    }
  | {
      id: number;
      type: 'tough';
      payload: { pack: Pack; config: DealConfig; seed: string; opts: ToughOptions };
    };

export type SolverResultMap = {
  solve: SolveResult;
  hint: HintResult;
  generate: WinnableDeal;
  tough: WinnableDeal;
};

export type SolverResponse =
  | { id: number; ok: true; result: SolveResult | HintResult | WinnableDeal }
  | { id: number; ok: false; error: string };
