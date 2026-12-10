import { createClient } from "npm:@supabase/supabase-js@2";
import { gerarPixTeste } from "../_shared/pix.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function responderJson(
  dados: unknown,
  opcoes: ResponseInit = {},
): Response {
  const headers = new Headers(opcoes.headers);

  for (const [chave, valor] of Object.entries(corsHeaders)) {
    headers.set(chave, valor);
  }

  return Response.json(dados, {
    ...opcoes,
    headers,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return responderJson(
      { erro: "Método não permitido." },
      { status: 405 },
    );
  }

  try {
    // Verifica a autenticação
    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return responderJson(
        { erro: "Não autorizado." },
        { status: 401 },
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: {
          headers: { Authorization: authorization },
        },
      },
    );

    // Verifica se o usuário é administrador
    const { data: isAdmin, error: erroAdmin } = await supabase.rpc("is_admin");

    if (erroAdmin || isAdmin !== true) {
      return responderJson(
        { erro: "Acesso restrito ao administrador." },
        { status: 403 },
      );
    }

    const { tentativa_id } = await req.json();

    if (
      typeof tentativa_id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        .test(tentativa_id)
    ) {
      return responderJson(
        { erro: "Identificador de teste inválido." },
        { status: 400 },
      );
    }

    // Solicita a cobrança Pix
    const pix = await gerarPixTeste({
      contribuicaoId: tentativa_id,
      valorCentavos: 5000,
    });

    return responderJson({
      sucesso: true,
      ambiente: "teste",
      order_id: pix.orderId,
      pagamento_id: pix.pagamentoId,
      status: pix.status,
      status_detalhe: pix.statusDetalhe,
      valor: pix.valor,
      qr_code: pix.qrCode,
      qr_code_base64: pix.qrCodeBase64,
      ticket_url: pix.ticketUrl,
    });
  } catch (erro) {
    return responderJson(
      {
        erro: erro instanceof Error ? erro.message : "Erro inesperado.",
      },
      { status: 500 },
    );
  }
});