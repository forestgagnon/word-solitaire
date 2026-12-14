import type { DealConfig, GameState, Pack } from '../game';
import { handleRequest } from './handle';
import type { GenerateOptions, ToughOptions, WinnableDeal } from './generate';
import type { HintOptions, HintResult } from './hint';
import type { SolverRequest, SolverResponse } from './protocol';
import type { SolveOptions, SolveResult } from './solver';

export interface SolverClient {
  solve(state: GameState, opts?: SolveOptions): Promise<SolveResult>;
  hint(state: GameState, opts?: HintOptions): Promise<HintResult>;
  generate(pack: Pack, config: DealConfig, baseSeed: string, opts?: GenerateOptions): Promise<WinnableDeal>;
  tough(pack: Pack, config: DealConfig, seed: string, opts: ToughOptions): Promise<WinnableDeal>;
  dispose(): void;
}

export interface SolverClientOptions {
  timeoutMs?: number; // default 10 s
}

type Distribute<T> = T extends { id: number } ? Omit<T, 'id'> : never;

export function createSolverClient(options: SolverClientOptions = {}): SolverClient {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const useWorker = typeof Worker !== 'undefined';
  let worker: Worker | null = null;
  let nextId = 1;
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

  const failAll = (error: Error) => {
    for (const p of pending.values()) p.reject(error);
    pending.clear();
  };

  const getWorker = (): Worker => {
    if (worker) return worker;
    const w = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<SolverResponse>) => {
      const res = e.data;
      const p = pending.get(res.id);
      if (!p) return;
      pending.delete(res.id);
      if (res.ok) p.resolve(res.result);
      else p.reject(new Error(res.error));
    };
    w.onerror = (e) => {
      failAll(new Error(e.message || 'Solver worker failed'));
      w.terminate();
      worker = null;
    };
    worker = w;
    return w;
  };

  const request = <T>(body: Distribute<SolverRequest>): Promise<T> => {
    const id = nextId++;
    const req = { ...body, id } as SolverRequest;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        // A stuck search cannot be interrupted: drop the worker so the next call starts fresh.
        if (worker) {
          worker.terminate();
          worker = null;
          failAll(new Error('Solver worker restarted after a timeout'));
        }
        reject(new Error(`Solver request timed out after ${timeoutMs} ms`));
      }, timeoutMs);
      const settle = {
        resolve: (v: unknown) => {
          clearTimeout(timer);
          resolve(v as T);
        },
        reject: (e: Error) => {
          clearTimeout(timer);
          reject(e);
        },
      };
      pending.set(id, settle);
      if (useWorker) {
        getWorker().postMessage(req);
      } else {
        // Direct mode: still asynchronous, so callers see the same behaviour.
        void Promise.resolve().then(() => {
          const res = handleRequest(req);
          pending.delete(id);
          if (res.ok) settle.resolve(res.result);
          else settle.reject(new Error(res.error));
        });
      }
    });
  };

  return {
    solve: (state, opts) => request<SolveResult>({ type: 'solve', payload: { state, opts } }),
    hint: (state, opts) => request<HintResult>({ type: 'hint', payload: { state, opts } }),
    generate: (pack, config, baseSeed, opts) =>
      request<WinnableDeal>({ type: 'generate', payload: { pack, config, baseSeed, opts } }),
    tough: (pack, config, seed, opts) =>
      request<WinnableDeal>({ type: 'tough', payload: { pack, config, seed, opts } }),
    dispose: () => {
      worker?.terminate();
      worker = null;
      failAll(new Error('Solver client disposed'));
    },
  };
}
