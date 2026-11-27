// Reads barcodes from the camera or a photo.
//
// Uses the browser's own BarcodeDetector where it supports EAN-13 (Chrome on
// Android). Elsewhere (iPhone Safari, Firefox, desktop) it loads the
// barcode-detector ponyfill, a WebAssembly build of ZXing. Its .wasm file is
// served by this app, not fetched from a CDN.

/** EAN-13 is what Greek packs carry; the rest cover imports and GS1 DataMatrix. */
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'code_128', 'data_matrix'] as const

export interface Detector {
  detect(source: ImageBitmapSource): Promise<{ rawValue: string }[]>
}

interface NativeDetectorClass {
  new (options: { formats: string[] }): Detector
  getSupportedFormats(): Promise<string[]>
}

let detector: Promise<Detector> | null = null

async function create(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector
  if (Native) {
    try {
      const supported = await Native.getSupportedFormats()
      if (supported.includes('ean_13')) {
        return new Native({ formats: FORMATS.filter((f) => supported.includes(f)) })
      }
    } catch {
      // fall through to the WebAssembly reader
    }
  }

  const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] = await Promise.all([
    import('barcode-detector/ponyfill'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ])
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
    },
  })
  return new BarcodeDetector({ formats: [...FORMATS] })
}

/** One shared detector per session, created on first use. */
export function getDetector(): Promise<Detector> {
  detector ??= create().catch((error: unknown) => {
    detector = null // allow a retry
    throw error
  })
  return detector
}

/** Reads every barcode in a photo the user picked. */
export async function detectInFile(file: File): Promise<string[]> {
  const [reader, bitmap] = await Promise.all([getDetector(), createImageBitmap(file)])
  try {
    return (await reader.detect(bitmap)).map((code) => code.rawValue)
  } finally {
    bitmap.close()
  }
}
