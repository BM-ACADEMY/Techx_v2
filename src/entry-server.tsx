import { StrictMode } from 'react'
import { prerenderToNodeStream } from 'react-dom/static'
import { StaticRouter } from 'react-router-dom'
import App from './App.tsx'

export { POSTS } from '@/data/posts'

/** Full HTML of one page, used only at build time by scripts/prerender-meta.js. */
export async function render(url: string): Promise<string> {
  const errors: unknown[] = []
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
    // Keep every section in document order instead of streaming large ones in at the end by script
    { progressiveChunkSize: Number.POSITIVE_INFINITY, onError: (e) => void errors.push(e) },
  )
  let html = ''
  for await (const chunk of prelude as unknown as AsyncIterable<string>) html += chunk
  if (errors.length) throw errors[0]
  return html
}
