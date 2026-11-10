const fs = require('fs/promises')
const path = require('path')
const zlib = require('zlib')
const createFullTemplate = require('./createFullTemplate')
const { isObjectStorageConfigured, objectExists, putObject } = require('../storage/objectStorage')

const uploadsDir = path.resolve(__dirname, '..', '..', 'uploads')
const CRC_TABLE = new Uint32Array(256)

for (let index = 0; index < CRC_TABLE.length; index += 1) {
  let value = index
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  CRC_TABLE[index] = value >>> 0
}

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function dosDateTime(date) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  }
}

function createZip(entries) {
  const localRecords = []
  const centralRecords = []
  let localOffset = 0
  const timestamp = dosDateTime(new Date())

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const content = Buffer.from(entry.content, 'utf8')
    const compressed = zlib.deflateRawSync(content, { level: 9 })
    const checksum = crc32(content)
    const localHeader = Buffer.alloc(30)
    localHeader.writeUInt32LE(0x04034b50, 0)
    localHeader.writeUInt16LE(20, 4)
    localHeader.writeUInt16LE(0x0800, 6)
    localHeader.writeUInt16LE(8, 8)
    localHeader.writeUInt16LE(timestamp.time, 10)
    localHeader.writeUInt16LE(timestamp.date, 12)
    localHeader.writeUInt32LE(checksum, 14)
    localHeader.writeUInt32LE(compressed.length, 18)
    localHeader.writeUInt32LE(content.length, 22)
    localHeader.writeUInt16LE(name.length, 26)
    localHeader.writeUInt16LE(0, 28)
    localRecords.push(localHeader, name, compressed)

    const centralHeader = Buffer.alloc(46)
    centralHeader.writeUInt32LE(0x02014b50, 0)
    centralHeader.writeUInt16LE(20, 4)
    centralHeader.writeUInt16LE(20, 6)
    centralHeader.writeUInt16LE(0x0800, 8)
    centralHeader.writeUInt16LE(8, 10)
    centralHeader.writeUInt16LE(timestamp.time, 12)
    centralHeader.writeUInt16LE(timestamp.date, 14)
    centralHeader.writeUInt32LE(checksum, 16)
    centralHeader.writeUInt32LE(compressed.length, 20)
    centralHeader.writeUInt32LE(content.length, 24)
    centralHeader.writeUInt16LE(name.length, 28)
    centralHeader.writeUInt16LE(0, 30)
    centralHeader.writeUInt16LE(0, 32)
    centralHeader.writeUInt16LE(0, 34)
    centralHeader.writeUInt16LE(0, 36)
    centralHeader.writeUInt32LE(0, 38)
    centralHeader.writeUInt32LE(localOffset, 42)
    centralRecords.push(centralHeader, name)
    localOffset += localHeader.length + name.length + compressed.length
  }

  const centralDirectory = Buffer.concat(centralRecords)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(0, 4)
  end.writeUInt16LE(0, 6)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralDirectory.length, 12)
  end.writeUInt32LE(localOffset, 16)
  end.writeUInt16LE(0, 20)
  return Buffer.concat([...localRecords, centralDirectory, end])
}

function safeSlug(product) {
  const slug = String(product.slug || product._id || product.name || 'website-template')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!slug) throw new Error('Cannot generate a package without a product identifier')
  return slug
}

async function createStarterPackage(product) {
  const slug = safeSlug(product)
  const filename = `starter-template-${slug}-v9.zip`
  const key = `packages/${filename}`
  const zip = createZip(createFullTemplate(product))

  if (isObjectStorageConfigured()) {
    await putObject(key, zip, 'application/zip')
    return `s3://${key}`
  }

  const filePath = path.join(uploadsDir, filename)
  const temporaryPath = `${filePath}.${process.pid}.tmp`

  await fs.mkdir(uploadsDir, { recursive: true })
  try {
    await fs.writeFile(temporaryPath, zip, { flag: 'wx' })
    await fs.rename(temporaryPath, filePath)
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {})
    throw error
  }
  return `/uploads/${filename}`
}

function isGeneratedStarterPackage(downloadUrl, product) {
  if (typeof downloadUrl !== 'string') return false
  const slug = safeSlug(product)
  return new RegExp(`^(?:/uploads/starter-template-${slug}(?:-v\\d+)?\\.zip|s3://packages/starter-template-${slug}(?:-v\\d+)?\\.zip)$`).test(downloadUrl)
}

async function starterPackageExists(product) {
  const filename = `starter-template-${safeSlug(product)}-v9.zip`
  if (isObjectStorageConfigured()) return objectExists(`packages/${filename}`)
  const filePath = path.join(uploadsDir, filename)
  try {
    await fs.access(filePath)
    return true
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}

module.exports = { createStarterPackage, isGeneratedStarterPackage, starterPackageExists }
