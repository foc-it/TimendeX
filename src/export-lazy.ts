export async function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  value: string,
  options: { width?: number; margin?: number; color?: { dark: string; light: string } } = {}
): Promise<void> {
  const { default: QRCode } = await import('qrcode');
  await QRCode.toCanvas(canvas, value, options);
}

export async function loadNativeBarcodeScanner() {
  return await import('@capacitor-mlkit/barcode-scanning');
}

export async function loadHtml5Qrcode() {
  return await import('html5-qrcode');
}

export async function loadJsPdf() {
  return await import('jspdf');
}

export async function loadExcelJs() {
  return await import('exceljs');
}
