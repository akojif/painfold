// Colour-vision checks for the category colours (docs/design.md): the distance
// in OKLab (times 100) between two colours as seen with normal vision and
// under protanopia, deuteranopia and tritanopia (Machado, Oliveira and
// Fernandes 2009, severity 1.0, applied in linear sRGB).
type Rgb = [number, number, number]

const hex = (value: string): Rgb => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255) as Rgb
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

function oklab([r, g, b]: Rgb): Rgb {
  const [lr, lg, lb] = [r, g, b].map(linear) as Rgb
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]
}

const SIMULATIONS = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
} as const

function simulate(rgb: Rgb, matrix: readonly (readonly number[])[]): Rgb {
  const l = rgb.map(linear)
  return matrix.map(row => gamma(Math.min(1, Math.max(0, row[0]! * l[0]! + row[1]! * l[1]! + row[2]! * l[2]!)))) as Rgb
}

const distance = (a: Rgb, b: Rgb) => Math.hypot(...oklab(a).map((v, i) => v - oklab(b)[i]!)) * 100

/** The OKLab distance (times 100) between two hex colours, with normal vision and under each colour-vision deficiency. */
export function separation(a: string, b: string): { normal: number, protan: number, deutan: number, tritan: number } {
  const [ra, rb] = [hex(a), hex(b)]
  return {
    normal: distance(ra, rb),
    protan: distance(simulate(ra, SIMULATIONS.protan), simulate(rb, SIMULATIONS.protan)),
    deutan: distance(simulate(ra, SIMULATIONS.deutan), simulate(rb, SIMULATIONS.deutan)),
    tritan: distance(simulate(ra, SIMULATIONS.tritan), simulate(rb, SIMULATIONS.tritan)),
  }
}
