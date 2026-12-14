import { createSolverClient, type SolverClient } from '../solver/client';

let client: SolverClient | null = null;

/** One solver client for the whole app, created on first use. */
export function getSolver(): SolverClient {
  client ??= createSolverClient();
  return client;
}
