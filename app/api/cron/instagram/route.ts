import { timingSafeEqual } from 'node:crypto'
import { sincronizar } from '@/lib/instagram'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  const recebido = request.headers.get('authorization') || ''
  const esperado = `Bearer ${segredo}`
  if (!segredo || Buffer.byteLength(recebido) !== Buffer.byteLength(esperado) || !timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado))) {
    return new Response(null, { status: 401 })
  }
  try {
    await sincronizar()
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    console.error('Instagram: sincronização falhou; verificar autorização e armazenamento privados.')
    return Response.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
