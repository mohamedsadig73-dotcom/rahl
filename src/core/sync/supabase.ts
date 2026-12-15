import type { Remote } from './engine';

import { ENV } from '../../app/env';
/** Supabase project of this build (production «rahl» or staging «rahl-staging»); public anon key, access enforced by RLS. */
export const SUPABASE = ENV.supabase;

/** Minimal surface of the supabase-js client used here. */
export interface SbClient {
  from(t: string): { select(c: string): { eq(c: string, v: string): { maybeSingle(): PromiseLike<{ data: any; error: any }> } } };
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: any; error: any }>;
}

export function supabaseRemote(sbc: SbClient, userId: string): Remote {
  return {
    async read() {
      const { data, error } = await sbc.from('rahl_state').select('data,rev').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
    async push(data, base) {
      const { data: rev, error } = await sbc.rpc('rahl_push', { p_data: data, p_base: base });
      if (error) throw error;
      return rev;
    },
  };
}
