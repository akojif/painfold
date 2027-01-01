import type { DrawCharacter } from '~~/core/export/pdf'

const EM = 96
const HEIGHT = 128
const DESCENT = 32

/** Draws one character, black on white, for a PDF whose font does not have it (an emoji, another script). Nothing is loaded: the browser uses its own fonts. */
export const drawCharacter: DrawCharacter = (character) => {
  const font = `${EM}px sans-serif`
  const canvas = new OffscreenCanvas(1, HEIGHT)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.font = font
  const width = Math.max(1, Math.ceil(context.measureText(character).width))
  // A new width clears the canvas and its settings.
  canvas.width = width
  context.font = font
  context.fillStyle = 'white'
  context.fillRect(0, 0, width, HEIGHT)
  context.fillStyle = 'black'
  context.fillText(character, 0, HEIGHT - DESCENT)
  const { data } = context.getImageData(0, 0, width, HEIGHT)
  const rgb = new Uint8Array(width * HEIGHT * 3)
  for (let pixel = 0; pixel < width * HEIGHT; pixel++) rgb.set(data.subarray(pixel * 4, pixel * 4 + 3), pixel * 3)
  return { width, height: HEIGHT, em: EM, descent: DESCENT, rgb }
}
