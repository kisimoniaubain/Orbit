import React, { useEffect, useRef, useState } from 'react'
import '../styles/template-preview.css'

const palettes = {
  portfolio: { ink: '#17201d', accent: '#a7f36b', surface: '#f5f4ef', muted: '#747b75' },
  dashboard: { ink: '#101827', accent: '#60a5fa', surface: '#f3f6fb', muted: '#64748b' },
  'website-templates': { ink: '#20251f', accent: '#b5cf72', surface: '#f8f7f2', muted: '#777a70' },
  landing: { ink: '#211b32', accent: '#a88bff', surface: '#f7f5ff', muted: '#777187' },
  resources: { ink: '#202137', accent: '#8b7cff', surface: '#f6f5fb', muted: '#74738a' },
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

function safeImageUrl(value) {
  if (typeof value !== 'string') return ''
  if (value.startsWith('/uploads/')) return value.replace(/['"\\()\r\n]/g, character => encodeURIComponent(character))
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href.replace(/['"\\()\r\n]/g, character => encodeURIComponent(character))
      : ''
  } catch {
    return ''
  }
}

function previewLayout(product) {
  const category = product.categoryId || ''
  if (category === 'portfolio') return 'portfolio'
  if (category === 'dashboard') return 'dashboard'
  if (['mobile-ui', 'figma', 'design-systems', 'icons', 'fonts', 'graphics', 'dev-tools', 'free', 'premium'].includes(category)) {
    return 'resources'
  }
  if (category === 'landing') return 'landing'
  return 'website-templates'
}

function buildPreviewDocument(product) {
  const layout = previewLayout(product)
  const palette = palettes[layout]
  const name = escapeHtml(product.name || 'Studio')
  const tagline = escapeHtml(product.tagline || product.category || 'Digital experience')
  const description = escapeHtml(product.description || 'A thoughtfully designed starting point for your next project.')
  const category = escapeHtml(product.category || 'Featured work')
  const image = safeImageUrl(product.image)
  const heroStyle = image ? `background-image:linear-gradient(90deg,rgba(17,22,20,.78),rgba(17,22,20,.12)),url('${escapeHtml(image)}')` : ''
  const nav = `<header class="nav"><a class="brand" href="#">${name}<span class="dot">.</span></a><nav><a href="#work">Work</a><a href="#about">About</a><a href="#contact">Contact</a></nav><a class="nav-cta" href="#contact">Let’s talk <span>↗</span></a></header>`
  const content = layout === 'dashboard'
    ? `<section class="dashboard"><aside class="side"><strong>${name}</strong><a class="selected">Overview</a><a>Projects</a><a>Reports</a><a>Settings</a></aside><div class="dash-main"><div class="dash-top"><div><p class="eyebrow">${category} / OVERVIEW</p><h1>Your workspace</h1></div><div class="avatar">JD</div></div><p class="intro">${description}</p><div class="metrics"><article><span>Total revenue</span><strong>$24,680</strong><small>↗ 12.8% this month</small></article><article><span>Active projects</span><strong>18</strong><small>↗ 4 new this week</small></article><article><span>Conversion rate</span><strong>8.42%</strong><small>↗ 2.4% this month</small></article></div><article class="chart"><div class="chart-title"><strong>Performance</strong><span>Last 30 days⌄</span></div><div class="bars">${Array.from({ length: 14 }, (_, index) => `<i style="--height:${34 + ((index * 29 + 17) % 57)}%"></i>`).join('')}</div></article></div></section>`
    : layout === 'resources'
      ? `<section class="resource-hero"><p class="eyebrow">${category.toUpperCase()}</p><h1>Everything you need<br>to create with <em>clarity.</em></h1><p>${description}</p><a class="button" href="#collection">Explore the collection <span>↗</span></a><div class="resource-cover" ${heroStyle ? `style="${heroStyle}"` : ''}><span>${name}</span><small>CURATED COLLECTION · 2026</small></div><div class="resource-tags"><span>Carefully crafted</span><span>Ready to customize</span><span>Made for modern teams</span></div></section>`
      : layout === 'portfolio'
        ? `<section class="portfolio-hero" id="about"><div class="hero-copy"><p class="eyebrow">INDEPENDENT CREATIVE STUDIO · ${category.toUpperCase()}</p><h1>${name}<br><em>${tagline}</em></h1><p>${description}</p><a class="text-link" href="#work">Explore selected work <span>↘</span></a></div><div class="portrait" ${heroStyle ? `style="${heroStyle}"` : ''}><span class="portrait-label">${name} · SELECTED WORK</span></div></section><section class="work" id="work"><div class="section-title"><div><p class="eyebrow">A FEW RECENT FAVORITES</p><h2>Selected work</h2></div><span>2023 — 2026</span></div><div class="project-grid"><article class="project"><div class="project-image one" ${image ? `style="background-image:url('${escapeHtml(image)}')"` : ''}></div><span>BRAND IDENTITY · 2026</span><h3>Objects for slow living</h3></article><article class="project"><div class="project-image two"></div><span>DIGITAL EXPERIENCE · 2025</span><h3>A new kind of everyday</h3></article></div></section>`
        : `<section class="site-hero ${layout === 'landing' ? 'landing-hero' : ''}"><div class="hero-copy"><p class="eyebrow">${category.toUpperCase()} · DIGITAL STUDIO</p><h1>${name}<br><em>${tagline}</em></h1><p>${description}</p><div class="hero-actions"><a class="button" href="#explore">Explore the experience <span>↗</span></a><a class="text-link" href="#about">Discover more</a></div><div class="social-proof"><div class="avatars"><i>J</i><i>A</i><i>M</i></div><span>Thoughtfully made for people who care about the details.</span></div></div><div class="hero-art"><div class="art-window"><div class="window-dots"><i></i><i></i><i></i><span>${name.toLowerCase().replace(/&amp;/g, '&')}.studio</span></div><div class="art-image" ${image ? `style="background-image:url('${escapeHtml(image)}')"` : ''}><span>${name}</span><small>DESIGN THAT MOVES YOU</small></div><div class="art-caption"><span>01 — A fresh perspective</span><span>↗</span></div></div><span class="floating-note">Made for what’s next ✳</span></div></section><section class="feature-section" id="explore"><p class="eyebrow">A BETTER WAY TO BEGIN</p><div class="feature-grid"><article><span>01</span><h3>Designed with intent</h3><p>Clear layouts and thoughtful details make every interaction feel considered.</p></article><article><span>02</span><h3>Ready to make yours</h3><p>Flexible sections give you room to shape the experience around your vision.</p></article><article><span>03</span><h3>Works everywhere</h3><p>A responsive foundation that feels at home on screens big and small.</p></article></div></section>`

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${name} — Preview</title><style>
    :root{--ink:${palette.ink};--accent:${palette.accent};--paper:${palette.surface};--muted:${palette.muted};font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--paper)}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper)}a{color:inherit;text-decoration:none}.nav{height:76px;padding:0 clamp(22px,6vw,88px);display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(32,37,31,.1)}.brand{font-size:21px;font-weight:800;letter-spacing:-.06em}.dot{color:#8bab48}.nav nav{display:flex;gap:32px;color:var(--muted);font-size:13px}.nav-cta,.button{border:0;border-radius:4px;padding:13px 18px;background:var(--ink);color:white;font-size:12px;font-weight:650}.nav-cta span,.button span{margin-left:10px}.site-hero,.portfolio-hero{position:relative;min-height:570px;padding:70px clamp(22px,8vw,120px);display:grid;grid-template-columns:1fr .9fr;gap:42px;align-items:center;background-color:var(--paper);background-size:cover;background-position:center}.hero-copy{max-width:570px;position:relative;z-index:1}.eyebrow{font-size:10px;font-weight:750;letter-spacing:.16em;color:var(--muted)}h1{font-size:clamp(42px,6vw,76px);letter-spacing:-.065em;line-height:.98;margin:20px 0}h1 em{font-family:Georgia,serif;font-weight:400;color:#738b58}.hero-copy>p:not(.eyebrow){max-width:460px;line-height:1.75;color:var(--muted);font-size:14px}.hero-actions{display:flex;align-items:center;gap:24px;margin-top:26px}.text-link{font-size:12px;font-weight:650}.social-proof{display:flex;gap:12px;align-items:center;margin-top:42px;max-width:320px;color:var(--muted);font-size:11px;line-height:1.5}.avatars{display:flex;padding-left:4px;flex-shrink:0}.avatars i,.avatar{font-style:normal;width:27px;height:27px;margin-left:-4px;border-radius:50%;display:grid;place-items:center;background:var(--accent);font-size:10px;font-weight:700;border:2px solid var(--paper)}.hero-art{position:relative;padding:28px 8px}.art-window{padding:10px;background:white;box-shadow:0 25px 70px rgba(20,25,22,.13);transform:rotate(1deg)}.window-dots{height:27px;display:flex;align-items:center;gap:5px;color:#92958c;font-size:9px}.window-dots i{width:7px;height:7px;border-radius:50%;background:#ddd}.window-dots span{margin-left:auto;margin-right:8px}.art-image{height:300px;background:linear-gradient(135deg,#d9e3ce,#8aa181);background-size:cover;background-position:center;display:flex;flex-direction:column;justify-content:flex-end;padding:24px;color:#fff;text-shadow:0 1px 5px #333}.art-image span{font-size:30px;font-weight:700}.art-image small{letter-spacing:.15em;font-size:8px;margin-top:7px}.art-caption{display:flex;justify-content:space-between;padding:12px 3px 4px;font-size:9px;color:var(--muted)}.floating-note{position:absolute;right:-5px;bottom:10px;background:var(--accent);padding:13px 16px;font-family:Georgia,serif;font-style:italic;font-size:14px;box-shadow:0 8px 24px #0001}.feature-section,.work{padding:55px clamp(22px,8vw,120px) 72px;background:#fff}.feature-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:36px;margin-top:28px}.feature-grid article>span,.project>span{font-size:9px;color:var(--muted);letter-spacing:.12em}.feature-grid h3{font-size:17px;letter-spacing:-.03em}.feature-grid p,.project-grid p{font-size:12px;line-height:1.65;color:var(--muted)}.portfolio-hero{grid-template-columns:.9fr 1.1fr;background:#f1eee7}.portfolio-hero h1{font-size:clamp(42px,5.5vw,70px)}.portfolio-hero .hero-copy>p:not(.eyebrow){max-width:420px}.portfolio-hero .text-link{display:inline-block;margin-top:16px;border-bottom:1px solid;padding-bottom:7px}.portrait{min-height:365px;background:linear-gradient(135deg,#c8c0af,#767f6e);background-size:cover;background-position:center;position:relative}.portrait-label{position:absolute;bottom:14px;left:15px;color:white;font-size:9px;letter-spacing:.12em}.section-title{display:flex;justify-content:space-between;align-items:end}.section-title h2{font:42px Georgia,serif;margin:8px 0 0}.section-title>span{font-size:10px;color:var(--muted)}.project-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:28px}.project-image{height:220px;background:linear-gradient(135deg,#d8d1c5,#a0ac90);background-size:cover;background-position:center;margin-bottom:12px}.project-image.two{background:linear-gradient(135deg,#c4d2d7,#d7c8b9)}.project h3{font:23px Georgia,serif;margin:7px 0}.landing-hero{background-color:#f5f2ff}.landing-hero h1 em{color:#8a6bf1}.landing-hero .button{background:#7955e8}.landing-hero .feature-section{background:#fff}.dashboard{display:grid;grid-template-columns:195px 1fr;min-height:610px;background:#f4f6fa;font-family:Inter,system-ui,sans-serif}.side{background:#121c2c;color:#fff;padding:27px 17px;display:flex;flex-direction:column;gap:15px;font-size:12px}.side strong{font-size:18px;margin:0 0 20px}.side a{padding:10px;border-radius:6px;color:#aab6c6}.side a.selected{background:#25354d;color:#fff}.dash-main{padding:40px clamp(20px,5vw,62px)}.dash-top{display:flex;justify-content:space-between;align-items:center}.dash-top h1{font-size:32px;margin:8px 0}.dash-main .intro{color:#64748b;font-size:13px}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:28px 0}.metrics article,.chart{background:#fff;border:1px solid #e6eaf0;border-radius:10px;padding:17px;display:flex;flex-direction:column;gap:9px}.metrics span,.metrics small{font-size:10px;color:#64748b}.metrics strong{font-size:25px}.metrics small{color:#16a36a}.chart-title{display:flex;justify-content:space-between;font-size:12px}.chart-title span{color:#64748b;font-size:10px}.bars{height:175px;display:flex;align-items:end;gap:10px;padding:16px 3px 0;border-bottom:1px solid #e6eaf0}.bars i{flex:1;height:var(--height);background:linear-gradient(0deg,#67a6f5,#b9d8ff);border-radius:4px 4px 0 0}.resource-hero{padding:55px clamp(22px,10vw,140px);text-align:center}.resource-hero h1{font-size:clamp(40px,6vw,70px)}.resource-hero h1 em{color:#7668d9}.resource-hero>p:not(.eyebrow){max-width:540px;margin:0 auto 23px;color:var(--muted);font-size:13px;line-height:1.7}.resource-hero .button{display:inline-block;background:#6658d3}.resource-cover{height:250px;max-width:780px;margin:38px auto 16px;background:linear-gradient(135deg,#d8d2ff,#8e84da);background-size:cover;background-position:center;display:flex;flex-direction:column;align-items:center;justify-content:center;color:white;text-shadow:0 2px 8px #0005}.resource-cover span{font-size:clamp(32px,5vw,60px);font-weight:750;letter-spacing:-.06em}.resource-cover small{font-size:8px;letter-spacing:.16em;margin-top:8px}.resource-tags{display:flex;justify-content:center;gap:24px;color:var(--muted);font-size:10px}
    @media(max-width:700px){.nav{height:62px;padding:0 18px}.nav nav{display:none}.nav-cta{padding:10px 12px;font-size:10px}.site-hero,.portfolio-hero{grid-template-columns:1fr;gap:14px;padding:48px 22px 40px;min-height:0}.site-hero h1,.portfolio-hero h1{font-size:clamp(42px,12vw,60px)}.hero-art{padding:8px 12px 30px}.art-image{height:220px}.floating-note{right:0;bottom:8px}.feature-section,.work{padding:42px 22px}.feature-grid{grid-template-columns:1fr;gap:12px;margin-top:18px}.feature-grid article{border-bottom:1px solid #e8e8e4;padding-bottom:12px}.project-grid{grid-template-columns:1fr}.project-image{height:220px}.dashboard{grid-template-columns:1fr}.side{padding:12px 16px;flex-direction:row;align-items:center;gap:14px;overflow:auto;white-space:nowrap}.side strong{margin:0 auto 0 0;font-size:15px}.side a{padding:8px}.dash-main{padding:25px 16px}.dash-top h1{font-size:26px}.metrics{grid-template-columns:1fr;gap:9px;margin:18px 0}.metrics article{display:grid;grid-template-columns:1fr auto;align-items:center}.metrics strong{grid-column:2;grid-row:1/3}.metrics small{grid-column:1}.bars{height:135px;gap:5px}.resource-hero{padding:42px 18px}.resource-cover{height:190px;margin-top:26px}.resource-tags{flex-direction:column;gap:8px}.section-title h2{font-size:34px}}
    .site-hero,.portfolio-hero{background-image:none!important}
    @media(min-width:701px) and (max-width:900px){.site-hero,.portfolio-hero{padding-left:38px;padding-right:38px;gap:20px}.site-hero h1,.portfolio-hero h1{font-size:50px}.art-image{height:245px}.dashboard{grid-template-columns:155px 1fr}.metrics{gap:8px}.metrics article{padding:12px}.metrics strong{font-size:20px}}
    </style></head><body>${nav}${content}</body></html>`
}

export default function TemplatePreview({ product, viewport, compact = false }) {
  const width = viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%'
  const stageRef = useRef(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    if (!compact || !stageRef.current) return undefined

    const stage = stageRef.current
    const updateScale = () => setScale(stage.clientWidth / 1280)
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [compact])

  return (
    <div ref={stageRef} className={`template-preview-stage${compact ? ' template-preview-card-stage' : ''}`}>
      <iframe
        className={`template-preview-frame${compact ? ' template-preview-card-frame' : ''}`}
        title={`${product.name} responsive website preview`}
        srcDoc={buildPreviewDocument(product)}
        sandbox=""
        loading="lazy"
        referrerPolicy="no-referrer"
        tabIndex={compact ? -1 : undefined}
        aria-hidden={compact ? 'true' : undefined}
        style={compact
          ? { width: '1280px', height: '760px', transform: `scale(${scale})` }
          : { width }}
      />
    </div>
  )
}
