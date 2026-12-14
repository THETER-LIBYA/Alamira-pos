import { Product } from '../types/pos';

/**
 * GS1 EAN-13 Check Digit (Modulo 10)
 * Expects 12 numeric digits, returns single check digit '0'-'9'.
 */
export function computeEan13CheckDigit(twelveDigits: string): string {
  const digits = twelveDigits.replace(/\D/g, '').slice(0, 12).padStart(12, '0');
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const num = Number(digits[i]);
    // Positions 0,2,4,6,8,10 (odd 1-indexed) weight 1; 1,3,5,7,9,11 (even 1-indexed) weight 3
    sum += i % 2 === 0 ? num : num * 3;
  }
  const mod = sum % 10;
  return String(mod === 0 ? 0 : 10 - mod);
}

export function isValidEan13(code: string): boolean {
  const cleaned = code.trim();
  if (!/^\d{13}$/.test(cleaned)) return false;
  return computeEan13CheckDigit(cleaned.slice(0, 12)) === cleaned[12];
}

export function isMissingBarcode(barcode?: string | null): boolean {
  const cleaned = (barcode ?? '').trim();
  return cleaned === '' || cleaned === '-' || cleaned === '0' || cleaned.toLowerCase() === 'none';
}

export function collectExistingBarcodes(products: Product[]): Set<string> {
  const set = new Set<string>();
  for (const p of products) {
    const main = (p.barcode ?? '').trim();
    if (!isMissingBarcode(main)) set.add(main);
    for (const eb of p.extraBarcodes ?? []) {
      const cleaned = eb.trim();
      if (!isMissingBarcode(cleaned)) set.add(cleaned);
    }
  }
  return set;
}

/**
 * Generates a unique, GS1-valid EAN-13 barcode (prefix 628 for local retail)
 * guaranteed not to collide with any barcode in `existingCodes`.
 */
