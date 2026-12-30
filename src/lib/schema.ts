import { getPlanById } from '@/data/dataLayer'
import { ORG_ID } from '@/components/JsonLd'

const ORIGIN = 'https://bmtechx.in'

/** BreadcrumbList from [name, path] pairs. Home is added automatically. */
export const breadcrumbSchema = (...trail: [name: string, path: string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: ([['Home', '/'], ...trail] as [string, string][]).map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: ORIGIN + path,
  })),
})

/** OfferCatalog built from pricing.json, so structured data can never show a different price from the page. */
export const offerCatalog = (name: string, planIds: string[]) => ({
  '@type': 'OfferCatalog',
  name,
  itemListElement: planIds.flatMap((id) => {
    const plan = getPlanById(id)
    if (!plan || typeof plan.price !== 'number') return []
    const monthly = ('period' in plan && plan.period === 'month') || ('unit' in plan && plan.unit === 'month')
    return [
      {
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: plan.name,
          ...(plan.includes?.length ? { description: plan.includes.join('. ') + '.' } : {}),
        },
        price: plan.price,
        priceCurrency: 'INR',
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price: plan.price,
          priceCurrency: 'INR',
          valueAddedTaxIncluded: false,
          ...(monthly ? { unitCode: 'MON', unitText: 'month' } : {}),
        },
      },
    ]
  }),
})

interface ServiceInput {
  path: string
  name: string
  description: string
  cities?: string[]
  catalogName: string
  planIds: string[]
}

/** Service provided by BM TechX, with its published prices. */
export const serviceSchema = ({ path, name, description, cities, catalogName, planIds }: ServiceInput) => ({
  '@type': 'Service',
  '@id': `${ORIGIN}${path}#service`,
  name,
  description,
  url: ORIGIN + path,
  provider: { '@id': ORG_ID },
  areaServed: cities
    ? cities.map((c) => ({ '@type': 'City', name: c }))
    : [{ '@type': 'City', name: 'Puducherry' }, { '@type': 'State', name: 'Tamil Nadu' }],
  hasOfferCatalog: offerCatalog(catalogName, planIds),
})

export const graph = (...nodes: object[]) => ({ '@context': 'https://schema.org', '@graph': nodes })
