import { mergeState } from './merge';
import { forUpload, keepDeviceOnly } from './device-only';

/** Server row access. Supabase: table rahl_state + RPC rahl_push (compare-and-swap on rev). */
export interface Remote {
  read(): Promise<{ data: Record<string, any> | null; rev: number } | null>;
  /** writes only if the server rev still equals base (null = no row yet); returns the new rev, or null on conflict */
  push(data: Record<string, any>, base: number | null): Promise<number | null>;
}

export class SyncConflictError extends Error { constructor() { super('conflict'); this.name = 'SyncConflictError'; } }

/**
 * One sync round: read → merge → compare-and-swap write, retried when another device wrote in between.
 * Returns the merged state the caller should adopt. Remote data is sanitized before merging; its change stamps are kept.
 * Device-only fields (the prayer place and coordinates) are never uploaded and never taken from the server.
 */
export async function syncOnce(
  local: Record<string, any>,
  remote: Remote,
  sanitize: (x: unknown) => Record<string, any>,
  maxAttempts = 4,
): Promise<Record<string, any>> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const row = await remote.read();
    const merged = keepDeviceOnly(row?.data ? mergeState(local, Object.assign(sanitize(row.data), { ct: row.data.ct || {} })) : local, local);
    const rev = await remote.push(forUpload(merged), row ? row.rev : null);
    if (rev !== null) return merged;
  }
  throw new SyncConflictError();
}
