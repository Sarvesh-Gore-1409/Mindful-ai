import { emptyState, type State } from './activity.js';

const key = 'mindfulstep-extension';
export async function readState(): Promise<State> {
  return (await chrome.storage.local.get(key))[key] as State | undefined ?? emptyState();
}
export async function writeState(state: State) {
  await chrome.storage.local.set({ [key]: state });
}
export async function prepareStorage() {
  await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  const { mindfulstepRun } = await chrome.storage.session.get('mindfulstepRun');
  if (typeof mindfulstepRun === 'string') return mindfulstepRun;
  const run = crypto.randomUUID();
  await chrome.storage.session.set({ mindfulstepRun: run });
  return run;
}
