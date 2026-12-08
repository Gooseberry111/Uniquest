/** Save text as a file on the person's device. */
export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Today's date for file names, e.g. 2026-12-07. */
export const fileDate = () => new Date().toISOString().slice(0, 10)
