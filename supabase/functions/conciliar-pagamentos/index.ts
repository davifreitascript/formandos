import { createClient } from "npm:@supabase/supabase-js@2";
import { conciliarContribuicao } from "../_shared/conciliacao.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json(
      { erro: "Método não permitido." },
      { status: 405 },
    );
  }

  const secret = Deno.env.get("CONCILIACAO_SECRET");
  const secretRecebido = req.headers.get("x-conciliacao-secret");

  if (!secret || secretRecebido !== secret) {
    return Response.json(
      { erro: "Não autorizado." },
      { status: 401 },
    );
  }

  if (Deno.env.get("MP_AMBIENTE") !== "teste") {
    return Response.json(
      { erro: "Ambiente financeiro inválido." },
      { status: 403 },
    );
  }

  try {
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

    const limiteConsulta = new Date(
      Date.now() - 5 * 60 * 1000,
    ).toISOString();

    const { data: contribuicoes, error } = await supabaseAdmin
      .from("contribuicoes")
      .select(`
        id,
        valor,
        status,
        mp_order_id,
        mp_payment_id,
        tentativas_conciliacao
      `)
      .eq("ambiente_pagamento", "teste")
      .eq("status", "aguardando_pagamento")
      .not("mp_order_id", "is", null)
      .not("mp_payment_id", "is", null)
      .or(
        `ultima_conciliacao_em.is.null,ultima_conciliacao_em.lt.${limiteConsulta}`,
      )
      .order("ultima_conciliacao_em", {
        ascending: true,
        nullsFirst: true,
      })
      .order("id", { ascending: true })
      .limit(5);

    if (error) {
      throw new Error("Falha ao buscar contribuições.");
    }

    const resumo = {
      consultadas: 0,
      confirmadas: 0,
      aguardando: 0,
      nao_tratadas: 0,
      erros: 0,
      falhas_registro: 0,
    };

    for (const contribuicao of contribuicoes ?? []) {
      resumo.consultadas++;

      let erroConciliacao: string | null = null;

      try {
        const resultado = await conciliarContribuicao(
          contribuicao,
        );

        switch (resultado.status) {
          case "pago":
            resumo.confirmadas++;
            break;

          case "aguardando_pagamento":
            resumo.aguardando++;
            break;

          default:
            resumo.nao_tratadas++;

            erroConciliacao =
              `Status não tratado: ${resultado.mp_status}/${resultado.mp_status_detalhe}`;

            break;
        }
      } catch (erro) {
        resumo.erros++;

        erroConciliacao = erro instanceof Error
          ? erro.message.slice(0, 500)
          : "Erro desconhecido.";

        console.error("Falha na conciliação:", {
          contribuicao_id: contribuicao.id,
          erro: erroConciliacao,
        });
      }

      const { error: erroAtualizacao } = await supabaseAdmin
        .from("contribuicoes")
        .update({
          ultima_conciliacao_em: new Date().toISOString(),
          tentativas_conciliacao:
            contribuicao.tentativas_conciliacao + 1,
          erro_conciliacao: erroConciliacao,
        })
        .eq("id", contribuicao.id)
        .eq("ambiente_pagamento", "teste")
        .eq(
          "tentativas_conciliacao",
          contribuicao.tentativas_conciliacao,
        );

      if (erroAtualizacao) {
        resumo.falhas_registro++;

        console.error("Falha ao registrar conciliação:", {
          contribuicao_id: contribuicao.id,
          codigo: erroAtualizacao.code,
        });
      }
    }

    console.log("Resumo da conciliação:", resumo);

    return Response.json({
      sucesso: resumo.erros === 0 &&
        resumo.falhas_registro === 0,
      ambiente: "teste",
      ...resumo,
    });
  } catch {
    return Response.json(
      { erro: "Não foi possível executar a conciliação." },
      { status: 500 },
    );
  }
});