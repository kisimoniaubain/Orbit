require('dotenv').config()
const mongoose = require('mongoose')
const fs = require('fs/promises')
const path = require('path')
const Product = require('./src/models/Product')
const { createStarterPackage, isGeneratedStarterPackage, starterPackageExists } = require('./src/templates/createStarterPackage')
const { assertStorageConfiguration, isObjectStorageConfigured, objectExists, putObject } = require('./src/storage/objectStorage')

const uploadsDir = path.resolve(__dirname, 'uploads')

async function migrateLocalUploads() {
  if (!isObjectStorageConfigured()) return 0

  const products = await Product.find({
    $or: [{ image: /^\/uploads\// }, { downloadUrl: /^\/uploads\// }],
  })
  let migrated = 0
  for (const product of products) {
    let changed = false
    for (const field of ['image', 'downloadUrl']) {
      const value = product[field]
      const match = typeof value === 'string' && value.match(/^\/uploads\/([a-zA-Z0-9._-]+)$/)
      if (!match) continue

      const filename = match[1]
      const extension = path.extname(filename).toLowerCase()
      const isPackage = field === 'downloadUrl' && extension === '.zip'
      if (isPackage && isGeneratedStarterPackage(value, { slug: product.slug })) continue
      const contentTypes = {
        '.avif': 'image/avif',
        '.jpeg': 'image/jpeg',
        '.jpg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
      }
      if (field === 'downloadUrl' && !isPackage) continue
      if (field === 'image' && !contentTypes[extension]) continue

      const localPath = path.resolve(uploadsDir, filename)
      if (!localPath.startsWith(`${uploadsDir}${path.sep}`)) continue
      const key = `${isPackage ? 'packages' : 'media'}/${filename}`
      if (!(await objectExists(key))) {
        const content = await fs.readFile(localPath)
        await putObject(key, content, isPackage ? 'application/zip' : contentTypes[extension])
      }

      product[field] = isPackage ? `s3://${key}` : `/api/assets/${filename}`
      changed = true
      migrated += 1
    }
    if (changed) await product.save()
  }
  return migrated
}

async function seed() {
  const { templates } = await import('../src/data/templates.js')
  assertStorageConfiguration()
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/orbit')

  const migratedUploads = await migrateLocalUploads()
  if (migratedUploads) console.log(`Migrated ${migratedUploads} local uploads to object storage.`)

  const legacyDemos = await Product.updateMany(
    { demoUrl: /^\/uploads\/orbit-demo\.html(?:\?|$)/ },
    { $set: { demoUrl: '' } },
  )
  if (legacyDemos.modifiedCount) {
    console.log(`Removed ${legacyDemos.modifiedCount} links to the shared Orbit demo.`)
  }

  const orbitProjectTemplate = await Product.findOne({
    $or: [{ slug: 'orbit-react-agency' }, { name: 'Orbit Agency' }],
  })
  if (orbitProjectTemplate && orbitProjectTemplate.published !== false) {
    orbitProjectTemplate.published = false
    await orbitProjectTemplate.save()
    console.log('Unpublished the Orbit project template.')
  }

  let inserted = 0
  let packagesGenerated = 0
  for (const template of templates) {
    const existing = await Product.findOne({ $or: [{ slug: template.id }, { name: template.name }] })
    if (existing) {
      let changed = false
      if (!existing.slug) {
        existing.slug = template.id
        changed = true
      }
      const product = { ...existing.toObject(), slug: existing.slug }
      const needsGeneratedPackage = !existing.downloadUrl
        || (isGeneratedStarterPackage(existing.downloadUrl, product) && !(await starterPackageExists(product)))
      if (needsGeneratedPackage) {
        const downloadUrl = await createStarterPackage({ ...existing.toObject(), ...template, slug: existing.slug })
        if (existing.downloadUrl !== downloadUrl) {
          existing.downloadUrl = downloadUrl
          changed = true
        }
        packagesGenerated += 1
      }
      if (changed) {
        await existing.save()
      }
      continue
    }

    const downloadUrl = await createStarterPackage({ ...template, slug: template.id })
    await Product.create({
      slug: template.id,
      name: template.name,
      tagline: template.tagline,
      description: template.description,
      category: template.category,
      categoryId: template.categoryId,
      technologies: template.technologies,
      priceType: template.priceType,
      price: template.price,
      rating: template.rating,
      reviews: template.reviews,
      downloads: template.downloads,
      version: template.version,
      license: template.license,
      responsive: template.responsive,
      featured: template.featured,
      published: true,
      tags: template.tags,
      demoUrl: template.demoUrl,
      image: template.image,
      downloadUrl,
    })
    inserted += 1
    packagesGenerated += 1
  }
  console.log(`Catalog seed complete: ${inserted} starter products added; ${packagesGenerated} downloadable packages generated; custom packages were preserved.`)
}

seed()
  .catch(error => {
    console.error('Catalog seed failed:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  })
