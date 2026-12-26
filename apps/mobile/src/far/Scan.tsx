/** Browsers do not scan in the page: the phone's own camera app opens our link directly. The app's version is Scan.native.tsx. */
export const canScan = false;
export function Scan(_: { onCode: (code: string) => void; onType: () => void; onClose: () => void }): null { return null; }
