import { createClient } from "npm:@supabase/supabase-js@2";

interface Contribuicao {
  id: string;
  valor: number | string;
  status: string;
  mp_order_id: string;
  mp_payment_id: string;
}

export async function conciliarContribuicao(
  contribuicao: Contribuicao,
) {
  const ambiente = Deno.env.get("MP_AMBIENTE");
  const accessToken = Deno.env.get("MP_TEST_ACCESS_TOKEN");

  if (ambiente !== "teste" || !accessToken) {
    throw new Error("Ambiente financeiro indisponível.");
  }

  if (
    !/^ORDTST[A-Z0-9]+$/.test(contribuicao.mp_order_id)
  ) {
    throw new Error("Identificador da ordem inválido.");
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

  // Consultar a ordem no Mercado Pago
  const resposta = await fetch(
    `https://api.mercadopago.com/v1/orders/${
      encodeURIComponent(contribuicao.mp_order_id)
    }`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(10000),
    },
  );

  if (!resposta.ok) {
    throw new Error(
      `Falha na consulta ao Mercado Pago: ${resposta.status}`,
    );
  }

  const ordem = await resposta.json();
  const pagamento = ordem.transactions?.payments?.[0];

  const valorEsperado = Number(contribuicao.valor).toFixed(2);

  // Validar os dados financeiros
  if (
    ordem.id !== contribuicao.mp_order_id ||
    ordem.external_reference !== contribuicao.id ||
    ordem.transactions?.payments?.length !== 1 ||
    pagamento?.id !== contribuicao.mp_payment_id ||
    pagamento?.payment_method?.id !== "pix" ||
    ordem.total_amount !== valorEsperado ||
    pagamento?.amount !== valorEsperado
  ) {
    throw new Error("Dados financeiros incompatíveis.");
  }

  // Pagamento confirmado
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
      throw new Error("Valor do pagamento inválido.");
    }

    const { data, error } = await supabaseAdmin.rpc(
      "confirmar_pagamento_contribuicao",
      {
        p_contribuicao_id: contribuicao.id,
        p_ambiente: "teste",
        p_mp_order_id: ordem.id,
        p_mp_payment_id: pagamento.id,
        p_valor_centavos: valorCentavos,
        p_mp_status: pagamento.status,
        p_mp_status_detalhe: pagamento.status_detail,
      },
    );

    if (error || data !== true) {
      throw new Error("Falha na confirmação do pagamento.");
    }

    return {
      status: "pago",
      mp_status: pagamento.status,
      mp_status_detalhe: pagamento.status_detail,
    };
  }

  // Pagamento ainda aguardando transferência
  if (
    pagamento.status === "action_required" &&
    pagamento.status_detail === "waiting_transfer"
  ) {
    return {
      status: "aguardando_pagamento",
      mp_status: pagamento.status,
      mp_status_detalhe: pagamento.status_detail,
    };
  }

  // Outros estados ainda não implementados
  return {
    status: "nao_tratado",
    mp_status: pagamento.status,
    mp_status_detalhe: pagamento.status_detail,
  };
}