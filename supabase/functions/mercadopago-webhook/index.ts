import { createClient } from "npm:@supabase/supabase-js@2";

function responder(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status });
}

async function validarAssinatura(
  req: Request,
  orderId: string,
  secret: string,
) {
  const assinatura = req.headers.get("x-signature");
  const requestId = req.headers.get("x-request-id");

  if (!assinatura || !requestId) return false;

  const partes = new URLSearchParams(
    assinatura.replaceAll(",", "&").replaceAll(" ", ""),
  );

  const ts = partes.get("ts");
  const v1 = partes.get("v1");

  if (!ts || !/^\d+$/.test(ts) || !v1 || !/^[a-f0-9]{64}$/i.test(v1)) {
    return false;
  }

  const manifest = `id:${orderId};request-id:${requestId};ts:${ts};`;

  const encoder = new TextEncoder();

  const chave = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  const hashRecebido = Uint8Array.from(
    v1.match(/.{2}/g)!,
    (byte) => parseInt(byte, 16),
  );

  return await crypto.subtle.verify(
    "HMAC",
    chave,
    hashRecebido,
    encoder.encode(manifest),
  );
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return responder(405, {
      erro: "Método não permitido.",
    });
  }

  try {
    const secret = Deno.env.get("MP_WEBHOOK_SECRET");
    const accessToken = Deno.env.get("MP_TEST_ACCESS_TOKEN");
    const ambiente = Deno.env.get("MP_AMBIENTE");

    if (!secret || !accessToken || ambiente !== "teste") {
      return responder(500, {
        erro: "Webhook indisponível.",
      });
    }

    const url = new URL(req.url);
    const orderId = url.searchParams.get("data.id");

    if (!orderId || !/^ORDTST[A-Z0-9]+$/.test(orderId)) {
      return responder(400, {
        erro: "Identificador da ordem inválido.",
      });
    }

    // Valida a autenticidade da notificação.
    const assinaturaValida = await validarAssinatura(
      req,
      orderId,
      secret,
    );

    if (!assinaturaValida) {
      console.warn("Falha na validação da assinatura:", {
        possui_assinatura: req.headers.has("x-signature"),
        possui_request_id: req.headers.has("x-request-id"),
        order_id: orderId,
      });

      return responder(401, {
        erro: "Assinatura inválida.",
      });
    }

    const body = await req.json().catch(() => null);

    if (
      body?.type !== "order" ||
      body?.data?.id !== orderId ||
      body?.live_mode !== false
    ) {
      return responder(400, {
        erro: "Notificação inválida.",
      });
    }

    // Consulta a ordem diretamente no Mercado Pago.
    const resposta = await fetch(
      `https://api.mercadopago.com/v1/orders/${encodeURIComponent(orderId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        signal: AbortSignal.timeout(10000),
      },
    );

    if (!resposta.ok) {
      console.error(
        "Falha ao consultar ordem:",
        resposta.status,
      );

      return responder(502, {
        erro: "Não foi possível consultar a ordem.",
      });
    }

    const ordem = await resposta.json();
    const pagamento = ordem.transactions?.payments?.[0];

    if (
      ordem.id !== orderId ||
      ordem.transactions?.payments?.length !== 1 ||
      !pagamento?.id ||
      pagamento.payment_method?.id !== "pix"
    ) {
      return responder(422, {
        erro: "Dados da ordem incompatíveis.",
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    // Localiza a contribuição correspondente.
    const { data: contribuicao, error } = await supabaseAdmin
      .from("contribuicoes")
      .select("id, valor, status, mp_payment_id")
      .eq("mp_order_id", orderId)
      .eq("ambiente_pagamento", "teste")
      .maybeSingle();

    if (error) {
      return responder(500, {
        erro: "Falha ao consultar contribuição.",
      });
    }

    if (!contribuicao) {
      return responder(503, {
        erro: "Contribuição ainda não localizada.",
      });
    }

    // Confere os identificadores e valores.
    const valorEsperado = Number(contribuicao.valor).toFixed(2);

    if (
      ordem.external_reference !== contribuicao.id ||
      pagamento.id !== contribuicao.mp_payment_id ||
      ordem.total_amount !== valorEsperado ||
      pagamento.amount !== valorEsperado
    ) {
      console.error("Divergência nos dados financeiros.");

      return responder(422, {
        erro: "Dados financeiros incompatíveis.",
      });
    }

    // Diagnóstico temporário.
    console.log("Webhook validado:", {
      contribuicao_id: contribuicao.id,
      order_id: orderId,
      ordem_status: ordem.status,
      ordem_status_detalhe: ordem.status_detail,
      pagamento_status: pagamento.status,
      pagamento_status_detalhe: pagamento.status_detail,
      valor: pagamento.amount,
    });

    // Verifica se o pagamento foi confirmado.
    if (
      ordem.status === "processed" &&
      pagamento.status === "processed" &&
      pagamento.status_detail === "accredited"
    ) {
      const valorCentavos = Math.round(
        Number(pagamento.amount) * 100,
      );

      if (
        !Number.isSafeInteger(valorCentavos) ||
        valorCentavos <= 0
      ) {
        return responder(422, {
          erro: "Valor do pagamento inválido.",
        });
      }

      const { data: confirmado, error: erroConfirmacao } = await supabaseAdmin
        .rpc(
          "confirmar_pagamento_contribuicao",
          {
            p_contribuicao_id: contribuicao.id,
            p_ambiente: "teste",
            p_mp_order_id: orderId,
            p_mp_payment_id: pagamento.id,
            p_valor_centavos: valorCentavos,
            p_mp_status: pagamento.status,
            p_mp_status_detalhe: pagamento.status_detail,
          },
        );

      if (erroConfirmacao || confirmado !== true) {
        console.error(
          "Falha na confirmação do pagamento:",
          erroConfirmacao?.code,
        );

        return responder(503, {
          erro: "Não foi possível confirmar o pagamento.",
        });
      }

      console.log("Pagamento confirmado:", contribuicao.id);

      return responder(200, {
        sucesso: true,
        status: "pago",
      });
    }

    // Reconhece notificações de pagamentos ainda pendentes.
    if (
      pagamento.status === "action_required" &&
      pagamento.status_detail === "waiting_transfer"
    ) {
      return responder(200, {
        sucesso: true,
        status: "aguardando_pagamento",
      });
    }

    // Outros estados serão tratados posteriormente.
    return responder(503, {
      erro: "Status de pagamento ainda não tratado.",
    });
  } catch {
    console.error("Falha no processamento do webhook.");

    return responder(500, {
      erro: "Falha no processamento da notificação.",
    });
  }
});
