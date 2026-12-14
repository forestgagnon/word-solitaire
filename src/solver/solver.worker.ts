import { handleRequest } from './handle';
import type { SolverRequest, SolverResponse } from './protocol';

interface WorkerScope {
  onmessage: ((e: { data: SolverRequest }) => void) | null;
  postMessage(message: SolverResponse): void;
}

const scope = globalThis as unknown as WorkerScope;
scope.onmessage = (e) => {
  scope.postMessage(handleRequest(e.data));
};
