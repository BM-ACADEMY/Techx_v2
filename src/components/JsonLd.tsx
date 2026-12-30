/** The one business entity. Its full facts are in index.html, which is the shell of every page. */
export const ORG_ID = 'https://bmtechx.in/#organization'

/**
 * Structured data as part of the page HTML (no effect), so it is in the prerendered file and
 * readable by crawlers that do not run JavaScript. Place it as the LAST child of a container
 * that uses space-y-*, so it never adds spacing.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  )
}
