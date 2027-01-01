/** Saves text as a file. The file is created in the browser; nothing is uploaded. */
export function saveFile(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Saves text as a file. */
export const saveTextFile = (name: string, text: string, type = 'text/csv;charset=utf-8') => saveFile(name, text, type)
