// Runs after `vite build` and `vite build --ssr`. For every route in src/data/seo-routes.json it
// writes dist/<route>/index.html with that page's own title, description, canonical, social tags
// AND its full content (headings, text, prices, FAQs, structured data), rendered from the same
// React components. Search engines and AI crawlers read everything without running JavaScript;
// visitors get the page at once and React attaches to it (src/main.tsx).
// It also writes 404.html, sitemap.xml and llms.txt.
import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const ssrDir = path.join(root, 'dist-ssr')
const ORIGIN = 'https://bmtechx.in'
const read = (p) => fs.readFileSync(path.join(root, p), 'utf-8')
const routes = JSON.parse(read('src/data/seo-routes.json'))
const pricing = JSON.parse(read('src/data/pricing.json'))
const site = JSON.parse(read('src/data/site.json'))
const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf-8')
const { render, POSTS } = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href)

const urlOf = (p) => (p === '/' ? `${ORIGIN}/` : `${ORIGIN}${p}/`)
const postOf = (p) => POSTS.find((x) => `/blog/${x.slug}` === p)
const lastmodOf = (r) => {
  const post = postOf(r.path)
  return post ? post.updated ?? post.date : r.lastmod
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const swap = (html, re, replacement) => {
  if (!re.test(html)) throw new Error(`prerender-meta: pattern not found: ${re}`)
  return html.replace(re, () => replacement)
}
const setMeta = (html, attr, key, value) =>
  swap(html, new RegExp(`<meta ${attr}="${key}" content="[^"]*"`), `<meta ${attr}="${key}" content="${esc(value)}"`)

const fill = (html, body, dataPath) => {
  // The full page is in the HTML now, so the short <noscript> summary is not needed
  html = swap(html, /\s*<noscript>[\s\S]*?<\/noscript>/, '')
  return swap(html, /<div id="root"><\/div>/, `<div id="root" data-path="${dataPath}">${body}</div>`)
}

for (const r of routes) {
  const url = urlOf(r.path)
  let html = shell
  html = swap(html, /<title>.*?<\/title>/s, `<title>${esc(r.title)}</title>`)
  html = setMeta(html, 'name', 'description', r.description)
  html = swap(html, /<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`)
  html = setMeta(html, 'property', 'og:title', r.title)
  html = setMeta(html, 'property', 'og:description', r.description)
  html = setMeta(html, 'property', 'og:url', url)
  html = setMeta(html, 'name', 'twitter:title', r.title)
  html = setMeta(html, 'name', 'twitter:description', r.description)
  const post = postOf(r.path)
  if (post) {
    html = setMeta(html, 'property', 'og:type', 'article')
    html = swap(html, /<meta property="og:locale"/, `<meta property="article:published_time" content="${post.date}" />\n    <meta property="article:modified_time" content="${post.updated ?? post.date}" />\n    <meta property="og:locale"`)
    if (post.hero) {
      const img = `${post.hero.src}?auto=format&fit=crop&w=1200&h=630&q=75`
      html = setMeta(html, 'property', 'og:image', img)
      html = setMeta(html, 'property', 'og:image:alt', post.hero.alt)
      html = setMeta(html, 'name', 'twitter:image', img)
    }
  }
  // Rendered with the trailing slash, exactly as visitors open it
  html = fill(html, await render(r.path === '/' ? '/' : `${r.path}/`), r.path)
  const dir = path.join(dist, r.path)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), html)
}

// 404 page: own title, noindex, no canonical
let notFound = swap(shell, /<title>.*?<\/title>/s, '<title>Page Not Found (404) | BM TechX</title>')
notFound = setMeta(notFound, 'name', 'robots', 'noindex, follow')
notFound = swap(notFound, /\s*<link rel="canonical"[^>]*>/, '')
fs.writeFileSync(path.join(dist, '404.html'), fill(notFound, await render('/404/'), '404'))

// Sitemap from the same list. lastmod is the real last content change (seo-routes.json, or the
// article's own date), not the build date: search engines ignore dates that always say "today".
const urls = routes
  .map((r) => `  <url>\n    <loc>${urlOf(r.path)}</loc>\n    <lastmod>${lastmodOf(r)}</lastmod>\n  </url>`)
  .join('\n')
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap)
fs.writeFileSync(path.join(root, 'public', 'sitemap.xml'), sitemap)

// llms.txt: a plain-text map of the site for AI assistants that look for one.
// Google does not use it for ranking, so it is a convenience, not an SEO lever.
const inr = (n) => '₹' + Number(n).toLocaleString('en-IN')
const priced = [...pricing.one_time, ...pricing.monthly, ...pricing.extras].filter((i) => typeof i.price === 'number')
const unit = (i) => (i.period === 'month' || i.unit === 'month' ? ' a month' : i.unit === 'package' ? ' per package' : '')
const a = site.entity.registered_address
const section = (title, test) =>
  `## ${title}\n\n${routes.filter((r) => test(r.path)).map((r) => `- [${r.title.replace(/ \| BM TechX$/, '')}](${urlOf(r.path)}): ${r.description}`).join('\n')}\n`
const llms = `# BM TechX

> ${site.brand.description_30w}

- Legal entity: ${site.entity.legal_name} (CIN ${site.entity.cin})
- Office: ${a.street}, ${a.locality} ${a.postal_code}, India
- Phone and WhatsApp: ${site.contact.whatsapp.display}
- Email: ${site.contact.email}
- Hours: Monday to Saturday, 10:00 to 19:00 IST
- Service area: ${site.service_area.join(', ')}

## Published prices (excluding ${pricing.gst_percent}% GST, last updated ${pricing.last_updated})

${priced.map((i) => `- ${i.name}: ${inr(i.price)}${unit(i)}`).join('\n')}
${pricing.quote_only.map((i) => `- ${i.name}: price on request`).join('\n')}

${section('Company', (p) => ['/', '/services', '/pricing', '/about', '/work', '/contact'].includes(p))}
${section('Services', (p) => p.startsWith('/services/'))}
${section('Industries', (p) => p.startsWith('/industries/'))}
${section('Locations', (p) => p.startsWith('/locations/'))}
${section('Guides', (p) => p.startsWith('/blog'))}`
fs.writeFileSync(path.join(dist, 'llms.txt'), llms)

fs.rmSync(ssrDir, { recursive: true, force: true })
console.log(`prerender-meta: wrote ${routes.length} full pages, 404.html, sitemap.xml and llms.txt`)
