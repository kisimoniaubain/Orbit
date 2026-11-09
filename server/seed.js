require('dotenv').config()
const mongoose = require('mongoose')
const Product = require('./src/models/Product')

async function seed() {
  const { templates } = await import('../src/data/templates.js')
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/orbit')

  let inserted = 0
  for (const template of templates) {
    const existing = await Product.findOne({ $or: [{ slug: template.id }, { name: template.name }] })
    if (existing) {
      if (!existing.slug) {
        existing.slug = template.id
        await existing.save()
      }
      continue
    }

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
      downloadUrl: '',
    })
    inserted += 1
  }
  console.log(`Catalog seed complete: ${inserted} starter products added; existing products were preserved.`)
}

seed()
  .catch(error => {
    console.error('Catalog seed failed:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  })
