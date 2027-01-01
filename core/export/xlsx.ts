// The cleaned table as an Excel workbook, written new: one sheet with the
// cleaned cells, without the original's other sheets, formulas, formatting or
// properties. SheetJS is loaded only when it is needed, as for reading.
import type { CleanedFile } from './csv.ts'

/** Excel's limit for the text in one cell. */
const MAX_CELL = 32_767

/** The widest column, in characters. */
const WIDEST = 80

export const fitsExcel = ({ header, rows }: CleanedFile) => [header, ...rows].every(cells => cells.every(cell => cell.length <= MAX_CELL))

/**
 * A number only where it reads back exactly as it was written, so "007",
 * "1.50" and long card numbers stay text. Everything else is a text cell,
 * which Excel never runs as a formula.
 */
const cellValue = (cell: string): string | number => (/^-?\d{1,15}(\.\d+)?$/.test(cell) && String(Number(cell)) === cell ? Number(cell) : cell)

export async function toXlsx(file: CleanedFile, sheetName: string): Promise<Uint8Array<ArrayBuffer>> {
  const { utils, write } = await import('xlsx')
  const book = utils.book_new()
  const sheet = utils.aoa_to_sheet([file.header, ...file.rows.map(row => row.map(cellValue))])
  // As wide as the longest cell, within reason, so the text can be read without dragging columns.
  sheet['!cols'] = file.header.map((name, column) => ({ wch: file.rows.reduce((width, row) => Math.min(WIDEST, Math.max(width, (row[column]?.length ?? 0) + 2)), name.length + 2) }))
  utils.book_append_sheet(book, sheet, sheetName)
  return new Uint8Array(write(book, { type: 'array', bookType: 'xlsx', compression: true }) as ArrayBuffer)
}
