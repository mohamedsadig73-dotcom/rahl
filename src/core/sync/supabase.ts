import type { Remote } from './engine';

/** Project «rahl». The anon key is public by design: every row is protected by RLS (owner only). */
export const SUPABASE = {
  url: 'https://frwkdyqjkjorvytszmjf.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZyd2tkeXFqa2pvcnZ5dHN6bWpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMDY2NTUsImV4cCI6MjExMjg4MjY1NX0.1gUJQWJSx-mJsJ-WfaAX8MOKBdWGiSDtW-JQPYebLk8',
};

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
