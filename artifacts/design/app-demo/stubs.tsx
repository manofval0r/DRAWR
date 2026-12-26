/* Native modules the demo does not need. */
const nothing = async () => {};
export const useRouter = () => ({ push: (h: unknown) => (globalThis as any).demoGo?.(h), replace: (h: unknown) => (globalThis as any).demoGo?.(h), back: () => (globalThis as any).demoGo?.('/'), canGoBack: () => true });
export const selectionAsync = nothing, impactAsync = nothing, notificationAsync = nothing, performAndroidHapticsAsync = nothing;
export const ImpactFeedbackStyle = { Light: 'light', Medium: 'medium', Heavy: 'heavy', Rigid: 'rigid', Soft: 'soft' }, NotificationFeedbackType = { Success: 'success', Warning: 'warning', Error: 'error' };
export const createAudioPlayer = () => ({ play() {}, seekTo() {}, remove() {}, volume: 1 }), setAudioModeAsync = nothing;
export const getAssetByID = () => null, registerAsset = () => 0;
const mem = new Map<string, string>();
export default { getItem: async (k: string) => mem.get(k) ?? null, setItem: async (k: string, v: string) => void mem.set(k, v), removeItem: async (k: string) => void mem.delete(k), expoConfig: {} };
