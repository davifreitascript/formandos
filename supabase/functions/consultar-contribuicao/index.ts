import { createClient } from 'npm:@supabase/supabase-js@2'
import { calcularHashRecuperacao } from '../_shared/recuperacao.ts'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}

function responder(status: number, body: unknown) {
  return Response.json(body, { status, headers })
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

Deno.serve(async req => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers })
  }

  if (req.method !== 'POST') {
    return responder(405, { erro: 'Use o método POST.' })
  }

  try {
    const body = await req.json().catch(() => null)
    const id = body?.contribuicao_id
    const hash = await calcularHashRecuperacao(body?.recuperacao_token)

    if (typeof id !== 'string' || !uuid.test(id) || !hash) {
      return responder(400, { erro: 'Dados de recuperação inválidos.' })
    }

    const ambiente = Deno.env.get('MP_AMBIENTE')
    if (ambiente !== 'teste' && ambiente !== 'producao') {
      return responder(500, { erro: 'Ambiente financeiro indisponível.' })
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    )

    const { data, error } = await admin
      .rpc('consultar_contribuicao_segura', {
        p_contribuicao_id: id,
        p_recuperacao_token_hash: hash,
        p_ambiente: ambiente,
      })
      .maybeSingle()

    if (error) {
      console.error('Erro ao consultar contribuição:', error.code)
      return responder(500, { erro: 'Não foi possível consultar a contribuição.' })
    }

    if (!data) {
      return responder(404, { erro: 'Contribuição não encontrada para esta tentativa.' })
    }

    return responder(200, data)
  } catch {
    return responder(500, { erro: 'Consulta temporariamente indisponível.' })
  }
})