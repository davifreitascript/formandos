
import { useRef, useState, type FormEvent } from 'react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { ContribuicaoPix } from '../types/pagamento'

interface Props {
  presenteId: string
  valorCentavos: number
  onRegistrada: (pix: ContribuicaoPix) => void
  onBloqueioAlterado: (bloqueado: boolean) => void
}

export default function ConfirmarContribuicao({
  presenteId,
  valorCentavos,
  onRegistrada,
  onBloqueioAlterado,
}: Props) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [emAnalise, setEmAnalise] = useState(false)

  const emEnvio = useRef(false)
  const [referencia, setReferencia] = useState('')

  function bloquearContribuicao(mensagem: string) {
    setEmAnalise(true)
    setErro(mensagem)
    onBloqueioAlterado(true)
  }

  async function registrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (emEnvio.current || emAnalise) return

    const nomeFinal = nome.trim()
    const emailFinal = email.trim().toLowerCase() || null

    if (!nomeFinal) {
      setErro('Informe seu nome para registrar a contribuição.')
      return
    }

    const dados = {
      presente_id: presenteId,
      valor_centavos: valorCentavos,
      nome: nomeFinal,
      email: emailFinal,
    }

    emEnvio.current = true
    setEnviando(true)
    setErro('')
    onBloqueioAlterado(true)

    try {
      const chave = `pix:tentativa:${presenteId}`
      const assinatura = JSON.stringify(dados)
      const salvo = sessionStorage.getItem(chave)

      let tentativa: { assinatura: string; id: string; token: string } | null = null

      if (salvo) {
        try {
          const anterior = JSON.parse(salvo)
          if (
            anterior?.assinatura === assinatura &&
            typeof anterior.id === 'string' &&
            typeof anterior.token === 'string' &&
            /^[a-f0-9]{64}$/.test(anterior.token)
          ) {
            tentativa = anterior
          }
        } catch {
          sessionStorage.removeItem(chave)
        }
      }

      if (!tentativa) {
        const bytes = crypto.getRandomValues(new Uint8Array(32))
        const token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
        tentativa = { assinatura, id: crypto.randomUUID(), token }
        sessionStorage.setItem(chave, JSON.stringify(tentativa))
      }

      const tentativaId = tentativa.id
      setReferencia(tentativaId)

      // A tela de pagamento poderá recuperar esta tentativa pelo ID após o F5.
      sessionStorage.setItem(`pix:token:${tentativa.id}`, tentativa.token)

      const { data, error } = await supabase.functions.invoke('criar-contribuicao', {
        body: {
          ...dados,
          tentativa_id: tentativa.id,
          recuperacao_token: tentativa.token,
        },
      })

      if (error instanceof FunctionsHttpError) {
        const resposta = await error.context.json().catch(() => null)

        const mensagem =
          typeof resposta?.erro === 'string'
            ? resposta.erro
            : 'Não foi possível confirmar a contribuição.'

        if (
          error.context.status === 400 &&
          resposta?.status !== 'em_processamento'
        ) {
          setErro(mensagem)
          onBloqueioAlterado(false)
          return
        }

        bloquearContribuicao(mensagem)
        return
      }

      if (
        error ||
        data?.sucesso !== true ||
        data.contribuicao_id !== tentativaId ||
        data.ambiente !== 'teste' ||
        data.status !== 'aguardando_pagamento' ||
        typeof data.valor !== 'string' ||
        !/^\d+\.\d{2}$/.test(data.valor) ||
        Math.round(Number(data.valor) * 100) !== valorCentavos ||
        typeof data.qr_code !== 'string' ||
        !data.qr_code.trim() ||
        (
          data.qr_code_base64 !== null &&
          typeof data.qr_code_base64 !== 'string'
        ) ||
        typeof data.pix_expira_em !== 'string' ||
        !Number.isFinite(Date.parse(data.pix_expira_em)) ||
        Date.parse(data.pix_expira_em) <= Date.now()
      ) {
        bloquearContribuicao(
          'Não foi possível confirmar os dados do pagamento.',
        )
        return
      }

      const pix: ContribuicaoPix = {
        contribuicao_id: data.contribuicao_id,
        ambiente: data.ambiente,
        status: data.status,
        valor: data.valor,
        qr_code: data.qr_code,
        qr_code_base64: data.qr_code_base64,
        pix_expira_em: data.pix_expira_em,
      }

      onRegistrada(pix)
    } catch {
      bloquearContribuicao(
        'Houve uma falha na comunicação com o servidor.',
      )
    } finally {
      emEnvio.current = false
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={registrar} className="mt-5">

      <fieldset
        disabled={enviando || emAnalise}
        className="space-y-4"
      >
        <label className="block text-sm">
          Seu nome

          <input
            required
            maxLength={120}
            autoComplete="name"
            value={nome}
            onChange={event => setNome(event.target.value)}
            className="mt-1 block w-full rounded-sm border border-[#c7bcaa] px-3 py-2 disabled:opacity-60"
          />
        </label>

        <label className="block text-sm">
          E-mail (opcional)

          <input
            type="email"
            maxLength={254}
            autoComplete="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            className="mt-1 block w-full rounded-sm border border-[#c7bcaa] px-3 py-2 disabled:opacity-60"
          />
        </label>

        {erro && !emAnalise && (
          <p role="alert" className="text-sm text-red-700">
            {erro}
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded-sm bg-[#201d19] px-5 py-3 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {emAnalise
            ? 'Verificação necessária'
            : enviando
              ? 'Gerando Pix...'
              : 'Gerar pagamento Pix'}
        </button>

      </fieldset>

      {emAnalise && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4"
        >
          <p className="text-sm font-medium text-amber-800">
            Não foi possível concluir a solicitação
          </p>

          <p className="mt-2 text-xs leading-5 text-amber-700">
            {erro}
          </p>

          <p className="mt-2 text-xs leading-5 text-amber-700">
            Não inicie outra contribuição até que a situação
            desta tentativa seja verificada.
          </p>

          {referencia && (
            <p className="mt-3 break-all text-xs text-amber-800">
              Referência: {referencia}
            </p>
          )}
        </div>
      )}

    </form>
  )
}