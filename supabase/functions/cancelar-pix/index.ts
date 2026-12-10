import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return Response.json(
        { erro: "Método não permitido." },
        { status: 405 },
      );
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization) {
      return Response.json(
        { erro: "Não autorizado." },
        { status: 401 },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;

    const supabase = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: {
          headers: { Authorization: authorization },
        },
      },
    );

    const token = authorization.replace(/^Bearer\s+/i, "").trim();

    const { data: { user }, error: erroUsuario } = await supabase.auth.getUser(
      token,
    );

    if (erroUsuario) {
      console.error("Erro de autenticação:", {
        mensagem: erroUsuario.message,
        codigo: erroUsuario.code,
        status: erroUsuario.status,
      });
    }

    if (erroUsuario || !user) {
      return Response.json(
        { erro: "Sessão inválida." },
        { status: 401 },
      );
    }

    const { data: isAdmin, error: erroAdmin } = await supabase.rpc("is_admin");

    if (erroAdmin || isAdmin !== true) {
      return Response.json(
        { erro: "Acesso restrito." },
        { status: 403 },
      );
    }

    const ambiente = Deno.env.get("MP_AMBIENTE");
    const accessToken = Deno.env.get("MP_TEST_ACCESS_TOKEN");

    if (ambiente !== "teste" || !accessToken) {
      return Response.json(
        { erro: "Operação permitida somente em teste." },
        { status: 403 },
      );
    }

    const body = await req.json().catch(() => null);
    const contribuicao_id = body?.contribuicao_id;

    if (
      typeof contribuicao_id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(contribuicao_id)
    ) {
      return Response.json(
        { erro: "Identificador inválido." },
        { status: 400 },
      );
    }

    const supabaseAdmin = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: contribuicao, error } = await supabaseAdmin
      .from("contribuicoes")
      .select("id, status, mp_order_id")
      .eq("id", contribuicao_id)
      .eq("ambiente_pagamento", "teste")
      .maybeSingle();

    if (error || !contribuicao) {
      return Response.json(
        { erro: "Contribuição indisponível." },
        { status: 404 },
      );
    }

    if (
      contribuicao.status !== "aguardando_pagamento" ||
      !/^ORDTST[A-Z0-9]+$/.test(contribuicao.mp_order_id ?? "")
    ) {
      return Response.json(
        { erro: "Contribuição não pode ser cancelada." },
        { status: 409 },
      );
    }

    const resposta = await fetch(
      `https://api.mercadopago.com/v1/orders/${
        encodeURIComponent(contribuicao.mp_order_id)
      }/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": `cancel-${contribuicao.id}`,
        },
        signal: AbortSignal.timeout(15000),
      },
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      console.error("Falha no cancelamento:", {
        status_http: resposta.status,
        codigo: dados.errors?.[0]?.code ?? dados.code,
        mensagem: dados.errors?.[0]?.message ?? dados.message,
      });

      return Response.json(
        {
          erro: "Mercado Pago não confirmou o cancelamento.",
          codigo: resposta.status,
        },
        { status: 422 },
      );
    }

    const pagamento = dados.transactions?.payments?.[0];

    const resultado = {
      contribuicao_id: contribuicao.id,
      order_id: dados.id,
      ordem_status: dados.status,
      ordem_status_detalhe: dados.status_detail,
      pagamento_status: pagamento?.status,
      pagamento_status_detalhe: pagamento?.status_detail,
    };

    console.log("Resposta do cancelamento:", resultado);

    return Response.json(resultado);
  } catch {
    return Response.json(
      { erro: "Não foi possível concluir o cancelamento." },
      { status: 500 },
    );
  }
});
