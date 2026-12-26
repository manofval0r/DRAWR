/** The player's own reduced-motion switch. The device setting is read separately and either one is enough. */
let reduce = false;
const subs = new Set<() => void>();
export const isReduceMotion = () => reduce;
export function setReduceMotion(next: boolean): void { reduce = next; subs.forEach((f) => f()); }
export function subscribeReduceMotion(fn: () => void): () => void { subs.add(fn); return () => void subs.delete(fn); }
