import { encode, type QrCodeGenerateOptions } from "uqr"

export function qrCode(text: string, options: QrCodeGenerateOptions = {}) {
  const qr = encode(text, { ecc: "M", border: 0, ...options })
  return {
    size: qr.size,
    path: qr.data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join(""),
  }
}

// Error correction and mask as on the original card, so the printed pattern is the same.
export const siteQr = () => qrCode("https://nbtca.space", { ecc: "Q", maskPattern: 4 })
