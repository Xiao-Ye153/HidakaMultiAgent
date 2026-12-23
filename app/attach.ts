const TEXT = /\.(txt|md|json|csv|tsx?|jsx?|py|java|kt|c|cpp|h|go|rs|php|rb|html?|css|xml|ya?ml|toml|sql|sh|env\.example|gradle|log|svg)$/i
const strip = (xml: string) => xml.replace(/<\/(w:p|a:p|row)>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ')

async function image(f: File) {
  const bmp = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = bmp.width * k; c.height = bmp.height * k
  const x = c.getContext('2d')!
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.75)
}

async function read(f: File): Promise<string> {
  if (f.size > 20e6) return '(file lebih dari 20 MB, dilewati)'
  if (/\.pdf$/i.test(f.name)) {
    const { extractText, getDocumentProxy } = await import('unpdf')
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(await f.arrayBuffer())), { mergePages: true })
    return String(text) || '(PDF tanpa teks, kirim halamannya sebagai gambar)'
  }
  if (/\.(zip|docx|xlsx|pptx|apk|jar)$/i.test(f.name)) {
    const { unzipSync, strFromU8 } = await import('fflate')
    const office = /\.(docx|xlsx|pptx)$/i.test(f.name), names: string[] = []
    let left = 60
    const files = unzipSync(new Uint8Array(await f.arrayBuffer()), {
      filter: e => {
        names.push(e.name)
        const want = office ? /(word\/document|sharedStrings|slides\/slide\d+)\.xml$/.test(e.name) : TEXT.test(e.name) && !/node_modules|\.git\/|lock/.test(e.name)
        return want && e.originalSize < 200000 && left-- > 0
      },
    })
    const body = Object.entries(files).map(([n, d]) => office ? strip(strFromU8(d)) : `--- ${n}\n${strFromU8(d).slice(0, 3000)}`).join('\n')
    return office ? body : `Daftar isi:\n${names.slice(0, 100).join('\n')}\n\n${body}`
  }
  if (TEXT.test(f.name) || f.type.startsWith('text/')) return f.text()
  return '(format ini belum bisa dibaca isinya)'
}

export async function prepare(files: File[]) {
  const images: string[] = [], texts: string[] = []
  for (const f of files) {
    try {
      if (f.type.startsWith('image/') && !f.name.endsWith('.svg') && images.length < 4) images.push(await image(f))
      else texts.push(`### ${f.name}\n${(await read(f)).slice(0, 12000)}`)
    } catch { texts.push(`### ${f.name}\n(gagal dibaca)`) }
  }
  return { images, text: texts.join('\n\n').slice(0, 12000) }
}
