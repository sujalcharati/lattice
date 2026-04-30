// Persists the server-issued userId across reloads/reconnects.
// We store nothing else — name and color come from the server's WELCOME.

const KEY = 'lattice.userId';

export function loadResumeUserId(): string | null {
  try { return localStorage.getItem(KEY); }
  catch { return null; }
}

export function saveUserId(id: string): void {
  try { localStorage.setItem(KEY, id); }
  catch { /* private mode etc. — not critical */ }
}
