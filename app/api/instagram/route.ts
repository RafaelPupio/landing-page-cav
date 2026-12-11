import { obterFeed } from '@/lib/instagram'
export const dynamic = 'force-dynamic'
export async function GET() {
  const feed = await obterFeed()
  return Response.json(feed, { headers: { 'Cache-Control': feed.pendente ? 'no-store' : 'public, max-age=60, s-maxage=60' } })
}
