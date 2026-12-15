/**
 * Build environment. `npm run build` → production (names unchanged since v1.0).
 * `npm run build:staging` → RAHAL STAGING: every name that browsers share per origin is different, so the staging
 * app (…github.io/rahl-staging/) can never read, write or delete the live app's (…github.io/rahl/) data or caches.
 */
export type Stage = 'production' | 'staging';
export const STAGE: Stage = import.meta.env.VITE_STAGE === 'staging' ? 'staging' : 'production';

const PROD = {
  label: 'رَحْل',
  storageKey: 'rahl.v1',
  /** the app's former name; kept in sync during the transition so a rollback to legacy-v1 sees current data */
  legacyKey: 'noor.v1' as string | undefined,
  audioCache: 'noor-audio-v1',
  appUrl: 'https://mohamedsadig73-dotcom.github.io/rahl/',
  supabase: {
    url: 'https://frwkdyqjkjorvytszmjf.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZyd2tkeXFqa2pvcnZ5dHN6bWpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMDY2NTUsImV4cCI6MjExMjg4MjY1NX0.1gUJQWJSx-mJsJ-WfaAX8MOKBdWGiSDtW-JQPYebLk8',
  },
};
const STAGING: typeof PROD = {
  label: 'رَحْل — تجريبي',
  storageKey: 'rahlstg.v1',
  legacyKey: undefined,
  audioCache: 'rahlstg-audio-v1',
  appUrl: 'https://mohamedsadig73-dotcom.github.io/rahl-staging/',
  supabase: { // separate project «rahl-staging»: test data only. Public anon key; access enforced by RLS.
    url: 'https://wmuzedxusngkyzwnjmnl.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndtdXplZHh1c25na3l6d25qbW5sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMTkwNDcsImV4cCI6MjExMjg5NTA0N30.zWcoxAxg85fJCmd63Tr6ryaUWErwvUxmGaRIWIo1Vqo',
  },
};
export const ENV = STAGE === 'staging' ? STAGING : PROD;
declare const __APP_BUILD__: { version: string; commit: string; time: string };
export const BUILD = typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : { version: 'dev', commit: 'dev', time: '' };
