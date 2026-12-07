import { useRef, useState, type FormEvent } from 'react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface Props {
  presenteId: string
  valorCentavos: number
  onRegistrada: (id: string) => void
}

export default function ConfirmarContribuicao({
  presenteId,
  valorCentavos,
  onRegistrada,
}: Props) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  const emEnvio = useRef(false)
  const tentativa = useRef<{ dados: string; id: string } | null>(null)

  async function registrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (emEnvio.current) return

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

    const assinatura = JSON.stringify(dados)
    if (tentativa.current?.dados !== assinatura) {
      tentativa.current = { dados: assinatura, id: crypto.randomUUID() }
    }

    emEnvio.current = true
    setEnviando(true)
    setErro('')

    try {
      const { data, error } = await supabase.functions.invoke('criar-contribuicao', {
        body: { ...dados, tentativa_id: tentativa.current.id },
      })

      if (error instanceof FunctionsHttpError) {
        const resposta = await error.context.json().catch(() => null)
        throw new Error(resposta?.erro || 'Não foi possível confirmar o registro.')
      }

      if (error || data?.sucesso !== true || typeof data.contribuicao_id !== 'string') {
        throw new Error('Não foi possível confirmar o registro. Tente novamente.')
      }

      onRegistrada(data.contribuicao_id)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível enviar a contribuição.')
    } finally {
      emEnvio.current = false
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={registrar} className="mt-5">
      <fieldset disabled={enviando} className="space-y-4">
        <label className="block text-sm">
          Seu nome
          <input
            required
            maxLength={120}
            autoComplete="name"
            value={nome}
            onChange={event => setNome(event.target.value)}
            className="mt-1 block w-full rounded-sm border border-[#c7bcaa] px-3 py-2"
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
            className="mt-1 block w-full rounded-sm border border-[#c7bcaa] px-3 py-2"
          />
        </label>

        {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}

        <button
          type="submit"
          className="rounded-sm bg-[#201d19] px-5 py-3 text-sm text-white disabled:opacity-50"
        >
          {enviando ? 'Registrando...' : 'Registrar contribuição'}
        </button>
      </fieldset>
    </form>
  )
}