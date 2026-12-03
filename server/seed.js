require('dotenv').config()
const mongoose = require('mongoose')
const path = require('path')
const Product = require('./src/models/Product')
const { createStarterPackage, isGeneratedStarterPackage, starterPackageExists } = require('./src/templates/createStarterPackage')
const { uploadsDir } = require('./src/storage/uploadsDirectory')

async function seed() {
  const { templates } = await import('../src/data/templates.js')
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/orbit')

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
