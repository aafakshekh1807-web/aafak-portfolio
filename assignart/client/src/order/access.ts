/** The signed token that opens one order. Kept for this tab only. */
const KEY = 'assignart-access';
export interface Access { ref: string; token: string }
export function getAccess(): Access | null { try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { return null; } }
export function setAccess(a: Access | null) { try { if (a) sessionStorage.setItem(KEY, JSON.stringify(a)); else sessionStorage.removeItem(KEY); } catch { /* private mode */ } }
export const bearer = (a: Access) => ({ Authorization: `Bearer ${a.token}` });
