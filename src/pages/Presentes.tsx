import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import ConfirmarContribuicao from '../components/ConfirmarContribuicao'

interface Formando {
  id: string
  nome: string
  curso: string
}

interface Presente {
  id: string
  titulo: string
  descricao: string | null
  imagem_url: string | null
}

function lerCentavos(texto: string): number | null {
  const partes = /^(\d*)[,.]?(\d{0,2})$/.exec(texto.trim())
  if (!partes) return null

  const reais = Number(partes[1])
  const centavos = Number(partes[2].padEnd(2, '0'))
  const total = reais * 100 + centavos

  return Number.isSafeInteger(total) && total > 0 ? total : null
}

function ListaDePresentes({ formando }: { formando: Formando }) {
  const [presentes, setPresentes] = useState<Presente[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [presenteSelecionadoId, setPresenteSelecionadoId] = useState<string | null>(null)
  const [valor, setValor] = useState('')
  const [valorConfirmado, setValorConfirmado] = useState<number | null>(null)
  const [erroValor, setErroValor] = useState('')
  const [registro, setRegistro] = useState<{
    id: string
    titulo: string
    centavos: number
  } | null>(null)

  useEffect(() => {
    let atual = true

    async function carregar() {
      setCarregando(true)
      setErro(false)

      try {
        const { data, error } = await supabase
          .from('presentes')
          .select('id, titulo, descricao, imagem_url')
          .eq('formando_id', formando.id)
          .eq('ativo', true)
          .order('created_at', { ascending: false })

        if (error) throw error
        if (atual) setPresentes(data ?? [])
      } catch {
        if (atual) setErro(true)
      } finally {
        if (atual) setCarregando(false)
      }
    }

    void carregar()
    return () => { atual = false }
  }, [formando.id, tentativa])

  if (registro) {
    const valorFormatado = (registro.centavos / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })

    return (
      <section role="status" className="mt-10 border border-[#e2dbcf] bg-white p-6">
        <h2 className="font-serif text-2xl">Contribuição registrada</h2>
        <p className="mt-3 text-sm text-[#686157]">
          {valorFormatado} para {formando.nome} · {registro.titulo}
        </p>
        <p className="mt-2 text-sm">Aguardando pagamento.</p>
        <button
          type="button"
          onClick={() => setRegistro(null)}
          className="mt-5 text-sm underline"
        >
          Voltar à lista
        </button>
      </section>
    )
  }

  return (
    <section className="mt-10" aria-labelledby="titulo-lista" aria-busy={carregando}>
      <h2 id="titulo-lista" className="mb-5 font-serif text-2xl text-[#201d19]">
        Presentes de {formando.nome}
      </h2>

      {carregando ? (
        <p role="status" className="text-[#686157]">Carregando presentes...</p>
      ) : erro ? (
        <div role="alert">
          <p>Não foi possível carregar esta lista.</p>
          <button
            type="button"
            onClick={() => setTentativa(valor => valor + 1)}
            className="mt-3 underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : presentes.length === 0 ? (
        <p className="text-[#686157]">
          Este formando ainda não tem presentes disponíveis.
        </p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {presentes.map(presente => (
            <li
              key={presente.id}
              className="overflow-hidden border border-[#e2dbcf] bg-white"
            >
              {presente.imagem_url && (
                <img
                  src={presente.imagem_url}
                  alt=""
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
              )}
              <div className="p-5">
                <h3 className="break-words font-serif text-xl text-[#201d19]">
                  {presente.titulo}
                </h3>
                {presente.descricao && (
                  <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-[#686157]">
                    {presente.descricao}
                  </p>
                )}
                {presenteSelecionadoId === presente.id ? (
                  <div className="mt-5 border-t border-[#e2dbcf] pt-4">
                    {valorConfirmado !== null ? (
                      <div aria-live="polite">
                        <h4 className="font-serif text-lg text-[#201d19]">
                          Confira sua contribuição
                        </h4>

                        <dl className="mt-3 space-y-2 text-sm">
                          {[
                            ['Formando', formando.nome],
                            ['Presente', presente.titulo],
                            ['Valor', (valorConfirmado / 100).toLocaleString('pt-BR', {
                              style: 'currency',
                              currency: 'BRL',
                            })],
                          ].map(([rotulo, conteudo]) => (
                            <div key={rotulo}>
                              <dt className="text-[#686157]">{rotulo}</dt>
                              <dd className="break-words font-medium text-[#201d19]">{conteudo}</dd>
                            </div>
                          ))}
                        </dl>

                        <ConfirmarContribuicao
                          presenteId={presente.id}
                          valorCentavos={valorConfirmado}
                          onRegistrada={id => {
                            setRegistro({ id, titulo: presente.titulo, centavos: valorConfirmado })
                            setPresenteSelecionadoId(null)
                            setValorConfirmado(null)
                            setValor('')
                          }}
                        />

                        <button
                          type="button"
                          onClick={() => setValorConfirmado(null)}
                          className="mt-4 text-sm underline"
                        >
                          Alterar valor
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={event => {
                          event.preventDefault()
                          const centavos = lerCentavos(valor)

                          if (centavos === null) {
                            setErroValor('Informe um valor maior que zero, como 50,90.')
                            return
                          }

                          setErroValor('')
                          setValorConfirmado(centavos)
                        }}
                      >
                        <label htmlFor={`valor-${presente.id}`} className="mb-2 block text-sm">
                          Valor da contribuição (R$)
                        </label>

                        <input
                          id={`valor-${presente.id}`}
                          type="text"
                          inputMode="decimal"
                          autoFocus
                          placeholder="Ex.: 50,90"
                          value={valor}
                          aria-invalid={Boolean(erroValor)}
                          aria-describedby={erroValor ? `erro-${presente.id}` : undefined}
                          onChange={event => {
                            const digitado = event.target.value
                            if (/^\d*(?:[,.]\d{0,2})?$/.test(digitado)) {
                              setValor(digitado)
                              setErroValor('')
                            }
                          }}
                          className="w-full rounded-sm border border-[#c7bcaa] bg-white px-4 py-3"
                        />

                        {erroValor && (
                          <p id={`erro-${presente.id}`} role="alert" className="mt-2 text-sm text-red-700">
                            {erroValor}
                          </p>
                        )}

                        <button
                          type="submit"
                          className="mt-4 rounded-sm bg-[#201d19] px-5 py-3 text-sm text-white"
                        >
                          Revisar contribuição
                        </button>
                      </form>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setPresenteSelecionadoId(null)
                        setValorConfirmado(null)
                        setErroValor('')
                        setValor('')
                      }}
                      className="mt-3 block text-sm text-[#686157] underline"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setValor('')
                      setValorConfirmado(null)
                      setErroValor('')
                      setPresenteSelecionadoId(presente.id)
                    }}
                    className="mt-5 rounded-sm bg-[#201d19] px-5 py-3 text-sm text-white hover:bg-[#413a31]"
                  >
                    Escolher presente
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Presentes() {
  const [formandos, setFormandos] = useState<Formando[]>([])
  const [selecionadoId, setSelecionadoId] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let atual = true

    async function carregar() {
      setCarregando(true)
      setErro(false)

      try {
        const { data, error } = await supabase
          .from('formandos')
          .select('id, nome, curso')
          .eq('publicado', true)
          .order('nome', { ascending: true })

        if (error) throw error
        if (atual) setFormandos(data ?? [])
      } catch {
        if (atual) setErro(true)
      } finally {
        if (atual) setCarregando(false)
      }
    }

    void carregar()
    return () => { atual = false }
  }, [tentativa])

  const selecionado = formandos.find(formando => formando.id === selecionadoId)

  return (
    <main className="min-h-screen bg-[#f5f1e9] px-5 pb-20 pt-32 text-[#201d19]">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 text-center">
          <h1 className="font-serif text-4xl sm:text-5xl">Nossos presentes</h1>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-[#686157]">
            Escolha um formando para conhecer sua lista de presentes.
          </p>
        </header>

        {carregando ? (
          <p role="status" className="text-center">Carregando formandos...</p>
        ) : erro ? (
          <div role="alert" className="text-center">
            <p>Não foi possível carregar os formandos.</p>
            <button
              type="button"
              onClick={() => setTentativa(valor => valor + 1)}
              className="mt-3 underline"
            >
              Tentar novamente
            </button>
          </div>
        ) : formandos.length === 0 ? (
          <p className="text-center text-[#686157]">
            As listas dos formandos estarão disponíveis em breve.
          </p>
        ) : (
          <div className="mx-auto max-w-lg">
            <label htmlFor="formando" className="mb-2 block text-sm">
              Lista do formando
            </label>
            <select
              id="formando"
              value={selecionadoId}
              onChange={event => setSelecionadoId(event.target.value)}
              className="w-full rounded-sm border border-[#c7bcaa] bg-white px-4 py-3 focus:border-[#a1844f]"
            >
              <option value="">Selecione um formando</option>
              {formandos.map(formando => (
                <option key={formando.id} value={formando.id}>
                  {formando.nome} — {formando.curso}
                </option>
              ))}
            </select>
          </div>
        )}

        {selecionado && (
          <ListaDePresentes key={selecionado.id} formando={selecionado} />
        )}
      </div>
    </main>
  )
}