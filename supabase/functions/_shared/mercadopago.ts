/// <reference lib="deno.ns" />

import { createClient } from 'npm:@supabase/supabase-js@2'

interface ConexaoMercadoPago {
  formando_id: string
  mp_user_id: string
  access_token: string
  refresh_token: string
  expira_em: string
  ativo: boolean
  renovacao_id: string | null
  renovacao_iniciada_em: string | null
  requer_reconexao: boolean
  ultimo_erro: string | null
}

function obterSupabaseAdmin() {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!url || !key) {
    throw new Error('Configuração do Supabase incompleta.')
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

function paraBase64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
}

function deBase64(texto: string) {
  return Uint8Array.from(
    atob(texto),
    char => char.charCodeAt(0),
  )
}

async function obterChave() {
  const encryptionKey = Deno.env.get('MP_ENCRYPTION_KEY')

  if (!encryptionKey) {
    throw new Error('Chave de criptografia não configurada.')
  }

  const bytes = deBase64(encryptionKey)

  if (bytes.length !== 32) {
    throw new Error('Chave de criptografia inválida.')
  }

  return await crypto.subtle.importKey(
    'raw',
    bytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function criptografarToken(token: string) {
  const chave = await obterChave()
  const iv = crypto.getRandomValues(new Uint8Array(12))

  const resultado = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    chave,
    new TextEncoder().encode(token),
  )

  return `v1:${paraBase64(iv)}:${paraBase64(new Uint8Array(resultado))}`
}

export async function descriptografarToken(token: string) {
  const [versao, ivBase64, dadosBase64] = token.split(':')

  if (versao !== 'v1' || !ivBase64 || !dadosBase64) {
    throw new Error('Formato de token inválido.')
  }

  const chave = await obterChave()

  const resultado = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: deBase64(ivBase64),
    },
    chave,
    deBase64(dadosBase64),
  )

  return new TextDecoder().decode(resultado)
}



async function obterConexao(
  formandoId: string,
): Promise<ConexaoMercadoPago> {
  const admin = obterSupabaseAdmin()

  const { data, error } = await admin
    .rpc('obter_conexao_mercadopago', {
      p_formando_id: formandoId,
    })
    .maybeSingle()
    .overrideTypes<ConexaoMercadoPago, { merge: false }>()

  if (error) {
    throw new Error('Não foi possível consultar a conexão.')
  }

  if (!data) {
    throw new Error(
      'A conexão com o Mercado Pago está indisponível.',
    )
  }

  return data
}



function precisaRenovar(expiraEm: string) {
  const expiracao = new Date(expiraEm).getTime()
  const agora = Date.now()
  const margem = 5 * 60 * 1000

  if (!Number.isFinite(expiracao)) {
    throw new Error('Data de expiração inválida.')
  }

  return expiracao <= agora + margem
}


async function solicitarRenovacao(refreshToken: string) {
  const clientId = Deno.env.get('MP_CLIENT_ID')
  const clientSecret = Deno.env.get('MP_CLIENT_SECRET')

  if (!clientId || !clientSecret) {
    throw new Error('Credenciais do Mercado Pago não configuradas.')
  }

  const resposta = await fetch(
    'https://api.mercadopago.com/oauth/token',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!resposta.ok) {
    console.error(
      'Falha na renovação Mercado Pago. HTTP:',
      resposta.status,
    )

    throw new Error('Não foi possível renovar a conexão.')
  }

  const dados = await resposta.json()

  if (
    typeof dados.access_token !== 'string' ||
    !dados.access_token ||
    typeof dados.refresh_token !== 'string' ||
    !dados.refresh_token ||
    !Number.isSafeInteger(dados.expires_in) ||
    dados.expires_in <= 0
  ) {
    throw new Error('Resposta de renovação inválida.')
  }

  return {
    accessToken: dados.access_token as string,
    refreshToken: dados.refresh_token as string,
    expiraEm: new Date(
      Date.now() + dados.expires_in * 1000,
    ).toISOString(),
  }
}

export async function obterAccessToken(formandoId: string) {
  const admin = obterSupabaseAdmin()
  const conexao = await obterConexao(formandoId)

  
if (conexao.renovacao_id) {
  const { data: recuperado, error: erroRecuperacao } =
    await admin.rpc('recuperar_renovacao_mercadopago', {
      p_formando_id: formandoId,
    })

  if (erroRecuperacao) {
    throw new Error('Não foi possível verificar a renovação.')
  }

  if (recuperado === true) {
    throw new Error(
      'A renovação foi interrompida. Reconecte sua conta Mercado Pago.',
    )
  }

  throw new Error(
    'A conexão está em renovação ou foi alterada. Tente novamente.',
  )
}


  if (!precisaRenovar(conexao.expira_em)) {
    return await descriptografarToken(conexao.access_token)
  }

  const renovacaoId = crypto.randomUUID()

  const { data: autorizado, error: erroBloqueio } = await admin.rpc(
    'iniciar_renovacao_mercadopago',
    {
      p_formando_id: formandoId,
      p_renovacao_id: renovacaoId,
    },
  )

  if (erroBloqueio) {
    throw new Error('Não foi possível iniciar a renovação.')
  }

  if (autorizado !== true) {
    throw new Error('A conexão foi alterada. Tente novamente.')
  }

  try {
    const conexaoAtual = await obterConexao(formandoId)

    if (conexaoAtual.renovacao_id !== renovacaoId) {
      throw new Error('A renovação não está mais disponível.')
    }

    const refreshToken = await descriptografarToken(
      conexaoAtual.refresh_token,
    )

    const novosTokens = await solicitarRenovacao(refreshToken)

    const accessTokenCriptografado = await criptografarToken(
      novosTokens.accessToken,
    )

    const refreshTokenCriptografado = await criptografarToken(
      novosTokens.refreshToken,
    )

    const { data: finalizado, error: erroFinalizacao } = await admin.rpc(
      'finalizar_renovacao_mercadopago',
      {
        p_formando_id: formandoId,
        p_renovacao_id: renovacaoId,
        p_access_token: accessTokenCriptografado,
        p_refresh_token: refreshTokenCriptografado,
        p_expira_em: novosTokens.expiraEm,
      },
    )

    if (erroFinalizacao || finalizado !== true) {
      throw new Error('Não foi possível salvar a renovação.')
    }

    return novosTokens.accessToken

  } catch {
    const { error: erroFalha } = await admin.rpc(
      'falhar_renovacao_mercadopago',
      {
        p_formando_id: formandoId,
        p_renovacao_id: renovacaoId,
      },
    )

    if (erroFalha) {
      console.error('Não foi possível registrar a falha de renovação.')
    }

    throw new Error(
      'Não foi possível renovar a conexão com o Mercado Pago.',
    )
  }
}