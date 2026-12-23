/** A fair die from the browser's secure random source. */
export function rollDie(): number {
  const byte = new Uint8Array(1)
  do crypto.getRandomValues(byte)
  while (byte[0] >= 252) // 252 is the largest multiple of 6, higher values would favour low numbers
  return 1 + (byte[0] % 6)
}

export function rollTwo(): [number, number] {
  return [rollDie(), rollDie()]
}

const NAMES: Record<number, string> = {
  11: 'hepyek',
  21: 'yek-i dü',
  22: 'dubara',
  31: 'se yek',
  32: 'seba-i dü',
  33: 'düse',
  41: 'cihar-ı yek',
  42: 'cihar-ı dü',
  43: 'cihar-ü se',
  44: 'dörtcihar',
  51: 'penc-i yek',
  52: 'penc-i dü',
  53: 'penc-ü se',
  54: 'cihar-ü penç',
  55: 'dübeş',
  61: 'şeş-i yek',
  62: 'şeş-i dü',
  63: 'şeş-ü se',
  64: 'şeş cihar',
  65: 'şeş beş',
  66: 'düşeş',
}

/** What tavla players call this roll. */
export function diceName(a: number, b: number): string {
  return NAMES[Math.max(a, b) * 10 + Math.min(a, b)]
}
