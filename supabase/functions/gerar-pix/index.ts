import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function responderJson(
  dados: unknown,
  opcoes: ResponseInit = {}
): Response {
  const headers = new Headers(opcoes.headers)

  for (const [chave, valor] of Object.entries(corsHeaders)) {
    headers.set(chave, valor)
  }

  return Response.json(dados, {
    ...opcoes,
    headers,
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    })
  }

  if (req.method !== 'POST') {
    return responderJson(
      { erro: 'Método não permitido.' },
      { status: 405 }
    )
  }

  try {
    // Credenciais do ambiente de teste
    const accessToken = Deno.env.get('MP_TEST_ACCESS_TOKEN')

    if (!accessToken) {
      throw new Error('Access Token de teste não configurado.')
    }

    // Verifica a autenticação
    const authorization = req.headers.get('Authorization')

    if (!authorization?.startsWith('Bearer ')) {
      return responderJson(
        { erro: 'Não autorizado.' },
        { status: 401 }
      )
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: authorization },
        },
      }
    )

    // Verifica se o usuário é administrador
    const { data: isAdmin, error: erroAdmin } =
      await supabase.rpc('is_admin')

    if (erroAdmin || isAdmin !== true) {
      return responderJson(
        { erro: 'Acesso restrito ao administrador.' },
        { status: 403 }
      )
    }

    const { tentativa_id } = await req.json()

    if (
      typeof tentativa_id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tentativa_id)
    ) {
      return responderJson(
        { erro: 'Identificador de teste inválido.' },
        { status: 400 }
      )
    }

    // Solicita a cobrança Pix
    const resposta = await fetch(
      'https://api.mercadopago.com/v1/orders',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Idempotency-Key': tentativa_id,
        },
        body: JSON.stringify({
          type: 'online',
          external_reference: tentativa_id,
          processing_mode: 'automatic',
          total_amount: '50.00',
          payer: {
            email: 'test_payer@example.com',
            first_name: 'APRO',
          },
          transactions: {
            payments: [
              {
                amount: '50.00',
                payment_method: {
                  id: 'pix',
                  type: 'bank_transfer',
                },
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    )

    const pagamento = await resposta.json()

    if (!resposta.ok) {
      return responderJson(
        {
          erro: 'Mercado Pago recusou a solicitação.',
          codigo: pagamento.error,
          mensagem: pagamento.message,
          causas: pagamento.cause,
        },
        { status: 502 }
      )
    }

    const transacao = pagamento.transactions?.payments?.[0]
    const pix = transacao?.payment_method

    return responderJson({
      sucesso: true,
      ambiente: 'teste',
      order_id: pagamento.id,
      pagamento_id: transacao?.id,
      status: pagamento.status,
      status_detalhe: pagamento.status_detail,
      valor: pagamento.total_amount,
      qr_code: pix?.qr_code ?? null,
      qr_code_base64: pix?.qr_code_base64 ?? null,
      ticket_url: pix?.ticket_url ?? null,
    })

  } catch (erro) {
    return responderJson(
      {
        erro: erro instanceof Error
          ? erro.message
          : 'Erro inesperado.',
      },
      { status: 500 }
    )
  }
})