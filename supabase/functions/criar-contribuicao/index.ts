import { createClient } from "npm:@supabase/supabase-js@2";
import { calcularHashRecuperacao } from "../_shared/recuperacao.ts";
import { gerarPixTeste } from "../_shared/pix.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function responder(status: number, body: Record<string, unknown>) {
  return Response.json(body, {
    status,
    headers: { ...corsHeaders, "Cache-Control": "no-store" },
  });
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return responder(405, { erro: "Use o método POST." });
  }

  const tipo = req.headers.get("content-type")?.split(";")[0].trim()
    .toLowerCase();

  if (tipo !== "application/json") {
    return responder(415, { erro: "Envie os dados em JSON." });
  }

  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return responder(400, {
      erro: "O corpo da requisição contém JSON inválido.",
    });
  }

  if (!ehObjeto(body)) {
    return responder(400, { erro: "Informe os dados da contribuição." });
  }

  const tokenHash = await calcularHashRecuperacao(body.recuperacao_token);

  if (!tokenHash) {
    return responder(400, { erro: "Identificador de recuperação inválido." });
  }

  const { tentativa_id, presente_id, nome, email, valor_centavos } = body;

  if (typeof tentativa_id !== "string" || !uuid.test(tentativa_id)) {
    return responder(400, { erro: "Identificador da tentativa inválido." });
  }

  if (typeof presente_id !== "string" || !uuid.test(presente_id)) {
    return responder(400, { erro: "Identificador do presente inválido." });
  }

  if (typeof nome !== "string" || !nome.trim() || nome.trim().length > 120) {
    return responder(400, {
      erro: "Informe seu nome, com até 120 caracteres.",
    });
  }

  if (email != null && typeof email !== "string") {
    return responder(400, { erro: "E-mail inválido." });
  }

  const emailNormalizado = typeof email === "string" ? email.trim() : "";

  if (
    emailNormalizado &&
    (
      emailNormalizado.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)
    )
  ) {
    return responder(400, { erro: "Confira o endereço de e-mail." });
  }

  if (
    typeof valor_centavos !== "number" ||
    !Number.isSafeInteger(valor_centavos) ||
    valor_centavos <= 0 ||
    valor_centavos > 999999999999
  ) {
    return responder(400, {
      erro: "Informe um valor de contribuição válido.",
    });
  }

  try {
    const ambiente = Deno.env.get("MP_AMBIENTE");

    if (ambiente !== "teste") {
      console.error("Ambiente financeiro não configurado.");

      return responder(500, {
        erro: "Sistema financeiro temporariamente indisponível.",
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

    const { data, error } = await supabaseAdmin.rpc(
      "criar_contribuicao_pendente",
      {
        p_tentativa_id: tentativa_id,
        p_presente_id: presente_id,
        p_nome: nome.trim(),
        p_email: emailNormalizado || null,
        p_valor_centavos: valor_centavos,
        p_ambiente: ambiente,
        p_recuperacao_token_hash: tokenHash,
      },
    );

    if (error) {
      if (error.code === "P0001") {
        const mensagensConflito = [
          "Este presente está indisponível.",
          "Esta tentativa já foi utilizada com outros dados.",
          "Esta tentativa já foi utilizada.",
          "Esta tentativa não está mais disponível.",
          "Este presente ainda não possui uma meta válida.",
          "Este presente não possui saldo disponível.",
          "O valor informado ultrapassa o saldo disponível.",
        ];

        if (mensagensConflito.includes(error.message)) {
          return responder(409, {
            erro: error.message,
          });
        }

        if (error.message === "Valor da contribuição inválido.") {
          return responder(400, {
            erro: error.message,
          });
        }
      }

      console.error("Falha na RPC de contribuição:", error.code);

      return responder(500, {
        erro: "Não foi possível confirmar o registro da contribuição.",
      });
    }

    const contribuicaoId = data;

    if (
      typeof contribuicaoId !== "string" ||
      !uuid.test(contribuicaoId)
    ) {
      throw new Error("Identificador da contribuição inválido.");
    }

    // Bloqueia a geração duplicada do pagamento
    const { data: iniciado, error: erroInicio } = await supabaseAdmin.rpc(
      "iniciar_pagamento_contribuicao",
      {
        p_contribuicao_id: contribuicaoId,
        p_ambiente: ambiente,
      },
    );

    if (erroInicio) {
      console.error("Falha ao iniciar pagamento:", erroInicio.code);

      return responder(500, {
        erro: "Não foi possível iniciar o pagamento.",
      });
    }

    if (iniciado !== true) {
      return responder(409, {
        erro:
          "Esta contribuição já foi processada ou não está mais disponível.",
      });
    }

    try {
      // Solicita o Pix ao Mercado Pago
      const pix = await gerarPixTeste({
        contribuicaoId,
        valorCentavos: valor_centavos,
      });

      // Registra os dados do Pix no Supabase
      const { data: registrado, error: erroRegistro } = await supabaseAdmin.rpc(
        "registrar_pix_contribuicao",
        {
          p_contribuicao_id: contribuicaoId,
          p_ambiente: ambiente,
          p_mp_order_id: pix.orderId,
          p_mp_payment_id: pix.pagamentoId,
          p_mp_status: pix.status,
          p_mp_status_detalhe: pix.statusDetalhe,
          p_pix_copia_cola: pix.qrCode,
          p_pix_expira_em: pix.expiraEm,
        },
      );

      if (erroRegistro || registrado !== true) {
        throw new Error("Falha ao registrar os dados do Pix.");
      }

      return responder(200, {
        sucesso: true,
        contribuicao_id: contribuicaoId,
        ambiente: "teste",
        status: "aguardando_pagamento",
        valor: pix.valor,
        qr_code: pix.qrCode,
        qr_code_base64: pix.qrCodeBase64,
        pix_expira_em: pix.expiraEm,
      });
    } catch (erro) {
      console.error(
        "Falha no processamento da contribuição:",
        contribuicaoId,
        erro instanceof Error ? erro.message : "Erro desconhecido",
      );

      return responder(503, {
        erro:
          "Não foi possível concluir a geração do Pix. Não inicie uma nova contribuição enquanto o pagamento estiver em análise.",
        contribuicao_id: contribuicaoId,
        status: "em_processamento",
      });
    }
  } catch {
    return responder(500, {
      erro: "Não foi possível confirmar o registro da contribuição.",
    });
  }
});