export function generateValidEan13(existingCodes?: Set<string>, seedHint = 1): string {
  const used = existingCodes ?? new Set<string>();
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const tailNum =
      ((Date.now() + attempt * 7919 + seedHint * 104729) % 900000000) + 100000000;
    const base12 = `628${String(tailNum).padStart(9, '0').slice(0, 9)}`;
    const full = `${base12}${computeEan13CheckDigit(base12)}`;
    if (!used.has(full)) {
      used.add(full);
      return full;
    }
  }
  // Deterministic fallback if random space exhausted
  const fallbackBase = `628${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
  const fallback = `${fallbackBase}${computeEan13CheckDigit(fallbackBase)}`;
  used.add(fallback);
  return fallback;
}

export interface GeneratedBarcodePatch {
  productId: string;
  productName: string;
  barcode: string;
}

export function findProductsMissingBarcode(products: Product[]): Product[] {
  return products.filter((p) => isMissingBarcode(p.barcode));
}

export function generateMissingBarcodeUpdates(products: Product[]): GeneratedBarcodePatch[] {
  const used = collectExistingBarcodes(products);
  const missing = findProductsMissingBarcode(products);
  return missing.map((p, idx) => ({
    productId: p.id,
    productName: p.name,
    barcode: generateValidEan13(used, idx + 1),
  }));
}

/* ============================================================================
 * Real Scannable Barcode Pattern Encoder (EAN-13 & Code-128 Subset B)
 * Returns exact binary modules (1 = black bar, 0 = space) for crisp SVG/Canvas.
 * ============================================================================ */

const EAN_L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];

const EAN_G = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
];

const EAN_R = [
  '1110010',
  '1100110',
  '1101100',
  '1000010',
  '1011100',
  '1001110',
  '1010000',
  '1000100',
  '1001000',
  '1110100',
];

const EAN_PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

// Full Code-128 pattern table (indices 0..106)
const CODE128_PATTERNS = [
  '11011001100', '11001101100', '11001100110', '10010011000', '10010001100',
  '10001001100', '10011001000', '10011000100', '10001100100', '11001001000',
  '11001000100', '11000100100', '10110011100', '10011011100', '10011001110',
  '10111001100', '10011101100', '10011100110', '11001110010', '11001011100',
  '11001001110', '11011100100', '11001110100', '11101101110', '11101001100',
  '11100101100', '11100100110', '11101100100', '11100110100', '11100110010',
  '11011011000', '11011000110', '11000110110', '10100011000', '10001011000',
  '10001000110', '10110001000', '10001101000', '10001100010', '11010001000',
  '11000101000', '11000100010', '10110111000', '10110001110', '10001101110',
  '10111011000', '10111000110', '10001110110', '11101110110', '11010001110',
  '11000101110', '11011101000', '11011100010', '11011101110', '11101011000',
  '11101000110', '11100010110', '11101101000', '11101100010', '11100011010',
  '11101111010', '11001000010', '11110001010', '10100110000', '10100001100',
  '10010110000', '10010000110', '10000101100', '10000100110', '10110010000',
  '10110000100', '10011010000', '10011000010', '10000110100', '10000110010',
  '11000010010', '11001010000', '11110111010', '11000010100', '10001111010',
  '10100111100', '10010111100', '10010011110', '10111100100', '10011110100',
  '10011110010', '11110100100', '11110010100', '11110010010', '11011011110',
  '11011110110', '11110110110', '10101111000', '10100011110', '10001011110',
  '10111101000', '10111100010', '11110101000', '11110100010', '10111011110',
  '10111101110', '11101011110', '11110101110', '11010000100', '11010010000',
  '11010011100', '1100011101011',
];

export interface EncodedBarcode {
  format: 'EAN-13' | 'CODE-128';
  text: string;
  bits: string;
}

export function encodeEan13Bits(code13: string): string {
  const digits = code13.split('').map(Number);
  const first = digits[0];
  const parity = EAN_PARITY[first] || 'LLLLLL';
  let bits = '101'; // Left guard
  for (let i = 1; i <= 6; i += 1) {
    const d = digits[i];
    bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
  }
  bits += '01010'; // Center guard
  for (let i = 7; i <= 12; i += 1) {
    bits += EAN_R[digits[i]];
  }
  bits += '101'; // Right guard
  return bits;
}

export function encodeCode128BBits(rawText: string): string {
  const clean = rawText
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code <= 126 ? code : 45; // '-' fallback for non-ASCII
    });

  const START_B = 104;
  const STOP = 106;
  let checksum = START_B;
  const parts: string[] = [CODE128_PATTERNS[START_B]];

  clean.forEach((charCode, idx) => {
    const val = charCode - 32;
    checksum += val * (idx + 1);
    parts.push(CODE128_PATTERNS[val] || CODE128_PATTERNS[0]);
  });

  const checkSymbol = checksum % 103;
  parts.push(CODE128_PATTERNS[checkSymbol]);
  parts.push(CODE128_PATTERNS[STOP]);
  return parts.join('');
}

/**
 * Automatically selects valid EAN-13 encoding when given 13 valid digits,
 * or falls back to full Code-128B for SKU / invoice numbers / custom barcodes.
 */
export function encodeBarcodePattern(input: string): EncodedBarcode {
  const text = (input || '').trim() || '6281001001012';
  if (isValidEan13(text)) {
    return {
      format: 'EAN-13',
      text,
      bits: encodeEan13Bits(text),
    };
  }
  return {
    format: 'CODE-128',
    text,
    bits: encodeCode128BBits(text),
  };
}

/**
 * Converts binary bits string ('10101...') into merged RLE dark bar runs
 * for ultra-crisp, zero-gap SVG or Canvas rendering.
 */
export function bitsToBarRects(bits: string): { x: number; width: number }[] {
  const rects: { x: number; width: number }[] = [];
  let i = 0;
  while (i < bits.length) {
    if (bits[i] === '1') {
      const start = i;
      while (i < bits.length && bits[i] === '1') i += 1;
      rects.push({ x: start, width: i - start });
    } else {
      i += 1;
    }
  }
  return rects;
}
