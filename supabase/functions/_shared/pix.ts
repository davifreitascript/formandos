interface DadosPixTeste {
    contribuicaoId: string;
    valorCentavos: number;
}

export async function gerarPixTeste({
    contribuicaoId,
    valorCentavos,
}: DadosPixTeste) {
    if (Deno.env.get("MP_AMBIENTE") !== "teste") {
        throw new Error("Operação permitida somente em teste.");
    }

    const accessToken = Deno.env.get("MP_TEST_ACCESS_TOKEN");

    if (!accessToken) {
        throw new Error("Credencial de teste não configurada.");
    }

    if (
        !Number.isSafeInteger(valorCentavos) ||
        valorCentavos <= 0
    ) {
        throw new Error("Valor do pagamento inválido.");
    }

    const valor = (valorCentavos / 100).toFixed(2);

    const resposta = await fetch(
        "https://api.mercadopago.com/v1/orders",
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
                "X-Idempotency-Key": contribuicaoId,
            },
            body: JSON.stringify({
                type: "online",
                processing_mode: "automatic",
                external_reference: contribuicaoId,
                total_amount: valor,

                payer: {
                    email: "test_payer@example.com",
                    first_name: "APRO",
                },

                transactions: {
                    payments: [
                        {
                            amount: valor,
                            expiration_time: "PT30M",
                            payment_method: {
                                id: "pix",
                                type: "bank_transfer",
                            },
                        },
                    ],
                },
            }),
            signal: AbortSignal.timeout(15000),
        },
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
        console.error("Falha na geração do Pix:", resposta.status);

        throw new Error("Não foi possível gerar o Pix.");
    }

    const pagamento = dados.transactions?.payments?.[0];
    const pix = pagamento?.payment_method;

    const expiracao = pagamento?.date_of_expiration;

    if (
        typeof expiracao !== "string" ||
        !Number.isFinite(Date.parse(expiracao)) ||
        Date.parse(expiracao) <= Date.now()
    ) {
        throw new Error("Data de expiração do Pix inválida.");
    }

    console.info("Diagnóstico da expiração do Pix:", {
        ordem_criada_em: dados.created_date ?? null,
        ordem_expiracao: dados.expiration_time ?? null,
        pagamento_criado_em: pagamento?.created_date ?? null,
        pagamento_expiracao: pagamento?.expiration_time ?? null,
        pagamento_data_expiracao: pagamento?.date_of_expiration ?? null,
        pagamento_status: pagamento?.status ?? null,
        pagamento_status_detalhe: pagamento?.status_detail ?? null,
    });

    if (
        typeof dados.id !== "string" ||
        !dados.id.startsWith("ORDTST") ||
        dados.external_reference !== contribuicaoId ||
        dados.total_amount !== valor ||
        dados.transactions?.payments?.length !== 1 ||
        typeof pagamento?.id !== "string" ||
        pagamento.amount !== valor ||
        pagamento.status !== "action_required" ||
        pagamento.status_detail !== "waiting_transfer" ||
        typeof pix?.qr_code !== "string" ||
        !pix.qr_code.trim()
    ) {
        throw new Error("Resposta inesperada do Mercado Pago.");
    }

    return {
        orderId: dados.id,
        pagamentoId: pagamento.id,
        status: pagamento.status,
        statusDetalhe: pagamento.status_detail,
        qrCode: pix.qr_code,
        qrCodeBase64: pix.qr_code_base64 ?? null,
        ticketUrl: pix.ticket_url ?? null,
        expiraEm: new Date(expiracao).toISOString(),
        valor,
    }
}
