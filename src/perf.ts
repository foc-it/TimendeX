import type { AndroidNativeBridgeApi, DeviceProfile, PerfTier } from './types.ts';

declare global {
  interface Window {
    AndroidBridge?: AndroidNativeBridgeApi;
    __timendexHandleBack?: () => void;
    __timendexPerfTier?: PerfTier;
  }
}

let cachedProfile: DeviceProfile | null = null;
const registeredCaches = new Set<TTLCache<unknown>>();

export class TTLCache<V> {
  private readonly store = new Map<string, { value: V; expiresAt: number }>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(maxEntries = 48, defaultTtlMs = 20_000) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
    registeredCaches.add(this as TTLCache<unknown>);
  }

  get(key: string): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh recency for LRU behavior
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, ttlMs = this.defaultTtlMs): void {
    if (this.store.has(key)) this.store.delete(key);
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  invalidate(keyPrefix?: string): void {
    if (!keyPrefix) {
      this.store.clear();
      return;
    }
    for (const key of this.store.keys()) {
      if (key.startsWith(keyPrefix)) this.store.delete(key);
    }
  }
}

export function clearAllRuntimeCaches(): void {
  registeredCaches.forEach((cache) => cache.invalidate());
}

export function classifyWebHardware(params: {
  deviceMemoryGb?: number;
  cpuCores?: number;
  saveData?: boolean;
}): PerfTier {
  const mem = params.deviceMemoryGb;
  const cores = params.cpuCores;
  if (params.saveData || (typeof mem === 'number' && mem > 0 && mem <= 4) || (typeof cores === 'number' && cores > 0 && cores <= 4)) {
    return 'low';
  }
  if (typeof mem === 'number' && mem >= 8 && typeof cores === 'number' && cores >= 8) {
    return 'high';
  }
  return 'standard';
}

export function detectDeviceProfile(): DeviceProfile {
  if (cachedProfile) return cachedProfile;

  if (typeof window !== 'undefined' && window.AndroidBridge?.getDeviceProfile) {
    try {
      const parsed = JSON.parse(window.AndroidBridge.getDeviceProfile()) as Partial<DeviceProfile>;
      if (parsed && parsed.tier) {
        cachedProfile = {
          tier: parsed.tier,
          totalRamMb: Number(parsed.totalRamMb || 0),
          availRamMb: Number(parsed.availRamMb || 0),
          isLowRamDevice: Boolean(parsed.isLowRamDevice),
          cpuCores: Number(parsed.cpuCores || 4),
          sdkInt: Number(parsed.sdkInt || 0),
          recommendedDprCap: Number(parsed.recommendedDprCap || (parsed.tier === 'low' ? 1 : 1.5)),
          enablePreRaster: Boolean(parsed.enablePreRaster),
        };
        return cachedProfile;
      }
    } catch {
      // Fall back to navigator hardware telemetry
    }
  }

  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }) : undefined;
  const cores = nav?.hardwareConcurrency || 4;
  const deviceMemGb = nav?.deviceMemory;
  const saveData = Boolean(nav?.connection?.saveData);
  const tier = classifyWebHardware({ deviceMemoryGb: deviceMemGb, cpuCores: cores, saveData });

  cachedProfile = {
    tier,
    totalRamMb: deviceMemGb ? deviceMemGb * 1024 : 0,
    availRamMb: 0,
    isLowRamDevice: tier === 'low',
    cpuCores: cores,
    sdkInt: 0,
    recommendedDprCap: tier === 'low' ? 1.0 : tier === 'high' ? 2.0 : 1.5,
    enablePreRaster: tier !== 'low',
  };
  return cachedProfile;
}

export function applyPerformanceTier(): DeviceProfile {
  const profile = detectDeviceProfile();
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.perf = profile.tier;
  }
  if (typeof window !== 'undefined') {
    window.__timendexPerfTier = profile.tier;
  }
  return profile;
}

export function getDprCap(): number {
  const profile = detectDeviceProfile();
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.min(dpr, profile.recommendedDprCap);
}

export function debounce<T extends (...args: never[]) => void>(fn: T, delayMs = 90): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Parameters<T>) => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, delayMs);
  };
}

let memoryListenerBound = false;
export function bindMemoryPressureCleanup(): void {
  if (memoryListenerBound || typeof window === 'undefined') return;
  memoryListenerBound = true;
  window.addEventListener('timendex:memory-pressure', () => {
    clearAllRuntimeCaches();
  });
}
