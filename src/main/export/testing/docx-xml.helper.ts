import { inflateRawSync } from 'node:zlib'

export function readDocxXml(zip: Buffer): Map<string, string> {
  const parts = new Map<string, string>()
  for (let offset = 0; offset < zip.length - 46; offset += 1) {
    if (zip.readUInt32LE(offset) !== 0x02014b50) continue
    const length = zip.readUInt16LE(offset + 28)
    const name = zip.subarray(offset + 46, offset + 46 + length).toString()
    if (!name.endsWith('.xml')) continue
    const size = zip.readUInt32LE(offset + 20)
    const local = zip.readUInt32LE(offset + 42)
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const data = zip.subarray(start, start + size)
    parts.set(name, (zip.readUInt16LE(offset + 10) === 8 ? inflateRawSync(data) : data).toString('utf8'))
  }
  return parts
}

export function xmlPart(parts: Map<string, string>, name: string): string {
  const part = parts.get(name)
  if (part === undefined) throw new Error(`Missing DOCX part: ${name}`)
  return part
}
