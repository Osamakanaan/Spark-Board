/** Lower case, without Arabic marks, and with the letters people type interchangeably made equal. */
export const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()

export const matches = (q: string, ...texts: (string | undefined)[]) => {
  const words = plain(q).split(/\s+/).filter(Boolean)
  const hay = plain(texts.filter(Boolean).join(' '))
  return words.every((w) => hay.includes(w))
}
