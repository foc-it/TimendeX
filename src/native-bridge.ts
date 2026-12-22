import type { NativePayslipPayload, NativeReportPayload } from './types.ts';

export function hasAndroidBridge(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AndroidBridge);
}

export function triggerNativeHaptic(kind: 'tap' | 'switch' | 'success' | 'error' | 'tick'): void {
  try {
    window.AndroidBridge?.haptic?.(kind);
  } catch {
    // Optional native enhancement
  }
}

export function setKioskKeepScreenOn(enabled: boolean): void {
  try {
    window.AndroidBridge?.setKeepScreenOn?.(Boolean(enabled));
  } catch {
    // Optional native enhancement
  }
}

export function tryNativePayslipPdf(
  payload: NativePayslipPayload,
  mode: 'open' | 'download' | 'share' | 'print',
  filename: string
): boolean {
  const fn = typeof window !== 'undefined' ? window.AndroidBridge?.generatePayslipPdf : undefined;
  if (typeof fn !== 'function') return false;
  fn.call(window.AndroidBridge, JSON.stringify(payload), mode, filename);
  return true;
}

export function tryNativeReportPdf(
  payload: NativeReportPayload,
  mode: 'open' | 'download' | 'share' | 'print',
  filename: string
): boolean {
  const fn = typeof window !== 'undefined' ? window.AndroidBridge?.generateReportPdf : undefined;
  if (typeof fn !== 'function') return false;
  fn.call(window.AndroidBridge, JSON.stringify(payload), mode, filename);
  return true;
}

export function vaultSaveJson(namespace: string, key: string, value: unknown): boolean {
  try {
    if (!window.AndroidBridge?.vaultPut) return false;
    return Boolean(window.AndroidBridge.vaultPut(namespace, key, JSON.stringify(value)));
  } catch {
    return false;
  }
}

export function vaultLoadJson<T>(namespace: string, key: string): T | null {
  try {
    if (!window.AndroidBridge?.vaultGet) return null;
    const raw = window.AndroidBridge.vaultGet(namespace, key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function vaultClearNamespace(namespace = '*'): void {
  try {
    window.AndroidBridge?.vaultClear?.(namespace);
    window.AndroidBridge?.clearNativeCache?.();
  } catch {
    // Non-fatal cleanup
  }
}
