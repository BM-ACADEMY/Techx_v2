// Checks the built pages in dist/ the way a crawler without JavaScript sees them.
// Run `npm run build` first.
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const ORIGIN = 'https://bmtechx.in'
const routes = JSON.parse(fs.readFileSync(path.join(root, 'src/data/seo-routes.json'), 'utf-8'))
const pricing = JSON.parse(fs.readFileSync(path.join(root, 'src/data/pricing.json'), 'utf-8'))
const knownPrices = new Set([...pricing.one_time, ...pricing.monthly, ...pricing.extras].map((p) => p.price))

const errors = []
const fail = (page, msg) => errors.push(`${page}: ${msg}`)
const one = (html, re) => html.match(re)?.[1] ?? ''
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const text = (html) => decode(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ')
const paths = new Set(routes.map((r) => (r.path === '/' ? '/' : `${r.path}/`)))
const inlinks = new Map([...paths].map((p) => [p, new Set()]))
const seen = { title: new Map(), description: new Map(), h1: new Map() }

const walk = (node, visit) => {
  if (Array.isArray(node)) node.forEach((n) => walk(n, visit))
  else if (node && typeof node === 'object') {
    visit(node)
    Object.values(node).forEach((n) => walk(n, visit))
  }
}

for (const r of routes) {
  const p = r.path === '/' ? '/' : `${r.path}/`
  const file = path.join(dist, p, 'index.html')
  if (!fs.existsSync(file)) { fail(p, 'no built page'); continue }
  const html = fs.readFileSync(file, 'utf-8')
  const main = one(html, /<main[^>]*>([\s\S]*)<\/main>/)

  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1]).trim())
  if (h1s.length !== 1) fail(p, `${h1s.length} H1 headings`)
  const values = { title: decode(one(html, /<title>([\s\S]*?)<\/title>/)), description: decode(one(html, /<meta name="description" content="([^"]*)"/)), h1: h1s[0] ?? '' }
  if (values.title !== r.title) fail(p, 'title differs from seo-routes.json')
  if (values.title.length > 65) fail(p, `title is ${values.title.length} characters`)
  if (values.description.length < 110 || values.description.length > 165) fail(p, `description is ${values.description.length} characters`)
  for (const [k, v] of Object.entries(values)) {
    if (!v) fail(p, `empty ${k}`)
    if (seen[k].has(v)) fail(p, `same ${k} as ${seen[k].get(v)}`)
    seen[k].set(v, p)
  }
  if (one(html, /<link rel="canonical" href="([^"]*)"/) !== ORIGIN + p) fail(p, 'wrong canonical')
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) fail(p, 'is noindex')
  if (text(main).split(' ').length < 250) fail(p, `only ${text(main).split(' ').length} words in the HTML`)
  if (html.includes('Loading BM TechX Engine') || html.includes('<div hidden id="S:')) fail(p, 'content is not in place without JavaScript')

  // Structured data
  const types = new Set()
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let data
    try { data = JSON.parse(m[1]) } catch { fail(p, 'invalid JSON-LD'); continue }
    if (data['@context'] !== 'https://schema.org') fail(p, 'JSON-LD without @context')
    walk(data, (n) => {
      if (n['@type']) types.add(n['@type'])
      if (n['@type'] === 'AggregateRating' || n['@type'] === 'Review') fail(p, 'has a rating or review in structured data')
      if (n['@type'] === 'Offer' && !knownPrices.has(n.price)) fail(p, `offer price ${n.price} is not in pricing.json`)
      if (n['@type'] === 'Question') {
        const visible = text(main)
        if (!visible.includes(n.name.replace(/\s+/g, ' ')) || !visible.includes(n.acceptedAnswer.text.replace(/\s+/g, ' '))) fail(p, `FAQ not visible in the HTML: ${n.name}`)
      }
      if (n['@type'] === 'ListItem' && typeof n.item === 'string' && !paths.has(n.item.replace(ORIGIN, ''))) fail(p, `breadcrumb to unknown page ${n.item}`)
    })
  }
  if (!types.has('ProfessionalService')) fail(p, 'no business entity')
  if (p !== '/' && !types.has('BreadcrumbList')) fail(p, 'no BreadcrumbList')
  if (/^\/(services|locations|industries)\/./.test(p) && !types.has('Service')) fail(p, 'no Service schema')
  if (/^\/blog\/./.test(p) && !types.has('BlogPosting')) fail(p, 'no BlogPosting schema')

  // Internal links: must exist and use the final URL (no redirect hop)
  for (const m of html.matchAll(/<a [^>]*href="(\/[^"#?]*)[^"]*"/g)) {
    if (!paths.has(m[1])) fail(p, `links to ${m[1]}, which is not a page or misses its trailing slash`)
    else if (m[1] !== p) inlinks.get(m[1]).add(p)
  }
  for (const m of html.matchAll(/<img (?![^>]*\balt=)[^>]*>/g)) fail(p, `image without alt: ${m[0].slice(0, 80)}`)
}
for (const [p, from] of inlinks) if (from.size < 3) fail(p, `only ${from.size} pages link here`)

const nf = path.join(dist, '404.html')
if (!fs.existsSync(nf)) fail('404.html', 'missing')
else {
  const html = fs.readFileSync(nf, 'utf-8')
  if (!html.includes('content="noindex, follow"')) fail('404.html', 'must be noindex')
  if (html.includes('rel="canonical"')) fail('404.html', 'must not have a canonical')
}
const locs = [...fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf-8').matchAll(/<loc>([^<]*)<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)]
if (locs.length !== routes.length) fail('sitemap.xml', `${locs.length} dated URLs for ${routes.length} pages`)

if (errors.length) {
  console.error(`❌ Built pages: ${errors.length} problem(s)\n` + errors.map((e) => `  - ${e}`).join('\n'))
  process.exit(1)
}
console.log(`✅ Built pages: ${routes.length} pages carry their full content, unique tags, valid structured data and working links without JavaScript`)
